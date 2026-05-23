import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const baseURL = (Constants.expoConfig?.extra?.apiUrl as string) ?? 'http://localhost:4000';

export const apiBaseUrl = `${baseURL}/v1`;
export const api = axios.create({ baseURL: apiBaseUrl });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('qm_access');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const orgId = await SecureStore.getItemAsync('qm_org');
  if (orgId) config.headers['X-Org-Id'] = orgId;
  return config;
});
