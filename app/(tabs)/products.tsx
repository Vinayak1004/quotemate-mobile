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

interface Product {
  id: string;
  name: string;
  sku: string | null;
  unitPrice: string;
  unit: string;
  currency: string;
  category: string | null;
}

export default function ProductsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const list = useQuery<{ data: Product[] }>({
    queryKey: ['products', search],
    queryFn: async () => (await api.get('/products', { params: search ? { q: search } : {} })).data,
  });

  const sym = (c: string) => c === 'INR' ? '₹' : c === 'EUR' ? '€' : c === 'GBP' ? '£' : '$';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <View>
          <Text style={s.h1}>Products</Text>
          <Text style={s.count}>{list.data?.data?.length ?? 0} total</Text>
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => router.push('/product/new')} activeOpacity={0.7}>
          <Text style={s.addBtnText}>+ New</Text>
        </TouchableOpacity>
      </View>

      <View style={s.searchWrap}>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search products..." placeholderTextColor="#94a3b8" style={s.search} />
      </View>

      {list.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
      ) : (
        <FlatList
          data={list.data?.data ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => list.refetch()} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyTitle}>No products yet</Text>
              <Text style={s.emptyText}>Add products to quickly use them in quotations and invoices</Text>
              <TouchableOpacity style={s.emptyCta} onPress={() => router.push('/product/new')}>
                <Text style={s.emptyCtaText}>Add Product</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={s.row} activeOpacity={0.6} onPress={() => router.push(`/product/${item.id}`)}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{item.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{item.name}</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                  {item.sku && <Text style={s.muted}>SKU: {item.sku}</Text>}
                  {item.category && <Text style={s.muted}>{item.category}</Text>}
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.price}>{sym(item.currency)}{Number(item.unitPrice).toFixed(2)}</Text>
                <Text style={s.unit}>per {item.unit}</Text>
              </View>
            </TouchableOpacity>
          )}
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
  addBtn: { backgroundColor: '#4f46e5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  searchWrap: { paddingHorizontal: 16, marginBottom: 8 },
  search: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, backgroundColor: '#fff', borderRadius: 12, marginTop: 8, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#fef3c720', borderWidth: 1, borderColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#d97706', fontWeight: '700', fontSize: 16 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 12 },
  price: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  unit: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#0f172a' },
  emptyText: { fontSize: 14, color: '#64748b', marginTop: 6, textAlign: 'center', paddingHorizontal: 32 },
  emptyCta: { backgroundColor: '#4f46e5', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 20 },
  emptyCtaText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
