import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

/** Loads data from a GET endpoint and tracks loading and error states. */
export function useApi(path) {
  const [version, setVersion] = useState(0);
  const requestKey = `${path}\n${version}`;
  const [state, setState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();

    api(path, { signal: controller.signal })
      .then((data) => setState({ key: requestKey, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ key: requestKey, data: null, error });
      });

    // Cancels the old request if the path changes, so stale data never wins.
    return () => controller.abort();
  }, [path, requestKey]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const setData = useCallback(
    (data) => setState({ key: requestKey, data, error: null }),
    [requestKey],
  );

  const loading = state.key !== requestKey;
  return {
    data: state.error ? null : state.data,
    error: loading ? null : state.error,
    loading,
    reload,
    setData,
  };
}
