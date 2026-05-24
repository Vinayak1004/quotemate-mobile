import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { api, apiBaseUrl } from '../lib/api';
import { extractApiError } from '../lib/errors';
import * as SecureStore from 'expo-secure-store';

type Kind = 'QUOTATION' | 'INVOICE' | 'RECEIPT';

interface Template {
  id: string;
  name: string;
  kind: Kind;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /**
   * The resource the PDF is for. The picker only shows templates whose `kind`
   * matches — except RECEIPT, which always uses the dedicated receipt template.
   */
  resource: { kind: Kind; pdfUrl: string };
  title?: string;
}

export function PdfPicker({ visible, onClose, resource, title }: Props) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    api
      .get<{ data: Template[] }>('/pdf-templates')
      .then((r) => {
        const all = r.data.data;
        const filtered =
          resource.kind === 'RECEIPT'
            ? all.filter((t) => t.kind === 'RECEIPT')
            : all.filter((t) => t.kind === resource.kind || t.kind === 'INVOICE' || t.kind === 'QUOTATION');
        // Receipts: only the receipt template applies. Others: classic/modern/minimal all work.
        const usable =
          resource.kind === 'RECEIPT'
            ? all.filter((t) => t.kind === 'RECEIPT')
            : all.filter((t) => t.kind !== 'RECEIPT');
        setTemplates(usable);
        setSelectedId(usable[0]?.id ?? '');
      })
      .catch((e) => {
        Alert.alert('Error', extractApiError(e, 'Failed to load templates.'));
      })
      .finally(() => setLoading(false));
  }, [visible, resource.kind]);

  const open = async () => {
    if (!selectedId) return;
    setOpening(true);
    try {
      const token = await SecureStore.getItemAsync('qm_access');
      const orgId = await SecureStore.getItemAsync('qm_org');
      const sep = resource.pdfUrl.includes('?') ? '&' : '?';
      const url = `${apiBaseUrl}${resource.pdfUrl}${sep}templateId=${selectedId}`;
      // Resolve the redirect to the signed S3 URL ourselves so we can hand a
      // plain https URL to Linking (system browser won't send our headers).
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Org-Id': orgId ?? '',
        },
        redirect: 'manual',
      });
      const signed = res.headers.get('location');
      if (!signed) {
        if (res.ok) {
          // Some platforms auto-follow redirects on fetch; in that case the body
          // is the PDF itself. Fall back to opening the API URL with token in qs
          // (only works for endpoints that accept a token in the query — none here).
          throw new Error(`Expected redirect, got ${res.status}`);
        }
        throw new Error(`PDF render failed (${res.status})`);
      }
      await Linking.openURL(signed);
      onClose();
    } catch (e) {
      Alert.alert('Error', extractApiError(e, 'Failed to open PDF.'));
    } finally {
      setOpening(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{title ?? 'Choose template'}</Text>
          {loading ? (
            <ActivityIndicator color="#4f46e5" style={{ marginVertical: 24 }} />
          ) : templates.length === 0 ? (
            <Text style={s.empty}>No templates available.</Text>
          ) : (
            <View style={s.chipRow}>
              {templates.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.chip, selectedId === t.id && s.chipActive]}
                  onPress={() => setSelectedId(t.id)}
                >
                  <Text style={[s.chipText, selectedId === t.id && s.chipTextActive]}>
                    {t.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={s.actions}>
            <TouchableOpacity style={s.btnCancel} onPress={onClose}>
              <Text style={s.btnCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btnConfirm, (!selectedId || opening) && { opacity: 0.6 }]}
              onPress={open}
              disabled={!selectedId || opening}
            >
              <Text style={s.btnConfirmText}>
                {opening ? 'Opening...' : 'Open PDF'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 16 },
  empty: { color: '#64748b', textAlign: 'center', marginVertical: 16 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  chipActive: { backgroundColor: '#4f46e520', borderColor: '#4f46e5' },
  chipText: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  chipTextActive: { color: '#4f46e5', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  btnCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  btnCancelText: { color: '#64748b', fontWeight: '600', fontSize: 15 },
  btnConfirm: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#4f46e5',
  },
  btnConfirmText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
