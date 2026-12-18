const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export async function getHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/health`, { signal });
  const result = await response.json();

  if (!response.ok && response.status !== 503) {
    throw new Error(result.message || 'Health check failed');
  }

  return result;
}
