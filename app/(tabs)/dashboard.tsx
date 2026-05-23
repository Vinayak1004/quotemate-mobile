import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../../lib/api';

interface Overview {
  revenueThisMonth: string;
  outstanding: string;
  overdue: string;
  quotationConversionPct: number | null;
  revenueDeltaPct: string | null;
}

function fmt(v: string | undefined) {
  if (v == null) return '₹0.00';
  return `₹${Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export default function DashboardScreen() {
  const router = useRouter();
  const overview = useQuery<Overview>({
    queryKey: ['overview'],
    queryFn: async () => (await api.get('/analytics/overview')).data,
  });

  const stats = overview.data
    ? [
        { label: 'Revenue', sublabel: 'this month', value: fmt(overview.data.revenueThisMonth), delta: overview.data.revenueDeltaPct, color: '#4f46e5' },
        { label: 'Outstanding', sublabel: 'unpaid', value: fmt(overview.data.outstanding), color: '#2563eb' },
        { label: 'Overdue', sublabel: 'past due', value: fmt(overview.data.overdue), color: '#dc2626' },
        { label: 'Conversion', sublabel: 'quotes', value: overview.data.quotationConversionPct != null ? `${overview.data.quotationConversionPct}%` : '--', color: '#16a34a' },
      ]
    : [];

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView style={s.scroll} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={overview.isRefetching} onRefresh={() => overview.refetch()} />}>
        <Text style={s.h1}>Dashboard</Text>

        {overview.isLoading ? (
          <ActivityIndicator style={{ marginTop: 40 }} color="#4f46e5" />
        ) : (
          <View style={s.grid}>
            {stats.map((st) => (
              <View key={st.label} style={s.card}>
                <View style={[s.cardDot, { backgroundColor: st.color }]} />
                <Text style={s.cardLabel}>{st.label}</Text>
                <Text style={s.cardValue}>{st.value}</Text>
                {'delta' in st && st.delta != null && (
                  <Text style={[s.delta, { color: Number(st.delta) >= 0 ? '#16a34a' : '#dc2626' }]}>
                    {Number(st.delta) >= 0 ? '+' : ''}{st.delta}%
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Create Actions */}
        <Text style={s.sectionTitle}>Create New</Text>
        <View style={s.actionGrid}>
          <TouchableOpacity style={s.actionCard} onPress={() => router.push('/quotation/new')} activeOpacity={0.7}>
            <View style={[s.actionIcon, { backgroundColor: '#eef2ff' }]}>
              <Text style={{ fontSize: 16, color: '#4f46e5', fontWeight: '800' }}>Q</Text>
            </View>
            <Text style={s.actionLabel}>Quotation</Text>
            <Text style={s.actionSub}>AI or Manual</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.actionCard} onPress={() => router.push('/invoice/new')} activeOpacity={0.7}>
            <View style={[s.actionIcon, { backgroundColor: '#dbeafe' }]}>
              <Text style={{ fontSize: 16, color: '#2563eb', fontWeight: '800' }}>I</Text>
            </View>
            <Text style={s.actionLabel}>Invoice</Text>
            <Text style={s.actionSub}>Bill clients</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.actionCard} onPress={() => router.push('/client/new')} activeOpacity={0.7}>
            <View style={[s.actionIcon, { backgroundColor: '#f3e8ff' }]}>
              <Text style={{ fontSize: 16, color: '#7c3aed', fontWeight: '800' }}>C</Text>
            </View>
            <Text style={s.actionLabel}>Client</Text>
            <Text style={s.actionSub}>Add contact</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.actionCard} onPress={() => router.push('/product/new')} activeOpacity={0.7}>
            <View style={[s.actionIcon, { backgroundColor: '#fef3c7' }]}>
              <Text style={{ fontSize: 16, color: '#d97706', fontWeight: '800' }}>P</Text>
            </View>
            <Text style={s.actionLabel}>Product</Text>
            <Text style={s.actionSub}>Add item</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Navigation */}
        <Text style={s.sectionTitle}>Quick Access</Text>
        <View style={s.quickRow}>
          <QuickBtn label="Settings" color="#64748b" onPress={() => router.push('/settings')} />
          <QuickBtn label="AI Quote" color="#4f46e5" onPress={() => router.push('/quotation/new')} />
          <QuickBtn label="Receipts" color="#16a34a" onPress={() => router.push('/(tabs)/receipts' as any)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickBtn({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={[s.quickBtn, { borderColor: `${color}40` }]} onPress={onPress} activeOpacity={0.7}>
      <Text style={[s.quickBtnText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  h1: { fontSize: 28, fontWeight: '700', color: '#0f172a', marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '47%' as any, flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  cardDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 10 },
  cardLabel: { fontSize: 12, fontWeight: '600', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardValue: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 6 },
  delta: { fontSize: 11, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 28, marginBottom: 14 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionCard: { width: '47%' as any, flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  actionIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionLabel: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  actionSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  quickBtnText: { fontSize: 13, fontWeight: '600' },
});
