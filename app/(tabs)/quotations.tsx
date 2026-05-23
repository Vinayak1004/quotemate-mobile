import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';

interface Quotation {
  id: string;
  number: string;
  status: string;
  currency: string;
  grandTotal: string;
  issueDate: string;
  client: { name: string };
}

const COLORS: Record<string, string> = {
  DRAFT: '#64748b', SENT: '#2563eb', VIEWED: '#7c3aed',
  ACCEPTED: '#16a34a', REJECTED: '#dc2626', EXPIRED: '#d97706', CONVERTED: '#4f46e5',
};

export default function QuotationsScreen() {
  const router = useRouter();
  const q = useQuery<{ data: Quotation[] }>({
    queryKey: ['quotations'],
    queryFn: async () => (await api.get('/quotations')).data,
  });

  const sym = (c: string) => c === 'INR' ? '₹' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <View>
          <Text style={s.h1}>Quotations</Text>
          {q.data?.data && <Text style={s.count}>{q.data.data.length} total</Text>}
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => router.push('/quotation/new')} activeOpacity={0.7}>
          <Text style={s.addBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
      ) : (
        <FlatList
          data={q.data?.data ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyTitle}>No quotations yet</Text>
              <Text style={s.emptyDesc}>Tap "+ New" to create your first quote with AI or manually</Text>
              <TouchableOpacity style={s.emptyCta} onPress={() => router.push('/quotation/new')}>
                <Text style={s.emptyCtaText}>Create Quotation</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(`/quotation/${item.id}`)}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.number}>{item.number}</Text>
                <Text style={s.client}>{item.client?.name ?? 'No client'}</Text>
                <Text style={s.date}>{new Date(item.issueDate).toLocaleDateString()}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.amount}>
                  {sym(item.currency)}{Number(item.grandTotal).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                </Text>
                <View style={[s.pill, { backgroundColor: `${COLORS[item.status] ?? '#94a3b8'}18` }]}>
                  <Text style={[s.pillText, { color: COLORS[item.status] ?? '#475569' }]}>{item.status}</Text>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  h1: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  count: { fontSize: 13, color: '#64748b', marginTop: 2 },
  addBtn: { backgroundColor: '#4f46e5', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  number: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  client: { fontSize: 13, color: '#64748b', marginTop: 3 },
  date: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  pill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginTop: 6 },
  pillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  emptyDesc: { fontSize: 14, color: '#64748b', marginTop: 8, textAlign: 'center', maxWidth: 240 },
  emptyCta: { backgroundColor: '#4f46e5', borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12, marginTop: 20 },
  emptyCtaText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
