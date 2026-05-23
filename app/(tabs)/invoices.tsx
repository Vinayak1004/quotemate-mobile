import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';

interface Invoice {
  id: string;
  number: string;
  status: string;
  currency: string;
  grandTotal: string;
  amountPaid: string;
  dueDate: string;
  client: { name: string };
}

const COLORS: Record<string, string> = {
  DRAFT: '#64748b', SENT: '#2563eb', PARTIAL: '#d97706',
  PAID: '#16a34a', OVERDUE: '#dc2626', VOID: '#94a3b8',
};

export default function InvoicesScreen() {
  const router = useRouter();
  const q = useQuery<{ data: Invoice[] }>({
    queryKey: ['invoices'],
    queryFn: async () => (await api.get('/invoices')).data,
  });

  const sym = (c: string) => c === 'INR' ? '₹' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <View>
          <Text style={s.h1}>Invoices</Text>
          <Text style={s.count}>{q.data?.data?.length ?? 0} total</Text>
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => router.push('/invoice/new')} activeOpacity={0.7}>
          <Text style={s.addBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
      ) : (
        <FlatList
          data={q.data?.data ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 0 }} />}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyTitle}>No invoices yet</Text>
              <Text style={s.emptyText}>Create an invoice or convert a quotation to get started</Text>
              <TouchableOpacity style={s.emptyCta} onPress={() => router.push('/invoice/new')}>
                <Text style={s.emptyCtaText}>Create Invoice</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => {
            const due = Number(item.grandTotal) - Number(item.amountPaid);
            return (
              <TouchableOpacity style={s.row} activeOpacity={0.6} onPress={() => router.push(`/invoice/${item.id}`)}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{item.number}</Text>
                  <Text style={s.muted}>{item.client.name}</Text>
                  <Text style={s.date}>Due {new Date(item.dueDate).toLocaleDateString()}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.amount}>{sym(item.currency)}{due.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</Text>
                  <View style={[s.pill, { backgroundColor: `${COLORS[item.status] ?? '#94a3b8'}20` }]}>
                    <Text style={[s.pillText, { color: COLORS[item.status] ?? '#475569' }]}>{item.status}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  h1: { fontSize: 28, fontWeight: '700', color: '#0f172a' },
  count: { fontSize: 13, color: '#64748b', marginTop: 2 },
  addBtn: { backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, backgroundColor: '#fff', paddingHorizontal: 16, borderRadius: 12, marginTop: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 13, marginTop: 2 },
  date: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  pillText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  emptyText: { fontSize: 14, color: '#64748b', marginTop: 6, textAlign: 'center', paddingHorizontal: 32 },
  emptyCta: { backgroundColor: '#2563eb', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 20 },
  emptyCtaText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
