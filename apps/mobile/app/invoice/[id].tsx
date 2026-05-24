import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

interface LineItem { id: string; description: string; name?: string; quantity: number; unitPrice: string; lineTotal?: string; total: string }
interface Payment { id: string; amount: string; method: string; reference: string | null; paidAt: string }

interface InvoiceDetail {
  id: string; number: string; status: string; currency: string;
  subtotal: string; discountTotal?: string; taxTotal: string; grandTotal: string; amountPaid: string;
  issueDate: string; dueDate: string;
  notes: string | null; termsConditions: string | null;
  client: { id: string; name: string; email: string | null };
  items: LineItem[];
  payments?: Payment[];
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#64748b', SENT: '#2563eb', PARTIAL: '#d97706', PAID: '#16a34a', OVERDUE: '#dc2626', VOID: '#94a3b8',
};

const PAYMENT_METHODS = ['BANK_TRANSFER', 'CASH', 'CHEQUE', 'CREDIT_CARD', 'OTHER'];
const METHOD_LABELS: Record<string, string> = { BANK_TRANSFER: 'Bank Transfer', CASH: 'Cash', CHEQUE: 'Cheque', CREDIT_CARD: 'Credit Card', OTHER: 'Other' };

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showPayment, setShowPayment] = useState(false);
  const [showPdfPicker, setShowPdfPicker] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payRef, setPayRef] = useState('');
  const [paying, setPaying] = useState(false);
  const [actionLoading, setActionLoading] = useState('');

  const { data: invoice, isLoading } = useQuery<InvoiceDetail>({
    queryKey: ['invoice', id],
    queryFn: async () => (await api.get(`/invoices/${id}`)).data,
    enabled: !!id,
  });

  const recordPayment = async () => {
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) { Alert.alert('Invalid amount'); return; }
    setPaying(true);
    try {
      await api.post('/payments', { invoiceId: id, amount, method: payMethod, reference: payRef || undefined });
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      setShowPayment(false); setPayAmount(''); setPayRef('');
      Alert.alert('Payment Recorded');
    } catch (e: any) {
      Alert.alert('Error', extractApiError(e, 'Failed to record payment.'));
    } finally { setPaying(false); }
  };

  const doAction = async (action: string) => {
    setActionLoading(action);
    try {
      if (action === 'send') await api.post(`/invoices/${id}/send`);
      else if (action === 'void') await api.post(`/invoices/${id}/void`);
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      Alert.alert('Success', action === 'send' ? 'Invoice sent.' : 'Invoice voided.');
    } catch (e: any) {
      Alert.alert('Error', extractApiError(e, 'Action failed.'));
    } finally { setActionLoading(''); }
  };

  if (isLoading || !invoice) {
    return <SafeAreaView style={s.safe}><StatusBar style="dark" /><ActivityIndicator style={{ marginTop: 60 }} color="#4f46e5" /></SafeAreaView>;
  }

  const statusColor = STATUS_COLORS[invoice.status] ?? '#94a3b8';
  const amountDue = Number(invoice.grandTotal) - Number(invoice.amountPaid);
  const sym = invoice.currency === 'INR' ? '₹' : invoice.currency === 'EUR' ? '€' : invoice.currency === 'GBP' ? '£' : '$';
  const fmt = (v: string | number) => `${sym}${Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}><Text style={s.backBtn}>{'←'} Back</Text></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        <View style={s.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.number}>{invoice.number}</Text>
            <Text style={s.client}>{invoice.client.name}</Text>
          </View>
          <View style={[s.pill, { backgroundColor: `${statusColor}20` }]}>
            <Text style={[s.pillText, { color: statusColor }]}>{invoice.status}</Text>
          </View>
        </View>

        <View style={s.metaRow}>
          <View style={s.metaItem}><Text style={s.metaLabel}>Issue Date</Text><Text style={s.metaValue}>{new Date(invoice.issueDate).toLocaleDateString()}</Text></View>
          <View style={s.metaItem}><Text style={s.metaLabel}>Due Date</Text><Text style={s.metaValue}>{new Date(invoice.dueDate).toLocaleDateString()}</Text></View>
        </View>

        {/* Payment Summary */}
        <View style={s.paymentSummary}>
          <View style={s.payRow}><Text style={s.payLabel}>Total</Text><Text style={s.payValue}>{fmt(invoice.grandTotal)}</Text></View>
          <View style={s.payRow}><Text style={s.payLabel}>Paid</Text><Text style={[s.payValue, { color: '#16a34a' }]}>{fmt(invoice.amountPaid)}</Text></View>
          <View style={[s.payRow, s.payDueRow]}>
            <Text style={s.payDueLabel}>Amount Due</Text>
            <Text style={s.payDueValue}>{fmt(amountDue)}</Text>
          </View>
        </View>

        {/* Items */}
        <Text style={s.sectionTitle}>Items ({invoice.items.length})</Text>
        <View style={s.itemsCard}>
          <View style={s.itemHeader}>
            <Text style={[s.itemHeaderText, { flex: 2 }]}>Description</Text>
            <Text style={[s.itemHeaderText, { flex: 0.5, textAlign: 'center' }]}>Qty</Text>
            <Text style={[s.itemHeaderText, { flex: 1, textAlign: 'right' }]}>Price</Text>
            <Text style={[s.itemHeaderText, { flex: 1, textAlign: 'right' }]}>Total</Text>
          </View>
          {invoice.items.map((item, i) => (
            <View key={item.id} style={[s.itemRow, i < invoice.items.length - 1 && s.itemRowBorder]}>
              <Text style={[s.itemText, { flex: 2 }]} numberOfLines={2}>{item.name ?? item.description}</Text>
              <Text style={[s.itemText, { flex: 0.5, textAlign: 'center' }]}>{item.quantity}</Text>
              <Text style={[s.itemText, { flex: 1, textAlign: 'right' }]}>{fmt(item.unitPrice)}</Text>
              <Text style={[s.itemTextBold, { flex: 1, textAlign: 'right' }]}>{fmt(item.lineTotal ?? item.total)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={s.totalsCard}>
          <View style={s.totalRow}><Text style={s.totalLabel}>Subtotal</Text><Text style={s.totalValue}>{fmt(invoice.subtotal)}</Text></View>
          {invoice.discountTotal && Number(invoice.discountTotal) > 0 && (
            <View style={s.totalRow}><Text style={s.totalLabel}>Discount</Text><Text style={[s.totalValue, { color: '#dc2626' }]}>-{fmt(invoice.discountTotal)}</Text></View>
          )}
          <View style={s.totalRow}><Text style={s.totalLabel}>Tax</Text><Text style={s.totalValue}>{fmt(invoice.taxTotal)}</Text></View>
          <View style={[s.totalRow, s.grandTotalRow]}>
            <Text style={s.grandTotalLabel}>Grand Total</Text>
            <Text style={s.grandTotalValue}>{fmt(invoice.grandTotal)}</Text>
          </View>
        </View>

        {invoice.notes && <View style={s.notesCard}><Text style={s.notesLabel}>Notes</Text><Text style={s.notesText}>{invoice.notes}</Text></View>}
        {invoice.termsConditions && <View style={s.notesCard}><Text style={s.notesLabel}>Terms & Conditions</Text><Text style={s.notesText}>{invoice.termsConditions}</Text></View>}

        {/* Payment History */}
        {invoice.payments && invoice.payments.length > 0 && (
          <>
            <Text style={s.sectionTitle}>Payment History</Text>
            {invoice.payments.map((p) => (
              <View key={p.id} style={s.paymentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>{fmt(p.amount)}</Text>
                  <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{METHOD_LABELS[p.method] ?? p.method} - {new Date(p.paidAt).toLocaleDateString()}</Text>
                  {p.reference && <Text style={{ fontSize: 11, color: '#94a3b8' }}>Ref: {p.reference}</Text>}
                </View>
              </View>
            ))}
          </>
        )}

        {/* Actions */}
        <View style={s.actions}>
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: '#4f46e5' }]}
            onPress={() => setShowPdfPicker(true)}
            activeOpacity={0.8}
          >
            <Text style={s.actionBtnText}>Download PDF</Text>
          </TouchableOpacity>
          {invoice.status === 'DRAFT' && (
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: '#0f172a' }]}
              onPress={() => router.push({ pathname: '/invoice/edit', params: { id: id as string } })}
              activeOpacity={0.8}
            >
              <Text style={s.actionBtnText}>Edit Invoice</Text>
            </TouchableOpacity>
          )}
          {invoice.status === 'DRAFT' && (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#2563eb' }]} onPress={() => doAction('send')} disabled={!!actionLoading}>
              <Text style={s.actionBtnText}>{actionLoading === 'send' ? 'Sending...' : 'Send to Client'}</Text>
            </TouchableOpacity>
          )}
          {amountDue > 0 && invoice.status !== 'VOID' && invoice.status !== 'DRAFT' && (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#16a34a' }]} onPress={() => { setPayAmount(amountDue.toFixed(2)); setShowPayment(true); }} activeOpacity={0.8}>
              <Text style={s.actionBtnText}>Record Payment</Text>
            </TouchableOpacity>
          )}
          {invoice.status !== 'PAID' && invoice.status !== 'VOID' && (
            <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#94a3b8' }]}
              onPress={() => Alert.alert('Void Invoice', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Void', style: 'destructive', onPress: () => doAction('void') }])}
              disabled={!!actionLoading}>
              <Text style={s.actionBtnText}>{actionLoading === 'void' ? 'Voiding...' : 'Void Invoice'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      <PdfPicker
        visible={showPdfPicker}
        onClose={() => setShowPdfPicker(false)}
        resource={{ kind: 'INVOICE', pdfUrl: `/invoices/${id}/pdf` }}
      />

      {/* Payment Modal */}
      <Modal visible={showPayment} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Text style={s.modalTitle}>Record Payment</Text>
            <Text style={s.fieldLabel}>Amount</Text>
            <TextInput style={s.fieldInput} keyboardType="decimal-pad" value={payAmount} onChangeText={setPayAmount} placeholder="0.00" placeholderTextColor="#94a3b8" />
            <Text style={s.fieldLabel}>Method</Text>
            <View style={s.methodRow}>
              {PAYMENT_METHODS.map((m) => (
                <TouchableOpacity key={m} style={[s.methodChip, payMethod === m && s.methodChipActive]} onPress={() => setPayMethod(m)}>
                  <Text style={[s.methodChipText, payMethod === m && s.methodChipTextActive]}>{METHOD_LABELS[m] ?? m}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.fieldLabel}>Reference (optional)</Text>
            <TextInput style={s.fieldInput} value={payRef} onChangeText={setPayRef} placeholder="Transaction reference" placeholderTextColor="#94a3b8" />
            <View style={s.modalActions}>
              <TouchableOpacity style={s.modalCancel} onPress={() => setShowPayment(false)}>
                <Text style={s.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalConfirm, paying && { opacity: 0.6 }]} onPress={recordPayment} disabled={paying}>
                <Text style={s.modalConfirmText}>{paying ? 'Recording...' : 'Save Payment'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  content: { padding: 16, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 },
  number: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  client: { fontSize: 15, color: '#64748b', marginTop: 4 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  metaRow: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0', flexDirection: 'row', gap: 24 },
  metaItem: { flex: 1 },
  metaLabel: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { fontSize: 14, color: '#0f172a', fontWeight: '500', marginTop: 2 },
  paymentSummary: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  payLabel: { fontSize: 14, color: '#64748b' },
  payValue: { fontSize: 14, color: '#0f172a', fontWeight: '500' },
  payDueRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 8, paddingTop: 10 },
  payDueLabel: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  payDueValue: { fontSize: 18, fontWeight: '700', color: '#dc2626' },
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
  paymentRow: { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#d1fae5' },
  actions: { gap: 12, marginTop: 8 },
  actionBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  actionBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 20 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 12 },
  fieldInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#0f172a', backgroundColor: '#f8fafc' },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  methodChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  methodChipActive: { backgroundColor: '#4f46e520', borderColor: '#4f46e5' },
  methodChipText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  methodChipTextActive: { color: '#4f46e5' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  modalCancel: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  modalCancelText: { color: '#64748b', fontWeight: '600', fontSize: 15 },
  modalConfirm: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', backgroundColor: '#16a34a' },
  modalConfirmText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
