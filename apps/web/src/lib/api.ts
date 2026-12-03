const API_BASE = '/api/v1';

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem('lk_owner_access'),
    refreshToken: localStorage.getItem('lk_owner_refresh'),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem('lk_owner_access', accessToken);
  localStorage.setItem('lk_owner_refresh', refreshToken);
}

export function clearStoredTokens() {
  localStorage.removeItem('lk_owner_access');
  localStorage.removeItem('lk_owner_refresh');
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const json = (await res.json()) as { success: boolean; data: T; error?: { code: string; message: string } };
  if (!res.ok || !json.success) {
    throw new Error(json.error?.message ?? 'Permintaan gagal diproses.');
  }
  return json.data;
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
