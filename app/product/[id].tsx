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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

interface ProductDetail {
  id: string; name: string; sku: string | null; description: string | null;
  unitPrice: string; unit: string; currency: string; category: string | null;
  hsnSac: string | null;
}

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'];
const UNITS = ['unit', 'hour', 'day', 'month', 'project', 'page', 'word', 'kg', 'piece'];

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: product, isLoading } = useQuery<ProductDetail>({
    queryKey: ['product', id],
    queryFn: async () => (await api.get(`/products/${id}`)).data,
    enabled: !!id,
  });

  const [name, setName] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [unit, setUnit] = useState('unit');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');

  useEffect(() => {
    if (product) {
      setName(product.name);
      setUnitPrice(product.unitPrice);
      setCurrency(product.currency);
      setUnit(product.unit);
      setCategory(product.category ?? '');
      setDescription(product.description ?? '');
      setSku(product.sku ?? '');
    }
  }, [product]);

  const save = async () => {
    if (!name.trim()) { Alert.alert('Name required'); return; }
    setSaving(true);
    try {
      await api.patch(`/products/${id}`, {
        name: name.trim(),
        unitPrice: parseFloat(unitPrice) || 0,
        currency, unit,
        category: category.trim() || undefined,
        description: description.trim() || undefined,
        sku: sku.trim() || undefined,
      });
      queryClient.invalidateQueries({ queryKey: ['product', id] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setEditing(false);
      Alert.alert('Saved', 'Product updated.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message ?? 'Failed to update.');
    } finally { setSaving(false); }
  };

  const deleteProduct = () => {
    Alert.alert('Delete Product', 'This will archive the product. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/products/${id}`);
          queryClient.invalidateQueries({ queryKey: ['products'] });
          router.back();
        } catch (e: any) {
          Alert.alert('Error', e?.response?.data?.message ?? 'Failed to delete.');
        }
      }},
    ]);
  };

  if (isLoading || !product) {
    return <SafeAreaView style={s.safe}><StatusBar style="dark" /><ActivityIndicator style={{ marginTop: 60 }} color="#4f46e5" /></SafeAreaView>;
  }

  const sym = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}><Text style={s.backBtn}>{'←'} Back</Text></TouchableOpacity>
        <Text style={s.topTitle}>Product</Text>
        {!editing ? (
          <TouchableOpacity onPress={() => setEditing(true)}><Text style={s.editLink}>Edit</Text></TouchableOpacity>
        ) : <View style={{ width: 40 }} />}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {!editing ? (
            <View style={s.card}>
              <Text style={s.prodName}>{product.name}</Text>
              <Text style={s.prodPrice}>{sym}{Number(product.unitPrice).toFixed(2)} / {product.unit}</Text>
              {product.sku && <InfoRow label="SKU" value={product.sku} />}
              {product.category && <InfoRow label="Category" value={product.category} />}
              {product.description && <InfoRow label="Description" value={product.description} />}
              {product.hsnSac && <InfoRow label="HSN/SAC" value={product.hsnSac} />}
              <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 12 }}>Currency: {product.currency}</Text>
            </View>
          ) : (
            <View style={s.card}>
              <Text style={s.label}>Name *</Text>
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Product name" placeholderTextColor="#94a3b8" />

              <Text style={s.label}>SKU</Text>
              <TextInput style={s.input} value={sku} onChangeText={setSku} placeholder="Optional SKU" placeholderTextColor="#94a3b8" />

              <Text style={s.label}>Unit Price</Text>
              <TextInput style={s.input} value={unitPrice} onChangeText={setUnitPrice} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor="#94a3b8" />

              <Text style={s.label}>Currency</Text>
              <View style={s.chipRow}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity key={c} style={[s.chip, currency === c && s.chipActive]} onPress={() => setCurrency(c)}>
                    <Text style={[s.chipText, currency === c && s.chipTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Unit</Text>
              <View style={s.chipRow}>
                {UNITS.map((u) => (
                  <TouchableOpacity key={u} style={[s.chip, unit === u && s.chipActive]} onPress={() => setUnit(u)}>
                    <Text style={[s.chipText, unit === u && s.chipTextActive]}>{u}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Category</Text>
              <TextInput style={s.input} value={category} onChangeText={setCategory} placeholder="e.g. Electronics, Services" placeholderTextColor="#94a3b8" />

              <Text style={s.label}>Description</Text>
              <TextInput style={[s.input, { minHeight: 60 }]} value={description} onChangeText={setDescription} multiline textAlignVertical="top" placeholder="Product description" placeholderTextColor="#94a3b8" />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity style={s.saveBtn} onPress={save} disabled={saving}>
                  <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setEditing(false)}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <TouchableOpacity style={s.deleteBtn} onPress={deleteProduct}>
            <Text style={s.deleteText}>Delete Product</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
      <Text style={{ width: 90, fontSize: 13, color: '#64748b' }}>{label}</Text>
      <Text style={{ flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  editLink: { fontSize: 15, color: '#4f46e5', fontWeight: '600' },
  content: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  prodName: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  prodPrice: { fontSize: 18, fontWeight: '600', color: '#4f46e5', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 4, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  chipActive: { backgroundColor: '#4f46e520', borderColor: '#4f46e5' },
  chipText: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  chipTextActive: { color: '#4f46e5', fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#4f46e5', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#64748b', fontWeight: '600', fontSize: 14 },
  deleteBtn: { borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 14, alignItems: 'center' },
  deleteText: { color: '#dc2626', fontWeight: '600', fontSize: 14 },
});
