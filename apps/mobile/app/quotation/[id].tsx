import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { extractApiError } from '../../lib/errors';
import { PdfPicker } from '../../components/PdfPicker';

interface LineItem {
  id: string;
  description: string;
  name?: string;
  quantity: number;
  unitPrice: string;
  discountPct?: number;
  taxRatePct?: number;
  lineTotal?: string;
  total: string;
}

interface QuotationDetail {
  id: string;
  number: string;
  status: string;
  currency: string;
  subtotal: string;
  discountTotal?: string;
  taxTotal: string;
  grandTotal: string;
  issueDate: string;
  validUntil: string | null;
  expiryDate: string | null;
  notes: string | null;
  termsConditions: string | null;
  client: { id: string; name: string; email: string | null };
  items: LineItem[];
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#64748b', SENT: '#2563eb', VIEWED: '#7c3aed',
  ACCEPTED: '#16a34a', REJECTED: '#dc2626', EXPIRED: '#d97706', CONVERTED: '#4f46e5',
};

function fmtCurrency(v: string | number, currency = 'INR') {
  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  return `${sym}${Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export default function QuotationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState('');
  const [showPdfPicker, setShowPdfPicker] = useState(false);

  const { data: quotation, isLoading } = useQuery<QuotationDetail>({
    queryKey: ['quotation', id],
    queryFn: async () => (await api.get(`/quotations/${id}`)).data,
    enabled: !!id,
  });

  const doAction = async (action: string, label: string) => {
    setActionLoading(action);
    try {
      if (action === 'send') await api.post(`/quotations/${id}/send`);
      else if (action === 'accept') await api.post(`/quotations/${id}/accept`);
      else if (action === 'reject') await api.post(`/quotations/${id}/reject`);
      else if (action === 'convert') {
        const { data } = await api.post(`/quotations/${id}/convert-to-invoice`);
        queryClient.invalidateQueries({ queryKey: ['quotations'] });
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['quotation', id] });
        Alert.alert('Invoice Created', `Invoice ${data.number ?? ''} has been created.`, [
          { text: 'View Invoice', onPress: () => router.replace(`/invoice/${data.id}`) },
          { text: 'OK' },
        ]);
        return;
      } else if (action === 'duplicate') {
        const { data } = await api.post(`/quotations/${id}/duplicate`);
        queryClient.invalidateQueries({ queryKey: ['quotations'] });
        Alert.alert('Duplicated', `Quotation ${data.number ?? ''} created as draft.`, [
          { text: 'View', onPress: () => router.replace(`/quotation/${data.id}`) },
          { text: 'OK' },
        ]);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['quotation', id] });
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      Alert.alert('Success', `Quotation ${label.toLowerCase()} successfully.`);
    } catch (e) {
      Alert.alert('Error', extractApiError(e, `Failed to ${label.toLowerCase()}.`));
    } finally { setActionLoading(''); }
  };

  if (isLoading || !quotation) {
    return <SafeAreaView style={s.safe}><StatusBar style="dark" /><ActivityIndicator style={{ marginTop: 60 }} color="#4f46e5" /></SafeAreaView>;
  }

  const statusColor = STATUS_COLORS[quotation.status] ?? '#94a3b8';
  const fmt = (v: string | number) => fmtCurrency(v, quotation.currency);
  const expiry = quotation.validUntil ?? quotation.expiryDate;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={s.backBtn}>{'←'} Back</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => doAction('duplicate', 'Duplicated')} disabled={!!actionLoading}>
          <Text style={s.dupBtn}>Duplicate</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        <View style={s.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.number}>{quotation.number}</Text>
            <Text style={s.client}>{quotation.client.name}</Text>
          </View>
          <View style={[s.pill, { backgroundColor: `${statusColor}20` }]}>
            <Text style={[s.pillText, { color: statusColor }]}>{quotation.status}</Text>
          </View>
        </View>

        <View style={s.metaCard}>
          <MetaRow label="Issue Date" value={new Date(quotation.issueDate).toLocaleDateString()} />
          {expiry && <MetaRow label="Valid Until" value={new Date(expiry).toLocaleDateString()} />}
          {quotation.client.email && <MetaRow label="Client Email" value={quotation.client.email} />}
          <MetaRow label="Currency" value={quotation.currency} />
        </View>

        {/* Items */}
        <Text style={s.sectionTitle}>Items ({quotation.items.length})</Text>
        <View style={s.itemsCard}>
          <View style={s.itemHeader}>
            <Text style={[s.itemHeaderText, { flex: 2 }]}>Description</Text>
            <Text style={[s.itemHeaderText, { flex: 0.5, textAlign: 'center' }]}>Qty</Text>
            <Text style={[s.itemHeaderText, { flex: 1, textAlign: 'right' }]}>Price</Text>
            <Text style={[s.itemHeaderText, { flex: 1, textAlign: 'right' }]}>Total</Text>
          </View>
          {quotation.items.map((item, i) => (
            <View key={item.id} style={[s.itemRow, i < quotation.items.length - 1 && s.itemRowBorder]}>
              <Text style={[s.itemText, { flex: 2 }]} numberOfLines={2}>{item.name ?? item.description}</Text>
              <Text style={[s.itemText, { flex: 0.5, textAlign: 'center' }]}>{item.quantity}</Text>
              <Text style={[s.itemText, { flex: 1, textAlign: 'right' }]}>{fmt(item.unitPrice)}</Text>
              <Text style={[s.itemTextBold, { flex: 1, textAlign: 'right' }]}>{fmt(item.lineTotal ?? item.total)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={s.totalsCard}>
          <View style={s.totalRow}><Text style={s.totalLabel}>Subtotal</Text><Text style={s.totalValue}>{fmt(quotation.subtotal)}</Text></View>
          {quotation.discountTotal && Number(quotation.discountTotal) > 0 && (
            <View style={s.totalRow}><Text style={s.totalLabel}>Discount</Text><Text style={[s.totalValue, { color: '#dc2626' }]}>-{fmt(quotation.discountTotal)}</Text></View>
          )}
          <View style={s.totalRow}><Text style={s.totalLabel}>Tax</Text><Text style={s.totalValue}>{fmt(quotation.taxTotal)}</Text></View>
          <View style={[s.totalRow, s.grandTotalRow]}>
            <Text style={s.grandTotalLabel}>Grand Total</Text>
            <Text style={s.grandTotalValue}>{fmt(quotation.grandTotal)}</Text>
          </View>
        </View>

        {quotation.notes && (
          <View style={s.notesCard}>
            <Text style={s.notesLabel}>Notes</Text>
            <Text style={s.notesText}>{quotation.notes}</Text>
          </View>
        )}

        {quotation.termsConditions && (
          <View style={s.notesCard}>
            <Text style={s.notesLabel}>Terms & Conditions</Text>
            <Text style={s.notesText}>{quotation.termsConditions}</Text>
          </View>
        )}

        {/* Actions */}
        <View style={s.actions}>
          <ActionBtn color="#4f46e5" label="Download PDF" loading={false} onPress={() => setShowPdfPicker(true)} disabled={false} />
          {quotation.status === 'DRAFT' && (
            <ActionBtn color="#2563eb" label="Send to Client" loading={actionLoading === 'send'} onPress={() => doAction('send', 'Sent')} disabled={!!actionLoading} />
          )}
          {(quotation.status === 'SENT' || quotation.status === 'VIEWED') && (
            <>
              <ActionBtn color="#16a34a" label="Accept" loading={actionLoading === 'accept'}
                onPress={() => Alert.alert('Accept Quotation', 'Mark as accepted?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Accept', onPress: () => doAction('accept', 'Accepted') }])}
                disabled={!!actionLoading} />
              <ActionBtn color="#dc2626" label="Reject" loading={actionLoading === 'reject'}
                onPress={() => Alert.alert('Reject Quotation', 'Mark as rejected?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: () => doAction('reject', 'Rejected') }])}
                disabled={!!actionLoading} />
            </>
          )}
          {quotation.status === 'ACCEPTED' && (
            <ActionBtn color="#4f46e5" label="Convert to Invoice" loading={actionLoading === 'convert'}
              onPress={() => Alert.alert('Convert to Invoice', 'Create an invoice from this quotation?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Convert', onPress: () => doAction('convert', 'Converted') }])}
              disabled={!!actionLoading} />
          )}
        </View>
      </ScrollView>
      <PdfPicker
        visible={showPdfPicker}
        onClose={() => setShowPdfPicker(false)}
        resource={{ kind: 'QUOTATION', pdfUrl: `/quotations/${id}/pdf` }}
      />
    </SafeAreaView>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ fontSize: 13, color: '#64748b' }}>{label}</Text>
      <Text style={{ fontSize: 14, color: '#0f172a', fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

function ActionBtn({ color, label, loading, onPress, disabled }: { color: string; label: string; loading: boolean; onPress: () => void; disabled: boolean }) {
  return (
    <TouchableOpacity style={[s.actionBtn, { backgroundColor: color }]} onPress={onPress} disabled={disabled} activeOpacity={0.8}>
      {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.actionBtnText}>{label}</Text>}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  dupBtn: { fontSize: 14, color: '#4f46e5', fontWeight: '600' },
  content: { padding: 16, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 },
  number: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  client: { fontSize: 15, color: '#64748b', marginTop: 4 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  metaCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 8 },
  itemsCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16, overflow: 'hidden' },
  itemHeader: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f8fafc', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  itemHeaderText: { fontSize: 11, fontWeight: '600', color: '#64748b', textTransform: 'uppercase' },
  itemRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 12, alignItems: 'center' },
  itemRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  itemText: { fontSize: 13, color: '#334155' },
  itemTextBold: { fontSize: 13, color: '#0f172a', fontWeight: '600' },
  totalsCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { fontSize: 14, color: '#64748b' },
  totalValue: { fontSize: 14, color: '#0f172a' },
  grandTotalRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 8, paddingTop: 12 },
  grandTotalLabel: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  grandTotalValue: { fontSize: 18, fontWeight: '700', color: '#4f46e5' },
  notesCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  notesLabel: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  notesText: { fontSize: 14, color: '#334155', lineHeight: 20 },
  actions: { gap: 12, marginTop: 8 },
  actionBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  actionBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
