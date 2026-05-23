import * as SecureStore from 'expo-secure-store';
import { api } from './api';

const KEY_ACCESS = 'qm_access';
const KEY_REFRESH = 'qm_refresh';
const KEY_ORG = 'qm_org';

export async function login(email: string, password: string) {
  const { data } = await api.post('/auth/login', { email, password });
  await SecureStore.setItemAsync(KEY_ACCESS, data.accessToken);
  if (data.refreshToken) await SecureStore.setItemAsync(KEY_REFRESH, data.refreshToken);
  if (data.orgs?.[0]) await SecureStore.setItemAsync(KEY_ORG, data.orgs[0].id);
  return data;
}

export async function logout() {
  const refreshToken = await SecureStore.getItemAsync(KEY_REFRESH);
  if (refreshToken) {
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      /* ignore */
    }
  }
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_ACCESS),
    SecureStore.deleteItemAsync(KEY_REFRESH),
    SecureStore.deleteItemAsync(KEY_ORG),
  ]);
}

export async function isAuthenticated() {
  return !!(await SecureStore.getItemAsync(KEY_ACCESS));
}
