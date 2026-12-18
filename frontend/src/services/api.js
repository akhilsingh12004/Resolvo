const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
export async function api(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => null);
  if (token && response.status === 401 && sessionStorage.getItem('resolvo-token') === token) {
    window.dispatchEvent(new Event('resolvo:unauthorized'));
  }
  if (!response.ok) throw new Error(result?.message || 'The request could not be completed.');
  return result?.data;
}
