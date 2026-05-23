import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { extractApiError } from '../../lib/errors';

interface Client { id: string; name: string }
interface Product { id: string; name: string; unitPrice: string; unit: string; currency: string; category?: string | null }
interface LineItem {
  key: string;
  productId?: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPct: number;
  taxRatePct: number;
}

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'];
let _keyCounter = 0;
function nextKey() { return `inv_item_${++_keyCounter}_${Date.now()}`; }
function emptyItem(): LineItem {
  return { key: nextKey(), name: '', description: '', quantity: 1, unitPrice: 0, discountPct: 0, taxRatePct: 0 };
}

export default function NewInvoiceScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [currency, setCurrency] = useState('INR');
  const [items, setItems] = useState<LineItem[]>([emptyItem()]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [termsConditions, setTermsConditions] = useState('');
  const [dueInDays, setDueInDays] = useState('30');
  const [creating, setCreating] = useState(false);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const clients = useQuery<{ data: Client[] }>({ queryKey: ['clients'], queryFn: async () => (await api.get('/clients')).data });
  const products = useQuery<{ data: Product[] }>({ queryKey: ['products'], queryFn: async () => (await api.get('/products')).data });

  const clientList = clients.data?.data ?? [];
  const productList = products.data?.data ?? [];
  const filteredProducts = productSearch ? productList.filter((p) => p.name.toLowerCase().includes(productSearch.toLowerCase())) : productList;
  const selectedClient = clientList.find((c) => c.id === selectedClientId);

  const addProductAsItem = (product: Product) => {
    setItems((prev) => [...prev, { key: nextKey(), productId: product.id, name: product.name, description: '', quantity: 1, unitPrice: Number(product.unitPrice) || 0, discountPct: 0, taxRatePct: 0 }]);
    setShowProductPicker(false);
    setProductSearch('');
  };

  const updateItem = (key: string, field: keyof LineItem, value: any) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, [field]: value } : it)));
  };
  const removeItem = (key: string) => { setItems((prev) => prev.filter((it) => it.key !== key)); };

  const subtotal = items.reduce((s, i) => { const line = i.quantity * i.unitPrice; return s + line * (1 - i.discountPct / 100); }, 0);
  const taxTotal = items.reduce((s, i) => { const line = i.quantity * i.unitPrice * (1 - i.discountPct / 100); return s + line * (i.taxRatePct / 100); }, 0);
  const grandTotal = subtotal + taxTotal;
  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  const fmt = (v: number) => `${sym}${v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

  const createInvoice = async () => {
    if (!selectedClientId) { Alert.alert('Select a client'); return; }
    if (items.length === 0 || !items.some((i) => i.name.trim())) { Alert.alert('Add items', 'At least one item with a name is required.'); return; }
    setCreating(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const due = new Date(Date.now() + (Number(dueInDays) || 30) * 86400000).toISOString().split('T')[0];
      const body = {
        clientId: selectedClientId,
        issueDate: today,
        dueDate: due,
        currency,
        notes: notes.trim() || undefined,
        termsConditions: termsConditions.trim() || undefined,
        items: items.filter((it) => it.name.trim()).map((it, i) => ({
          productId: it.productId || undefined,
          name: it.name,
          description: it.description || undefined,
          quantity: it.quantity,
          unitPrice: it.unitPrice.toFixed(2),
          discountPct: it.discountPct,
          taxRatePct: it.taxRatePct,
          position: i,
        })),
      };
      const { data } = await api.post('/invoices', body);
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      Alert.alert('Invoice Created', `${data.number ?? 'Invoice'} created successfully.`, [
        { text: 'View', onPress: () => router.replace(`/invoice/${data.id}`) },
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('Error', extractApiError(e, 'Failed to create invoice.'));
    } finally { setCreating(false); }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}><Text style={s.backBtn}>{'←'} Back</Text></TouchableOpacity>
        <Text style={s.topTitle}>New Invoice</Text>
        <View style={{ width: 60 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">

          {/* Currency */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Currency</Text>
            <View style={s.chipRow}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} style={[s.chip, currency === c && s.chipActive]} onPress={() => setCurrency(c)}>
                  <Text style={[s.chipText, currency === c && s.chipTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Client */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Bill To (Client) *</Text>
            <TouchableOpacity style={s.pickerBtn} onPress={() => setShowClientPicker(!showClientPicker)}>
              <Text style={selectedClient ? s.pickerSelected : s.pickerPlaceholder}>{selectedClient?.name ?? 'Select a client...'}</Text>
              <Text style={s.chevron}>{showClientPicker ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {showClientPicker && (
              <View style={s.pickerList}>
                {clientList.map((c) => (
                  <TouchableOpacity key={c.id} style={[s.pickerItem, c.id === selectedClientId && { backgroundColor: '#f0f0ff' }]} onPress={() => { setSelectedClientId(c.id); setShowClientPicker(false); }}>
                    <Text style={[s.pickerItemText, c.id === selectedClientId && { color: '#4f46e5', fontWeight: '600' }]}>{c.name}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={s.pickerItem} onPress={() => { setShowClientPicker(false); router.push('/client/new'); }}>
                  <Text style={[s.pickerItemText, { color: '#4f46e5' }]}>+ Create new client</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Due Date */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Payment Due In (days)</Text>
            <TextInput style={s.input} keyboardType="number-pad" value={dueInDays} onChangeText={setDueInDays} placeholder="30" placeholderTextColor="#94a3b8" />
          </View>

          {/* Items */}
          <View style={s.section}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={s.sectionTitle}>Items ({items.length})</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={s.addBtn} onPress={() => setShowProductPicker(true)}>
                  <Text style={s.addBtnText}>+ Product</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.addBtn, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]} onPress={() => setItems((p) => [...p, emptyItem()])}>
                  <Text style={[s.addBtnText, { color: '#16a34a' }]}>+ Custom</Text>
                </TouchableOpacity>
              </View>
            </View>
            {items.map((item, idx) => (
              <View key={item.key} style={s.itemCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#94a3b8' }}>#{idx + 1}</Text>
                  <TouchableOpacity onPress={() => removeItem(item.key)}><Text style={{ color: '#dc2626', fontSize: 12, fontWeight: '600' }}>Remove</Text></TouchableOpacity>
                </View>
                <TextInput style={s.itemInput} placeholder="Item name *" placeholderTextColor="#94a3b8" value={item.name} onChangeText={(v) => updateItem(item.key, 'name', v)} />
                <TextInput style={s.itemInput} placeholder="Description (optional)" placeholderTextColor="#94a3b8" value={item.description} onChangeText={(v) => updateItem(item.key, 'description', v)} />
                <View style={s.row}>
                  <View style={{ flex: 1 }}><Text style={s.mini}>QTY</Text><TextInput style={s.smallInput} keyboardType="decimal-pad" value={String(item.quantity)} onChangeText={(v) => updateItem(item.key, 'quantity', Number(v) || 0)} /></View>
                  <View style={{ flex: 1.5 }}><Text style={s.mini}>UNIT PRICE</Text><TextInput style={s.smallInput} keyboardType="decimal-pad" value={String(item.unitPrice)} onChangeText={(v) => updateItem(item.key, 'unitPrice', Number(v) || 0)} /></View>
                </View>
                <View style={s.row}>
                  <View style={{ flex: 1 }}><Text style={s.mini}>DISC %</Text><TextInput style={s.smallInput} keyboardType="decimal-pad" value={String(item.discountPct)} onChangeText={(v) => updateItem(item.key, 'discountPct', Number(v) || 0)} /></View>
                  <View style={{ flex: 1 }}><Text style={s.mini}>TAX %</Text><TextInput style={s.smallInput} keyboardType="decimal-pad" value={String(item.taxRatePct)} onChangeText={(v) => updateItem(item.key, 'taxRatePct', Number(v) || 0)} /></View>
                  <View style={{ flex: 1.2, alignItems: 'flex-end', justifyContent: 'flex-end' }}><Text style={s.mini}>TOTAL</Text><Text style={{ fontSize: 14, fontWeight: '700', color: '#0f172a' }}>{fmt(item.quantity * item.unitPrice * (1 - item.discountPct / 100))}</Text></View>
                </View>
              </View>
            ))}
          </View>

          {/* Totals */}
          {items.length > 0 && (
            <View style={s.section}>
              <View style={s.totalRow}><Text style={s.totalLabel}>Subtotal</Text><Text style={s.totalVal}>{fmt(subtotal)}</Text></View>
              <View style={s.totalRow}><Text style={s.totalLabel}>Tax</Text><Text style={s.totalVal}>{fmt(taxTotal)}</Text></View>
              <View style={[s.totalRow, { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 8, paddingTop: 10 }]}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a' }}>Grand Total</Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#4f46e5' }}>{fmt(grandTotal)}</Text>
              </View>
            </View>
          )}

          {/* Notes & Terms */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Notes (optional)</Text>
            <TextInput style={s.textArea} multiline placeholder="Payment terms, bank info, etc." placeholderTextColor="#94a3b8" value={notes} onChangeText={setNotes} textAlignVertical="top" />
          </View>
          <View style={s.section}>
            <Text style={s.sectionTitle}>Terms & Conditions (optional)</Text>
            <TextInput style={[s.textArea, { minHeight: 80 }]} multiline placeholder="Enter terms and conditions..." placeholderTextColor="#94a3b8" value={termsConditions} onChangeText={setTermsConditions} textAlignVertical="top" />
          </View>

          <TouchableOpacity style={[s.createBtn, (!selectedClientId || items.length === 0) && { opacity: 0.5 }]} onPress={createInvoice} disabled={creating || !selectedClientId || items.length === 0} activeOpacity={0.8}>
            {creating ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.createBtnText}>Create Invoice</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Product Picker Modal */}
      <Modal visible={showProductPicker} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: '#0f172a' }}>Add Product</Text>
              <TouchableOpacity onPress={() => { setShowProductPicker(false); setProductSearch(''); }}><Text style={{ color: '#64748b', fontSize: 16, fontWeight: '600' }}>Close</Text></TouchableOpacity>
            </View>
            <TextInput style={s.searchInput} placeholder="Search products..." placeholderTextColor="#94a3b8" value={productSearch} onChangeText={setProductSearch} />
            <FlatList data={filteredProducts} keyExtractor={(p) => p.id} style={{ maxHeight: 340 }} renderItem={({ item: p }) => (
              <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }} onPress={() => addProductAsItem(p)}>
                <View style={{ flex: 1 }}><Text style={{ fontSize: 15, fontWeight: '500', color: '#0f172a' }}>{p.name}</Text>{p.category && <Text style={{ fontSize: 12, color: '#64748b' }}>{p.category}</Text>}</View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#4f46e5' }}>{fmt(Number(p.unitPrice))}</Text>
              </TouchableOpacity>
            )} ListEmptyComponent={<View style={{ alignItems: 'center', paddingTop: 30 }}><Text style={{ color: '#64748b' }}>No products found</Text><TouchableOpacity style={{ marginTop: 12 }} onPress={() => { setShowProductPicker(false); router.push('/product/new'); }}><Text style={{ color: '#4f46e5', fontWeight: '600' }}>+ Create New Product</Text></TouchableOpacity></View>} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  section: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  chipActive: { backgroundColor: '#4f46e520', borderColor: '#4f46e5' },
  chipText: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  chipTextActive: { color: '#4f46e5', fontWeight: '600' },
  pickerBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#f8fafc', marginTop: 8 },
  pickerPlaceholder: { fontSize: 15, color: '#94a3b8' },
  pickerSelected: { fontSize: 15, color: '#0f172a', fontWeight: '500' },
  chevron: { fontSize: 10, color: '#64748b' },
  pickerList: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, marginTop: 8, overflow: 'hidden', maxHeight: 200 },
  pickerItem: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  pickerItemText: { fontSize: 15, color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#0f172a', backgroundColor: '#f8fafc', marginTop: 8 },
  addBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#c7d2fe', backgroundColor: '#eef2ff' },
  addBtnText: { fontSize: 12, fontWeight: '600', color: '#4f46e5' },
  itemCard: { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  itemInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: '#0f172a', backgroundColor: '#fff', marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8, marginTop: 6 },
  mini: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginBottom: 3 },
  smallInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 14, color: '#0f172a', backgroundColor: '#fff' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { fontSize: 14, color: '#64748b' },
  totalVal: { fontSize: 14, color: '#0f172a' },
  textArea: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', minHeight: 60, backgroundColor: '#f8fafc', marginTop: 8 },
  createBtn: { backgroundColor: '#2563eb', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40, maxHeight: '80%' },
  searchInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc', marginBottom: 8 },
});
