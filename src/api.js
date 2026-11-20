export async function api(path, options = {}) {
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'
  const response = await fetch(baseUrl + '/api' + path, {
    ...options,
    credentials: 'include',
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || data.error || 'Pyyntö epäonnistui');
  return data;
}
