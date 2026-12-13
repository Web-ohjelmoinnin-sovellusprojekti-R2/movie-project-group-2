import { useEffect, useLayoutEffect, useState } from 'react';
import { api } from '../../api';

export function useListDetails(id, path) {
  const [result, setResult] = useState(null);
  const requestPath = path || `/lists/${encodeURIComponent(id)}`;

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    api(requestPath, { signal: controller.signal })
      .then(({ list }) => {
        if (!controller.signal.aborted) {
          setResult({ requestPath, list });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ requestPath, error: error.message });
        }
      });
    return () => controller.abort();
  }, [requestPath]);

  if (result?.requestPath === requestPath) return result;
  return null;
}
