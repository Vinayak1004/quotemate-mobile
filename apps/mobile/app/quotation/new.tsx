import { useEffect, useState } from 'react';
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

interface Client { id: string; name: string; email?: string | null }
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
function nextKey() { return `item_${++_keyCounter}_${Date.now()}`; }

function emptyItem(): LineItem {
  return { key: nextKey(), name: '', description: '', quantity: 1, unitPrice: 0, discountPct: 0, taxRatePct: 0 };
}

export default function NewQuotationScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<'choose' | 'ai' | 'manual'>('choose');
  const [currency, setCurrency] = useState('INR');

  // AI state
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);

  // Shared state
  const [items, setItems] = useState<LineItem[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [termsConditions, setTermsConditions] = useState('');
  const [creating, setCreating] = useState(false);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const clients = useQuery<{ data: Client[] }>({
    queryKey: ['clients'],
    queryFn: async () => (await api.get('/clients')).data,
  });
  const products = useQuery<{ data: Product[] }>({
    queryKey: ['products'],
    queryFn: async () => (await api.get('/products')).data,
  });

  const clientList = clients.data?.data ?? [];
  const productList = products.data?.data ?? [];
  const filteredProducts = productSearch
    ? productList.filter((p) => p.name.toLowerCase().includes(productSearch.toLowerCase()))
    : productList;
  const selectedClient = clientList.find((c) => c.id === selectedClientId);

  const generateWithAI = async () => {
    if (!prompt.trim()) {
      Alert.alert('Enter a prompt', 'Describe what the quotation should contain.\n\nExamples:\n- 15 laptops for 75,000 INR each\n- Website redesign with 5 pages\n- 100 branded t-shirts at Rs 250 each');
      return;
    }
    setGenerating(true);
    try {
      const { data } = await api.post('/ai/quotations/generate', {
        prompt: prompt.trim(),
        currency,
      });
      const draft = data.draft ?? data;
      const generated: LineItem[] = (draft.items ?? data.items ?? data.lineItems ?? []).map((it: any) => ({
        key: nextKey(),
        name: it.name ?? it.description ?? '',
        description: it.description ?? '',
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        discountPct: Number(it.discountPct) || 0,
        taxRatePct: Number(it.taxRatePct) || 0,
      }));
      if (draft.notes) setNotes(draft.notes);
      if (draft.termsConditions) setTermsConditions(draft.termsConditions);
      if (draft.currency) setCurrency(draft.currency);
      if (data.resolvedClientId) setSelectedClientId(data.resolvedClientId);
      setItems(generated);
      if (generated.length === 0) {
        Alert.alert('No items generated', 'Try a more detailed prompt. For example:\n- 15 HP laptops at Rs 75,000 each\n- Office furniture setup with 10 chairs and 5 tables');
      } else {
        setMode('manual');
      }
    } catch (e) {
      Alert.alert('AI Error', extractApiError(e, 'Failed to generate quotation. Try again.'));
    } finally {
      setGenerating(false);
    }
  };

  const addProductAsItem = (product: Product) => {
    setItems((prev) => [
      ...prev,
      {
        key: nextKey(),
        productId: product.id,
        name: product.name,
        description: '',
        quantity: 1,
        unitPrice: Number(product.unitPrice) || 0,
        discountPct: 0,
        taxRatePct: 0,
      },
    ]);
    setShowProductPicker(false);
    setProductSearch('');
  };

  const updateItem = (key: string, field: keyof LineItem, value: any) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, [field]: value } : it)));
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  };

  const subtotal = items.reduce((s, i) => {
    const line = i.quantity * i.unitPrice;
    const disc = line * (i.discountPct / 100);
    return s + (line - disc);
  }, 0);
  const taxTotal = items.reduce((s, i) => {
    const line = i.quantity * i.unitPrice;
    const disc = line * (i.discountPct / 100);
    return s + (line - disc) * (i.taxRatePct / 100);
  }, 0);
  const grandTotal = subtotal + taxTotal;

  const currencySymbol = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  const fmtMoney = (v: number) => `${currencySymbol}${v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

  const createQuotation = async () => {
    if (!selectedClientId) {
      Alert.alert('Select a client', 'Please pick a client for this quotation.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('No items', 'Add at least one item to the quotation.');
      return;
    }
    for (const it of items) {
      if (!it.name.trim()) {
        Alert.alert('Missing item name', 'All items must have a name.');
        return;
      }
    }
    setCreating(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const validUntil = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
      const body = {
        clientId: selectedClientId,
        issueDate: today,
        validUntil,
        currency,
        notes: notes.trim() || undefined,
        termsConditions: termsConditions.trim() || undefined,
        items: items.map((it, i) => ({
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
      const { data } = await api.post('/quotations', body);
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      Alert.alert('Quotation Created', `${data.number ?? 'Quotation'} created successfully.`, [
        { text: 'View', onPress: () => router.replace(`/quotation/${data.id}`) },
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('Error', extractApiError(e, 'Failed to create quotation.'));
    } finally {
      setCreating(false);
    }
  };

  // ---- Mode Chooser ----
  if (mode === 'choose') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backBtn}>{'←'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>New Quotation</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={styles.chooser}>
          <Text style={styles.chooserTitle}>How would you like to create?</Text>
          <Text style={styles.chooserDesc}>Choose AI to auto-generate from a description, or Manual to build item by item.</Text>

          <TouchableOpacity style={styles.modeCard} onPress={() => setMode('ai')} activeOpacity={0.7}>
            <View style={[styles.modeIcon, { backgroundColor: '#eef2ff' }]}>
              <Text style={{ fontSize: 24 }}>AI</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modeTitle}>Generate with AI</Text>
              <Text style={styles.modeDesc}>Describe what you need in plain language and AI will create line items automatically</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.modeCard} onPress={() => { setMode('manual'); setItems([emptyItem()]); }} activeOpacity={0.7}>
            <View style={[styles.modeIcon, { backgroundColor: '#f0fdf4' }]}>
              <Text style={{ fontSize: 24 }}>M</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modeTitle}>Create Manually</Text>
              <Text style={styles.modeDesc}>Add products, set quantities, prices, discounts, and tax rates yourself</Text>
            </View>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---- AI Prompt Screen ----
  if (mode === 'ai') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => setMode('choose')}>
            <Text style={styles.backBtn}>{'←'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>AI Generation</Text>
          <View style={{ width: 60 }} />
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Currency</Text>
              <View style={styles.chipRow}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity key={c} style={[styles.chip, currency === c && styles.chipActive]} onPress={() => setCurrency(c)}>
                    <Text style={[styles.chipText, currency === c && styles.chipTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Describe your quotation</Text>
              <Text style={styles.sectionDesc}>Write what you need in plain language. AI will generate items with prices.</Text>
              <TextInput
                style={styles.promptInput}
                multiline
                numberOfLines={4}
                placeholder={"Examples:\n- 15 HP laptops at Rs 75,000 each\n- Website redesign: 5 pages, SEO, hosting\n- 100 branded t-shirts at Rs 250 each with 18% GST"}
                placeholderTextColor="#94a3b8"
                value={prompt}
                onChangeText={setPrompt}
                textAlignVertical="top"
              />
              <TouchableOpacity
                style={[styles.aiBtn, generating && { opacity: 0.6 }]}
                onPress={generateWithAI}
                disabled={generating}
                activeOpacity={0.8}
              >
                {generating ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.aiBtnText}>Generate with AI</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ---- Manual / Editing Screen (also used after AI generates) ----
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => { if (items.length > 0 && items.some(i => i.name)) { Alert.alert('Discard?', 'You have unsaved items. Go back?', [{ text: 'Stay' }, { text: 'Discard', style: 'destructive', onPress: () => setMode('choose') }]); } else { setMode('choose'); } }}>
          <Text style={styles.backBtn}>{'←'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Quotation Details</Text>
        <View style={{ width: 60 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

          {/* Currency */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Currency</Text>
            <View style={styles.chipRow}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} style={[styles.chip, currency === c && styles.chipActive]} onPress={() => setCurrency(c)}>
                  <Text style={[styles.chipText, currency === c && styles.chipTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Client Picker */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Client *</Text>
            <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowClientPicker(!showClientPicker)}>
              <Text style={selectedClient ? styles.pickerBtnTextSelected : styles.pickerBtnText}>
                {selectedClient?.name ?? 'Select a client...'}
              </Text>
              <Text style={styles.pickerChevron}>{showClientPicker ? '▲' : '▼'}</Text>
            </TouchableOpacity>
            {showClientPicker && (
              <View style={styles.pickerList}>
                {clients.isLoading ? (
                  <ActivityIndicator style={{ padding: 16 }} color="#4f46e5" />
                ) : clientList.length === 0 ? (
                  <TouchableOpacity style={styles.pickerItem} onPress={() => router.push('/client/new')}>
                    <Text style={[styles.pickerItemText, { color: '#4f46e5' }]}>+ Create new client</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    {clientList.map((c) => (
                      <TouchableOpacity key={c.id} style={[styles.pickerItem, c.id === selectedClientId && styles.pickerItemSelected]} onPress={() => { setSelectedClientId(c.id); setShowClientPicker(false); }}>
                        <Text style={[styles.pickerItemText, c.id === selectedClientId && { color: '#4f46e5', fontWeight: '600' }]}>{c.name}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={styles.pickerItem} onPress={() => { setShowClientPicker(false); router.push('/client/new'); }}>
                      <Text style={[styles.pickerItemText, { color: '#4f46e5' }]}>+ Create new client</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}
          </View>

          {/* Line Items */}
          <View style={styles.section}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={styles.sectionTitle}>Items ({items.length})</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={styles.smallBtn} onPress={() => setShowProductPicker(true)}>
                  <Text style={styles.smallBtnText}>+ Product</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallBtn, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]} onPress={() => setItems((prev) => [...prev, emptyItem()])}>
                  <Text style={[styles.smallBtnText, { color: '#16a34a' }]}>+ Custom</Text>
                </TouchableOpacity>
              </View>
            </View>

            {items.map((item, idx) => (
              <View key={item.key} style={styles.itemCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={styles.itemIndex}>#{idx + 1}</Text>
                  <TouchableOpacity onPress={() => removeItem(item.key)}>
                    <Text style={{ color: '#dc2626', fontSize: 13, fontWeight: '600' }}>Remove</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.itemInput}
                  placeholder="Item name *"
                  placeholderTextColor="#94a3b8"
                  value={item.name}
                  onChangeText={(v) => updateItem(item.key, 'name', v)}
                />
                <TextInput
                  style={[styles.itemInput, { minHeight: 40 }]}
                  placeholder="Description (optional)"
                  placeholderTextColor="#94a3b8"
                  value={item.description}
                  onChangeText={(v) => updateItem(item.key, 'description', v)}
                  multiline
                />
                <View style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLabel}>Qty</Text>
                    <TextInput
                      style={styles.itemInputSmall}
                      keyboardType="decimal-pad"
                      value={String(item.quantity)}
                      onChangeText={(v) => updateItem(item.key, 'quantity', Number(v) || 0)}
                    />
                  </View>
                  <View style={{ flex: 1.5 }}>
                    <Text style={styles.miniLabel}>Unit Price</Text>
                    <TextInput
                      style={styles.itemInputSmall}
                      keyboardType="decimal-pad"
                      value={String(item.unitPrice)}
                      onChangeText={(v) => updateItem(item.key, 'unitPrice', Number(v) || 0)}
                    />
                  </View>
                </View>
                <View style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLabel}>Discount %</Text>
                    <TextInput
                      style={styles.itemInputSmall}
                      keyboardType="decimal-pad"
                      value={String(item.discountPct)}
                      onChangeText={(v) => updateItem(item.key, 'discountPct', Number(v) || 0)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLabel}>Tax %</Text>
                    <TextInput
                      style={styles.itemInputSmall}
                      keyboardType="decimal-pad"
                      value={String(item.taxRatePct)}
                      onChangeText={(v) => updateItem(item.key, 'taxRatePct', Number(v) || 0)}
                    />
                  </View>
                  <View style={{ flex: 1.2, alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                    <Text style={styles.miniLabel}>Line Total</Text>
                    <Text style={styles.lineTotal}>{fmtMoney(item.quantity * item.unitPrice * (1 - item.discountPct / 100))}</Text>
                  </View>
                </View>
              </View>
            ))}

            {items.length === 0 && (
              <View style={styles.emptyItems}>
                <Text style={styles.emptyItemsText}>No items yet. Tap "+ Product" or "+ Custom" above.</Text>
              </View>
            )}
          </View>

          {/* Totals */}
          {items.length > 0 && (
            <View style={styles.section}>
              <View style={styles.totalRow}><Text style={styles.totalLabel}>Subtotal</Text><Text style={styles.totalValue}>{fmtMoney(subtotal)}</Text></View>
              <View style={styles.totalRow}><Text style={styles.totalLabel}>Tax</Text><Text style={styles.totalValue}>{fmtMoney(taxTotal)}</Text></View>
              <View style={[styles.totalRow, styles.grandRow]}>
                <Text style={styles.grandLabel}>Grand Total</Text>
                <Text style={styles.grandValue}>{fmtMoney(grandTotal)}</Text>
              </View>
            </View>
          )}

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes (optional)</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              numberOfLines={2}
              placeholder="Payment terms, delivery info, etc."
              placeholderTextColor="#94a3b8"
              value={notes}
              onChangeText={setNotes}
              textAlignVertical="top"
            />
          </View>

          {/* Terms & Conditions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Terms & Conditions (optional)</Text>
            <TextInput
              style={[styles.notesInput, { minHeight: 80 }]}
              multiline
              numberOfLines={3}
              placeholder="Enter terms and conditions..."
              placeholderTextColor="#94a3b8"
              value={termsConditions}
              onChangeText={setTermsConditions}
              textAlignVertical="top"
            />
          </View>

          {/* Create Button */}
          <TouchableOpacity
            style={[styles.createBtn, (!selectedClientId || items.length === 0) && { opacity: 0.5 }]}
            onPress={createQuotation}
            disabled={creating || !selectedClientId || items.length === 0}
            activeOpacity={0.8}
          >
            {creating ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.createBtnText}>Create Quotation</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Product Picker Modal */}
      <Modal visible={showProductPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={styles.modalTitle}>Add Product</Text>
              <TouchableOpacity onPress={() => { setShowProductPicker(false); setProductSearch(''); }}>
                <Text style={{ color: '#64748b', fontSize: 16, fontWeight: '600' }}>Close</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search products..."
              placeholderTextColor="#94a3b8"
              value={productSearch}
              onChangeText={setProductSearch}
            />
            {products.isLoading ? (
              <ActivityIndicator style={{ marginTop: 20 }} color="#4f46e5" />
            ) : filteredProducts.length === 0 ? (
              <View style={{ alignItems: 'center', paddingTop: 30 }}>
                <Text style={{ color: '#64748b', fontSize: 14 }}>No products found</Text>
                <TouchableOpacity style={{ marginTop: 12 }} onPress={() => { setShowProductPicker(false); router.push('/product/new'); }}>
                  <Text style={{ color: '#4f46e5', fontWeight: '600', fontSize: 15 }}>+ Create New Product</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={filteredProducts}
                keyExtractor={(p) => p.id}
                style={{ maxHeight: 340 }}
                renderItem={({ item: p }) => (
                  <TouchableOpacity style={styles.productRow} onPress={() => addProductAsItem(p)} activeOpacity={0.6}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productName}>{p.name}</Text>
                      {p.category && <Text style={styles.productCat}>{p.category}</Text>}
                    </View>
                    <Text style={styles.productPrice}>{fmtMoney(Number(p.unitPrice))}</Text>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },

  // Chooser
  chooser: { padding: 20, flex: 1 },
  chooserTitle: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  chooserDesc: { fontSize: 14, color: '#64748b', marginBottom: 24, lineHeight: 20 },
  modeCard: { flexDirection: 'row', gap: 14, backgroundColor: '#fff', borderRadius: 14, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  modeIcon: { width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  modeDesc: { fontSize: 13, color: '#64748b', lineHeight: 18 },

  // Sections
  section: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  sectionDesc: { fontSize: 13, color: '#64748b', marginBottom: 12 },

  // Chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  chipActive: { backgroundColor: '#4f46e520', borderColor: '#4f46e5' },
  chipText: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  chipTextActive: { color: '#4f46e5', fontWeight: '600' },

  // AI
  promptInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', minHeight: 100, backgroundColor: '#f8fafc' },
  aiBtn: { backgroundColor: '#4f46e5', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  aiBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },

  // Client picker
  pickerBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#f8fafc', marginTop: 8 },
  pickerBtnText: { fontSize: 15, color: '#94a3b8' },
  pickerBtnTextSelected: { fontSize: 15, color: '#0f172a', fontWeight: '500' },
  pickerChevron: { fontSize: 10, color: '#64748b' },
  pickerList: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, marginTop: 8, overflow: 'hidden', maxHeight: 200 },
  pickerItem: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  pickerItemSelected: { backgroundColor: '#f0f0ff' },
  pickerItemText: { fontSize: 15, color: '#0f172a' },

  // Items
  smallBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#c7d2fe', backgroundColor: '#eef2ff' },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: '#4f46e5' },
  itemCard: { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  itemIndex: { fontSize: 12, fontWeight: '700', color: '#94a3b8' },
  itemInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: '#0f172a', backgroundColor: '#fff', marginBottom: 6 },
  itemInputSmall: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 14, color: '#0f172a', backgroundColor: '#fff' },
  itemRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  miniLabel: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginBottom: 3, textTransform: 'uppercase' },
  lineTotal: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  emptyItems: { alignItems: 'center', paddingVertical: 20 },
  emptyItemsText: { color: '#94a3b8', fontSize: 13 },

  // Totals
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { fontSize: 14, color: '#64748b' },
  totalValue: { fontSize: 14, color: '#0f172a' },
  grandRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 8, paddingTop: 10 },
  grandLabel: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  grandValue: { fontSize: 18, fontWeight: '700', color: '#4f46e5' },

  // Notes
  notesInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0f172a', minHeight: 60, backgroundColor: '#f8fafc', marginTop: 8 },

  // Create
  createBtn: { backgroundColor: '#16a34a', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  // Product Picker Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40, maxHeight: '80%' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  searchInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc' },
  productRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  productName: { fontSize: 15, fontWeight: '500', color: '#0f172a' },
  productCat: { fontSize: 12, color: '#64748b', marginTop: 2 },
  productPrice: { fontSize: 14, fontWeight: '600', color: '#4f46e5' },
});
