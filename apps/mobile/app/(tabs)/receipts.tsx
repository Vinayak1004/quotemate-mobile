import { useState } from 'react';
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
import { PdfPicker } from '../../components/PdfPicker';

interface Payment {
  id: string;
  amount: string;
  currency: string;
  method: string;
  reference: string | null;
  paidAt: string;
  notes: string | null;
  invoice: { id: string; number: string; client: { name: string } };
}

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK: 'Bank Transfer',
  BANK_TRANSFER: 'Bank Transfer',
  CARD: 'Card',
  CREDIT_CARD: 'Credit Card',
  CHEQUE: 'Cheque',
  STRIPE: 'Stripe',
  OTHER: 'Other',
};

export default function ReceiptsScreen() {
  const router = useRouter();
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const q = useQuery<{ data: Payment[] }>({
    queryKey: ['payments'],
    queryFn: async () => (await api.get('/payments')).data,
  });

  const payments = q.data?.data ?? [];
  const totalReceived = payments.reduce((s, p) => s + Number(p.amount), 0);

  const sym = (c: string) => c === 'INR' ? '₹' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <View>
          <Text style={s.h1}>Receipts</Text>
          <Text style={s.count}>{payments.length} payments</Text>
        </View>
      </View>

      {totalReceived > 0 && (
        <View style={s.summaryCard}>
          <Text style={s.summaryLabel}>Total Received</Text>
          <Text style={s.summaryValue}>{sym(payments[0]?.currency ?? 'INR')}{totalReceived.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</Text>
        </View>
      )}

      {q.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyTitle}>No payments yet</Text>
              <Text style={s.emptyText}>Payments recorded against invoices will appear here as receipts</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={s.row}
              activeOpacity={0.6}
              onPress={() => router.push(`/invoice/${item.invoice.id}`)}
            >
              <View style={s.iconWrap}>
                <Text style={s.iconText}>{sym(item.currency)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{item.invoice.client.name}</Text>
                <Text style={s.rowSub}>{item.invoice.number}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                  <Text style={s.tag}>{METHOD_LABELS[item.method] ?? item.method}</Text>
                  <Text style={s.date}>{new Date(item.paidAt).toLocaleDateString()}</Text>
                </View>
                {item.reference && <Text style={s.ref}>Ref: {item.reference}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.amount}>+{sym(item.currency)}{Number(item.amount).toFixed(2)}</Text>
                <TouchableOpacity
                  onPress={(e) => { e.stopPropagation?.(); setReceiptId(item.id); }}
                  style={s.pdfBtn}
                  activeOpacity={0.7}
                >
                  <Text style={s.pdfBtnText}>PDF</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
      {receiptId && (
        <PdfPicker
          visible={!!receiptId}
          onClose={() => setReceiptId(null)}
          resource={{ kind: 'RECEIPT', pdfUrl: `/payments/${receiptId}/receipt` }}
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
  summaryCard: { marginHorizontal: 16, backgroundColor: '#16a34a', borderRadius: 14, padding: 18, marginBottom: 12, alignItems: 'center' },
  summaryLabel: { fontSize: 12, color: '#bbf7d0', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryValue: { fontSize: 28, fontWeight: '800', color: '#fff', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, backgroundColor: '#fff', borderRadius: 12, marginTop: 8, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#d1fae520', borderWidth: 1, borderColor: '#bbf7d0', alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 16, fontWeight: '700', color: '#16a34a' },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  rowSub: { fontSize: 12, color: '#64748b', marginTop: 1 },
  tag: { fontSize: 10, fontWeight: '600', color: '#4f46e5', backgroundColor: '#eef2ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  date: { fontSize: 11, color: '#94a3b8' },
  ref: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '700', color: '#16a34a' },
  pdfBtn: { marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#4f46e5' },
  pdfBtnText: { fontSize: 11, fontWeight: '700', color: '#4f46e5', letterSpacing: 0.5 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  emptyText: { fontSize: 14, color: '#64748b', marginTop: 6, textAlign: 'center', paddingHorizontal: 32 },
});
