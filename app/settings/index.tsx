import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { api } from '../../lib/api';
import { logout } from '../../lib/auth';

interface Me { id: string; email: string; fullName: string; orgs: Array<{ id: string; name: string; role: string }> }
interface BusinessProfile {
  legalName?: string; tradeName?: string; taxId?: string; email?: string; phone?: string;
  websiteUrl?: string; addressLine1?: string; addressLine2?: string; city?: string; state?: string;
  postalCode?: string; country?: string;
}

export default function SettingsScreen() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [bp, setBp] = useState<BusinessProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState(false);
  const [fullName, setFullName] = useState('');
  const [saving, setSaving] = useState(false);

  // Business form
  const [bForm, setBForm] = useState<BusinessProfile>({});

  useEffect(() => {
    api.get('/users/me').then((r) => { setMe(r.data); setFullName(r.data.fullName); }).catch(() => {});
    api.get('/business-profile').then((r) => { setBp(r.data); setBForm(r.data); }).catch(() => {});
  }, []);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await api.patch('/users/me', { fullName });
      setMe((prev) => prev ? { ...prev, fullName } : prev);
      setEditingProfile(false);
      Alert.alert('Saved', 'Profile updated.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message ?? 'Failed to update profile.');
    } finally { setSaving(false); }
  };

  const saveBusiness = async () => {
    setSaving(true);
    try {
      await api.put('/business-profile', bForm);
      setBp(bForm);
      setEditingBusiness(false);
      Alert.alert('Saved', 'Business information updated.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message ?? 'Failed to update business info.');
    } finally { setSaving(false); }
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="dark" />
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={s.backBtn}>{'←'} Back</Text>
        </TouchableOpacity>
        <Text style={s.topTitle}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={s.content}>

        {/* Profile Section */}
        <Text style={s.sectionHeader}>PROFILE</Text>
        <View style={s.card}>
          {me ? (
            <>
              <View style={s.profileRow}>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>{me.fullName.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {editingProfile ? (
                    <TextInput style={s.input} value={fullName} onChangeText={setFullName} placeholder="Full name" placeholderTextColor="#94a3b8" />
                  ) : (
                    <Text style={s.name}>{me.fullName}</Text>
                  )}
                  <Text style={s.muted}>{me.email}</Text>
                  {me.orgs?.[0] && <Text style={s.org}>{me.orgs[0].name} ({me.orgs[0].role})</Text>}
                </View>
              </View>
              {editingProfile ? (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <TouchableOpacity style={s.saveBtn} onPress={saveProfile} disabled={saving}>
                    <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.cancelBtn} onPress={() => { setEditingProfile(false); setFullName(me.fullName); }}>
                    <Text style={s.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={s.editBtn} onPress={() => setEditingProfile(true)}>
                  <Text style={s.editBtnText}>Edit Profile</Text>
                </TouchableOpacity>
              )}
            </>
          ) : <ActivityIndicator color="#4f46e5" />}
        </View>

        {/* Business Information */}
        <Text style={s.sectionHeader}>BUSINESS INFORMATION</Text>
        <View style={s.card}>
          {editingBusiness ? (
            <>
              <Field label="Legal Name *" value={bForm.legalName ?? ''} onChange={(v) => setBForm({ ...bForm, legalName: v })} />
              <Field label="Trade Name" value={bForm.tradeName ?? ''} onChange={(v) => setBForm({ ...bForm, tradeName: v })} />
              <Field label="Tax ID / GST" value={bForm.taxId ?? ''} onChange={(v) => setBForm({ ...bForm, taxId: v })} />
              <Field label="Email" value={bForm.email ?? ''} onChange={(v) => setBForm({ ...bForm, email: v })} keyboard="email-address" />
              <Field label="Phone" value={bForm.phone ?? ''} onChange={(v) => setBForm({ ...bForm, phone: v })} keyboard="phone-pad" />
              <Field label="Website" value={bForm.websiteUrl ?? ''} onChange={(v) => setBForm({ ...bForm, websiteUrl: v })} />
              <Field label="Address Line 1" value={bForm.addressLine1 ?? ''} onChange={(v) => setBForm({ ...bForm, addressLine1: v })} />
              <Field label="Address Line 2" value={bForm.addressLine2 ?? ''} onChange={(v) => setBForm({ ...bForm, addressLine2: v })} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label="City" value={bForm.city ?? ''} onChange={(v) => setBForm({ ...bForm, city: v })} /></View>
                <View style={{ flex: 1 }}><Field label="State" value={bForm.state ?? ''} onChange={(v) => setBForm({ ...bForm, state: v })} /></View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Field label="Postal Code" value={bForm.postalCode ?? ''} onChange={(v) => setBForm({ ...bForm, postalCode: v })} /></View>
                <View style={{ flex: 1 }}><Field label="Country" value={bForm.country ?? ''} onChange={(v) => setBForm({ ...bForm, country: v })} /></View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity style={s.saveBtn} onPress={saveBusiness} disabled={saving}>
                  <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setEditingBusiness(false); setBForm(bp ?? {}); }}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              {bp ? (
                <View style={{ gap: 6 }}>
                  {bp.legalName && <InfoRow label="Legal Name" value={bp.legalName} />}
                  {bp.tradeName && <InfoRow label="Trade Name" value={bp.tradeName} />}
                  {bp.taxId && <InfoRow label="Tax ID" value={bp.taxId} />}
                  {bp.email && <InfoRow label="Email" value={bp.email} />}
                  {bp.phone && <InfoRow label="Phone" value={bp.phone} />}
                  {bp.addressLine1 && <InfoRow label="Address" value={[bp.addressLine1, bp.addressLine2, bp.city, bp.state, bp.postalCode, bp.country].filter(Boolean).join(', ')} />}
                  {!bp.legalName && <Text style={s.muted}>No business info set yet</Text>}
                </View>
              ) : <ActivityIndicator color="#4f46e5" />}
              <TouchableOpacity style={s.editBtn} onPress={() => setEditingBusiness(true)}>
                <Text style={s.editBtnText}>Edit Business Info</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Quick Links */}
        <Text style={s.sectionHeader}>DOCUMENT SETTINGS</Text>
        <View style={s.card}>
          <Text style={s.settingNote}>Quotation and Invoice templates are configured on the web dashboard. The app uses the default templates (Classic and Modern) for PDF generation.</Text>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>Available Templates</Text>
            <Text style={s.settingVal}>Classic, Modern</Text>
          </View>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>Default Currency</Text>
            <Text style={s.settingVal}>INR</Text>
          </View>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>Quotation Validity</Text>
            <Text style={s.settingVal}>30 days</Text>
          </View>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>Invoice Due Period</Text>
            <Text style={s.settingVal}>30 days</Text>
          </View>
        </View>

        {/* Subscription */}
        <Text style={s.sectionHeader}>SUBSCRIPTION</Text>
        <View style={s.card}>
          <View style={s.settingRow}>
            <Text style={s.settingLabel}>Current Plan</Text>
            <View style={s.planBadge}><Text style={s.planBadgeText}>Free</Text></View>
          </View>
          <Text style={s.settingNote}>Manage your subscription from the web dashboard for unlimited quotations, invoices, and AI credits.</Text>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          onPress={async () => {
            Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign Out', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
            ]);
          }}
          style={s.logoutBtn}
          activeOpacity={0.7}
        >
          <Text style={s.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={s.version}>QuoteMate v0.1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, keyboard }: { label: string; value: string; onChange: (v: string) => void; keyboard?: any }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 4 }}>{label}</Text>
      <TextInput
        style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc' }}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
        placeholderTextColor="#94a3b8"
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', paddingVertical: 4 }}>
      <Text style={{ width: 100, fontSize: 13, color: '#64748b' }}>{label}</Text>
      <Text style={{ flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { fontSize: 16, color: '#4f46e5', fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  sectionHeader: { fontSize: 11, fontWeight: '700', color: '#94a3b8', letterSpacing: 0.5, marginBottom: 8, marginTop: 16 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 4, borderWidth: 1, borderColor: '#e2e8f0' },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#4f46e5', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 20 },
  name: { fontSize: 17, fontWeight: '600', color: '#0f172a' },
  muted: { color: '#64748b', fontSize: 13, marginTop: 2 },
  org: { color: '#4f46e5', fontSize: 12, fontWeight: '500', marginTop: 2 },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0f172a', backgroundColor: '#f8fafc' },
  editBtn: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  editBtnText: { color: '#4f46e5', fontWeight: '600', fontSize: 14 },
  saveBtn: { flex: 1, backgroundColor: '#4f46e5', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  cancelBtnText: { color: '#64748b', fontWeight: '600', fontSize: 14 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  settingLabel: { fontSize: 14, color: '#0f172a' },
  settingVal: { fontSize: 14, color: '#64748b', fontWeight: '500' },
  settingNote: { fontSize: 13, color: '#64748b', lineHeight: 18, marginBottom: 8 },
  planBadge: { backgroundColor: '#eef2ff', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  planBadgeText: { fontSize: 12, fontWeight: '700', color: '#4f46e5' },
  logoutBtn: { backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#fecaca', marginTop: 20 },
  logoutText: { color: '#dc2626', fontWeight: '600', fontSize: 15 },
  version: { textAlign: 'center', color: '#94a3b8', fontSize: 12, marginTop: 24 },
});
