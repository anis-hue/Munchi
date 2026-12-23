// API helpers and formatters for Module 3 (GPS & Deals Discovery).
// Uses EXPO_PUBLIC_API_URL from frontend/.env.local when configured.
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

const DEFAULT_API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';

export function getApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured && !configured.includes('YOUR_PC_IP')) {
    return configured.replace(/\/+$/, '');
  }
  return DEFAULT_API_URL;
}

function buildQuery(params) {
  const entries = Object.entries(params || {}).filter(
    ([, value]) => value !== null && value !== undefined && value !== ''
  );
  if (entries.length === 0) return '';
  return (
    '?' +
    entries
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
      .join('&')
  );
}

async function requestJson(path, params) {
  const url = `${getApiBaseUrl()}${path}${buildQuery(params)}`;
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  let response;
  try {
    response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error(
      `Cannot reach Munchi backend at ${getApiBaseUrl()}. Make sure FastAPI is running and EXPO_PUBLIC_API_URL is set.`
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.detail || `Request failed with status ${response.status}`);
  }
  return data;
}

export function discoverDeals(params) {
  return requestJson('/discovery/deals', params);
}

export function discoverVendors(params) {
  return requestJson('/discovery/vendors', params);
}

export function getVendorDeals(vendorId, params) {
  return requestJson(`/discovery/vendors/${encodeURIComponent(vendorId)}/deals`, params);
}

export function getDiscoveryCategories() {
  return requestJson('/discovery/categories');
}

export function formatDistance(distanceKm) {
  if (distanceKm === null || distanceKm === undefined) return null;
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(2)} km`;
}

export function formatPrice(amount) {
  if (amount === null || amount === undefined) return 'RM 0.00';
  return `RM ${Number(amount).toFixed(2)}`;
}
