// 3.1 User Location & Detection helper.
// Automatically detects device GPS via expo-location (native) or browser Geolocation (web).
import { Platform } from 'react-native';

export const DEFAULT_CAMPUS_LOCATION = {
  lat: 5.3558,
  lng: 100.3019,
  label: 'USM Main Campus',
  source: 'campus_fallback',
};

function getWebPosition() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser location is unavailable on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          label: 'Current GPS location',
          source: 'gps',
        });
      },
      (error) => {
        reject(new Error(error?.message || 'Permission to access browser location was denied.'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
}

async function getNativeExpoPosition() {
  let Location;
  try {
    Location = require('expo-location');
  } catch {
    throw new Error('expo-location is not installed yet. Run: npx expo install expo-location');
  }

  let permission = await Location.getForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (permission.status !== 'granted') {
    throw new Error('Location permission was denied. Allow GPS access or use campus fallback.');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    lat: Number(position.coords.latitude.toFixed(6)),
    lng: Number(position.coords.longitude.toFixed(6)),
    label: 'Current GPS location',
    source: 'gps',
  };
}

export async function detectUserLocation() {
  try {
    const coords =
      Platform.OS === 'web' ? await getWebPosition() : await getNativeExpoPosition();
    return { coords, error: null };
  } catch (error) {
    return {
      coords: null,
      error: error?.message || 'Unable to detect your GPS location.',
    };
  }
}
