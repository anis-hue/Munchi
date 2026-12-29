// Loads one GET endpoint of our backend and keeps the result.
//
//   const { data, loading, error, reload } = useApiData('/users/me/permissions', enabled);
//
// With enabled = false nothing is requested (e.g. a section the role hides).
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';

export function useApiData(path, enabled = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      setData(await apiRequest(path));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [path, enabled]);

  useEffect(() => {
    // Loading data from the server is a valid use of an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
