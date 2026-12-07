import { useEffect, useLayoutEffect, useState } from 'react';
import { api } from '../../api';

//export function useListDetails(id) {
export function useListDetails(id, path) {
  const [result, setResult] = useState(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
//api(`/lists/${encodeURIComponent(id)}`, { signal: controller.signal })
    api(path || `/lists/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ list }) => {
        if (!controller.signal.aborted) {
          setResult({ id, list });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ id, error: error.message });
        }
      });
    return () => controller.abort();
  }, [id]);

  if (result?.id === id) return result;
  return null;
}
