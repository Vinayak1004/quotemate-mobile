import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { logout } from '../../lib/auth';

export default function MoreScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.h1}>More</Text>
        <TouchableOpacity style={s.item} onPress={() => router.push('/settings')}>
          <Text style={s.itemText}>Settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.item} onPress={async () => { await logout(); router.replace('/(auth)/login'); }}>
          <Text style={[s.itemText, { color: '#dc2626' }]}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16 },
  h1: { fontSize: 28, fontWeight: '700', color: '#0f172a', marginBottom: 16 },
  item: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  itemText: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
});
