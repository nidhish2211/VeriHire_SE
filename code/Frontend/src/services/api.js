const origin = import.meta.env.VITE_API_URL || '';

export function currentUser() {
  try {
    return JSON.parse(sessionStorage.getItem('authUser')) || {};
  } catch {
    return {};
  }
}

export function hasCurrentSession() {
  try {
    const token = sessionStorage.getItem('authToken');
    if (!token) return false;
    const payload = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    return JSON.parse(atob(payload)).exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function clearSession() {
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('authUser');
  sessionStorage.removeItem('verihireDraft');
}

export async function api(path, options = {}) {
  const token = sessionStorage.getItem('authToken');
  const response = await fetch(`${origin}/api${path}`, {
    ...options,
    headers: {
      ...(options.body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  if (response.status === 401 && !path.startsWith('/auth/')) {
    clearSession();
    window.location.assign('/login');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'The server could not complete the request.');
  return data;
}
