import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';

interface Client {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export default function ClientsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const list = useQuery<{ data: Client[] }>({
    queryKey: ['clients', search],
    queryFn: async () => (await api.get('/clients', { params: search ? { q: search } : {} })).data,
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.h1}>Clients</Text>
          <Text style={styles.count}>
            {list.data?.data?.length ?? 0} total
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/client/new')}
          activeOpacity={0.7}
        >
          <Text style={styles.addBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search clients..."
          placeholderTextColor="#94a3b8"
          style={styles.search}
        />
      </View>

      {list.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
      ) : (
        <FlatList
          data={list.data?.data ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl refreshing={list.isRefetching} onRefresh={() => list.refetch()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>{'\u{1F465}'}</Text>
              <Text style={styles.emptyTitle}>No clients yet</Text>
              <Text style={styles.emptyText}>
                Add your first client to start creating quotations
              </Text>
              <TouchableOpacity
                style={styles.emptyCta}
                onPress={() => router.push('/client/new')}
              >
                <Text style={styles.emptyCtaText}>Add Client</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.6}
              onPress={() => router.push(`/client/${item.id}`)}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {item.name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                {item.email && <Text style={styles.muted}>{item.email}</Text>}
                {item.phone && <Text style={styles.muted}>{item.phone}</Text>}
              </View>
              <Text style={styles.chevron}>{'\u203A'}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  h1: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  count: { fontSize: 13, color: '#64748b', marginTop: 2 },
  addBtn: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  searchWrap: { paddingHorizontal: 16, marginBottom: 8 },
  search: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#fff',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4f46e520',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#4f46e5', fontWeight: '700', fontSize: 16 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 13, marginTop: 1 },
  chevron: { fontSize: 24, color: '#94a3b8' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  emptyText: { fontSize: 14, color: '#64748b', marginTop: 6, textAlign: 'center', paddingHorizontal: 32 },
  emptyCta: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },
  emptyCtaText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
