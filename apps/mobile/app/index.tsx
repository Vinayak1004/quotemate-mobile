import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { isAuthenticated } from '../lib/auth';

export default function Index() {
  const [state, setState] = useState<'loading' | 'in' | 'out'>('loading');
  useEffect(() => {
    isAuthenticated().then((ok) => setState(ok ? 'in' : 'out'));
  }, []);

  if (state === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={state === 'in' ? '/(tabs)/dashboard' : '/(auth)/login'} />;
}
