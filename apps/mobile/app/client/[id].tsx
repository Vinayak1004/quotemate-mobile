import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

interface ClientDetail {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
}

interface TimelineEntry {
  id: string;
  type: 'quotation' | 'invoice';
  number: string;
  status: string;
  grandTotal: string;
  currency: string;
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#64748b',
  SENT: '#2563eb',
  VIEWED: '#7c3aed',
  ACCEPTED: '#16a34a',
  REJECTED: '#dc2626',
  EXPIRED: '#d97706',
  CONVERTED: '#4f46e5',
  PARTIAL: '#d97706',
  PAID: '#16a34a',
  OVERDUE: '#dc2626',
  VOID: '#94a3b8',
};

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const { data: client, isLoading } = useQuery<ClientDetail>({
    queryKey: ['client', id],
    queryFn: async () => (await api.get(`/clients/${id}`)).data,
    enabled: !!id,
  });

  const timeline = useQuery<{ data: TimelineEntry[] }>({
    queryKey: ['client-timeline', id],
    queryFn: async () => (await api.get(`/clients/${id}/timeline`)).data,
    enabled: !!id,
  });

  if (isLoading || !client) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <ActivityIndicator style={{ marginTop: 60 }} color="#4f46e5" />
      </SafeAreaView>
    );
  }

  const entries = timeline.data?.data ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backBtn}>{'\u2190'} Back</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            {/* Client Info */}
            <View style={styles.profileCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {client.name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.name}>{client.name}</Text>

              {client.email && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email</Text>
                  <Text style={styles.infoValue}>{client.email}</Text>
                </View>
              )}
              {client.phone && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Phone</Text>
                  <Text style={styles.infoValue}>{client.phone}</Text>
                </View>
              )}
              {client.notes && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Notes</Text>
                  <Text style={styles.infoValue}>{client.notes}</Text>
                </View>
              )}
            </View>

            <Text style={styles.sectionTitle}>
              Activity {entries.length > 0 ? `(${entries.length})` : ''}
            </Text>
          </>
        }
        ListEmptyComponent={
          timeline.isLoading ? (
            <ActivityIndicator style={{ marginTop: 20 }} color="#4f46e5" />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No quotations or invoices yet</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const color = STATUS_COLORS[item.status] ?? '#94a3b8';
          return (
            <TouchableOpacity
              style={styles.entryCard}
              activeOpacity={0.6}
              onPress={() => {
                if (item.type === 'quotation') {
                  router.push(`/quotation/${item.id}`);
                } else {
                  router.push(`/invoice/${item.id}`);
                }
              }}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.entryTypeRow}>
                  <Text style={styles.entryType}>
                    {item.type === 'quotation' ? 'Quote' : 'Invoice'}
                  </Text>
                  <View style={[styles.pill, { backgroundColor: `${color}20` }]}>
                    <Text style={[styles.pillText, { color }]}>{item.status}</Text>
                  </View>
                </View>
                <Text style={styles.entryNumber}>{item.number}</Text>
                <Text style={styles.entryDate}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <Text style={styles.entryAmount}>
                {Number(item.grandTotal).toLocaleString(undefined, {
                  style: 'currency',
                  currency: item.currency,
                })}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  content: { padding: 16, paddingBottom: 40 },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 24,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 24 },
  name: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 16 },
  infoRow: {
    width: '100%',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  infoLabel: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: 15, color: '#0f172a', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 12 },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  entryTypeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  entryType: { fontSize: 11, fontWeight: '600', color: '#64748b', textTransform: 'uppercase' },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  entryNumber: { fontSize: 15, fontWeight: '600', color: '#0f172a', marginTop: 4 },
  entryDate: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  entryAmount: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  empty: { alignItems: 'center', paddingTop: 20 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
});
