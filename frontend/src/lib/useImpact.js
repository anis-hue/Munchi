// Loads My Munchi Impact, reward points, level and achievements from
// GET /users/me/impact. All numbers come from the user's real completed
// orders in Supabase; nothing is calculated or invented in the app.
//
//   const { data, loading, error, reload } = useImpact(enabled);
import { useApiData } from './useApiData';

export function useImpact(enabled = true) {
  return useApiData('/users/me/impact', enabled);
}

// "RM 12.50"
export function formatRM(value) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}
