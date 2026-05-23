import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { extractApiError } from '../../lib/errors';

interface ServerItem {
  id?: string;
  productId?: string | null;
  name?: string;
  description?: string | null;
  quantity: string | number;
  unitPrice: string;
  discountPct?: string | number | null;
  taxRatePct?: string | number | null;
  position?: number;
}

interface ServerInvoice {
  id: string;
  number: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes: string | null;
  termsConditions: string | null;
  items: ServerItem[];
}

interface LineItem {
  key: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  taxRatePct: number;
}

let _k = 0;
const nextKey = () => `it_${++_k}_${Date.now()}`;
const newItem = (): LineItem => ({
  key: nextKey(),
  name: '',
  description: '',
  quantity: 1,
  unitPrice: 0,
  discountPct: 0,
  taxRatePct: 0,
});

const toISO = (d: string) => {
  // server may send full ISO; UI uses YYYY-MM-DD
  return d.length >= 10 ? d.slice(0, 10) : d;
};

export default function EditInvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currency, setCurrency] = useState('INR');
  const [issueDate, setIssueDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [termsConditions, setTerms] = useState('');
  const [items, setItems] = useState<LineItem[]>([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get<ServerInvoice>(`/invoices/${id}`)
      .then((r) => {
        const inv = r.data;
        setStatus(inv.status);
        setCurrency(inv.currency);
        setIssueDate(toISO(inv.issueDate));
        setDueDate(toISO(inv.dueDate));
        setNotes(inv.notes ?? '');
        setTerms(inv.termsConditions ?? '');
        setItems(
          (inv.items ?? []).map((it) => ({
            key: nextKey(),
            name: it.name ?? '',
            description: it.description ?? '',
            quantity: Number(it.quantity) || 1,
            unitPrice: Number(it.unitPrice) || 0,
            discountPct: Number(it.discountPct ?? 0) || 0,
            taxRatePct: Number(it.taxRatePct ?? 0) || 0,
          })),
        );
      })
      .catch((e) => {
        Alert.alert('Error', extractApiError(e, 'Failed to load invoice.'));
        router.back();
      })
      .finally(() => setLoading(false));
  }, [id]);

  const updateItem = (k: string, field: keyof LineItem, value: string | number) =>
    setItems((prev) => prev.map((it) => (it.key === k ? { ...it, [field]: value } : it)));

  const removeItem = (k: string) =>
    setItems((prev) => prev.filter((it) => it.key !== k));

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice * (1 - i.discountPct / 100), 0);
  const taxTotal = items.reduce((s, i) => {
    const net = i.quantity * i.unitPrice * (1 - i.discountPct / 100);
    return s + net * (i.taxRatePct / 100);
  }, 0);
  const grandTotal = subtotal + taxTotal;
  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  const fmt = (n: number) => `${sym}${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

  const onSave = async () => {
    if (status !== 'DRAFT') {
      Alert.alert('Locked', 'Only DRAFT invoices can be edited.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('No items', 'Add at least one line item.');
      return;
    }
    for (const it of items) {
      if (!it.name.trim()) {
        Alert.alert('Missing item name', 'Every item needs a name.');
        return;
      }
    }
    setSaving(true);
    try {
      await api.patch(`/invoices/${id}`, {
        issueDate,
        dueDate,
        currency,
        notes: notes.trim() || undefined,
        termsConditions: termsConditions.trim() || undefined,
        items: items.map((it, i) => ({
          name: it.name.trim(),
          description: it.description.trim() || undefined,
          quantity: it.quantity,
          unitPrice: it.unitPrice.toFixed(2),
          discountPct: it.discountPct,
          taxRatePct: it.taxRatePct,
          position: i,
        })),
      });
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      Alert.alert('Invoice Updated', 'Your changes have been saved.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('Error', extractApiError(e, 'Failed to update invoice.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={st.safe}>
        <StatusBar style="dark" />
        <ActivityIndicator style={{ marginTop: 60 }} color="#4f46e5" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={st.safe}>
      <StatusBar style="dark" />
      <View style={st.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={st.backBtn}>{'←'} Back</Text>
        </TouchableOpacity>
        <Text style={st.topTitle}>Edit Invoice</Text>
        <View style={{ width: 60 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
          {status !== 'DRAFT' && (
            <View style={st.warning}>
              <Text style={st.warningText}>
                This invoice is {status} and cannot be edited. Only DRAFT invoices are editable.
              </Text>
            </View>
          )}

          <View style={st.card}>
            <Text style={st.label}>Issue Date</Text>
            <TextInput
              style={st.input}
              value={issueDate}
              onChangeText={setIssueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94a3b8"
            />

            <Text style={st.label}>Due Date</Text>
            <TextInput
              style={st.input}
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94a3b8"
            />
          </View>

          <Text style={st.sectionTitle}>Line Items</Text>
          {items.map((it, idx) => (
            <View key={it.key} style={st.itemCard}>
              <View style={st.itemHead}>
                <Text style={st.itemNum}>#{idx + 1}</Text>
                {items.length > 1 && (
                  <TouchableOpacity onPress={() => removeItem(it.key)}>
                    <Text style={st.removeBtn}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                style={st.input}
                value={it.name}
                placeholder="Item name"
                placeholderTextColor="#94a3b8"
                onChangeText={(v) => updateItem(it.key, 'name', v)}
              />
              <TextInput
                style={[st.input, { minHeight: 60 }]}
                value={it.description}
                placeholder="Description (optional)"
                placeholderTextColor="#94a3b8"
                onChangeText={(v) => updateItem(it.key, 'description', v)}
                multiline
                textAlignVertical="top"
              />
              <View style={st.row}>
                <View style={{ flex: 1 }}>
                  <Text style={st.miniLabel}>Qty</Text>
                  <TextInput
                    style={st.input}
                    keyboardType="decimal-pad"
                    value={String(it.quantity)}
                    onChangeText={(v) => updateItem(it.key, 'quantity', parseFloat(v) || 0)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.miniLabel}>Unit Price</Text>
                  <TextInput
                    style={st.input}
                    keyboardType="decimal-pad"
                    value={String(it.unitPrice)}
                    onChangeText={(v) => updateItem(it.key, 'unitPrice', parseFloat(v) || 0)}
                  />
                </View>
              </View>
              <View style={st.row}>
                <View style={{ flex: 1 }}>
                  <Text style={st.miniLabel}>Discount %</Text>
                  <TextInput
                    style={st.input}
                    keyboardType="decimal-pad"
                    value={String(it.discountPct)}
                    onChangeText={(v) => updateItem(it.key, 'discountPct', parseFloat(v) || 0)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={st.miniLabel}>Tax %</Text>
                  <TextInput
                    style={st.input}
                    keyboardType="decimal-pad"
                    value={String(it.taxRatePct)}
                    onChangeText={(v) => updateItem(it.key, 'taxRatePct', parseFloat(v) || 0)}
                  />
                </View>
              </View>
            </View>
          ))}

          <TouchableOpacity style={st.addItem} onPress={() => setItems((prev) => [...prev, newItem()])}>
            <Text style={st.addItemText}>+ Add Item</Text>
          </TouchableOpacity>

          <View style={st.totalsCard}>
            <View style={st.totalRow}>
              <Text style={st.totalLabel}>Subtotal</Text>
              <Text style={st.totalValue}>{fmt(subtotal)}</Text>
            </View>
            <View style={st.totalRow}>
              <Text style={st.totalLabel}>Tax</Text>
              <Text style={st.totalValue}>{fmt(taxTotal)}</Text>
            </View>
            <View style={[st.totalRow, st.grandTotalRow]}>
              <Text style={st.grandTotalLabel}>Grand Total</Text>
              <Text style={st.grandTotalValue}>{fmt(grandTotal)}</Text>
            </View>
          </View>

          <View style={st.card}>
            <Text style={st.label}>Notes</Text>
            <TextInput
              style={[st.input, { minHeight: 80 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional notes shown on the invoice"
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
            />
            <Text style={st.label}>Terms & Conditions</Text>
            <TextInput
              style={[st.input, { minHeight: 80 }]}
              value={termsConditions}
              onChangeText={setTerms}
              placeholder="Optional terms"
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity
            style={[st.saveBtn, (saving || status !== 'DRAFT') && { opacity: 0.5 }]}
            onPress={onSave}
            disabled={saving || status !== 'DRAFT'}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={st.saveBtnText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  warning: { backgroundColor: '#fef3c7', borderColor: '#fbbf24', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16 },
  warningText: { color: '#92400e', fontSize: 13 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 12 },
  miniLabel: { fontSize: 11, fontWeight: '600', color: '#64748b', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginBottom: 8,
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 8, marginTop: 4 },
  itemCard: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 12 },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  itemNum: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  removeBtn: { fontSize: 12, color: '#dc2626', fontWeight: '600' },
  addItem: { borderWidth: 1, borderColor: '#4f46e5', borderStyle: 'dashed', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginBottom: 16 },
  addItemText: { color: '#4f46e5', fontWeight: '700', fontSize: 14 },
  totalsCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { fontSize: 14, color: '#64748b' },
  totalValue: { fontSize: 14, color: '#0f172a' },
  grandTotalRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 8, paddingTop: 12 },
  grandTotalLabel: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  grandTotalValue: { fontSize: 18, fontWeight: '700', color: '#4f46e5' },
  saveBtn: { backgroundColor: '#4f46e5', paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
