const KEY = 'ntx_token';
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export class ApiError extends Error {
  constructor(message, status, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

async function request(method, url, body, isForm) {
  const headers = {};
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${url}`, { method, headers, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  if (res.status === 401 && !url.startsWith('/auth/login')) { setToken(null); window.dispatchEvent(new Event('ntx-logout')); }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.blob();
  if (!res.ok) throw new ApiError(data.message || (res.status >= 500 ? 'Cannot reach the server. Make sure the backend is running.' : 'Request failed'), res.status, data.fields);
  return data;
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b),
  put: (u, b) => request('PUT', u, b),
  patch: (u, b) => request('PATCH', u, b),
  del: (u) => request('DELETE', u),
  upload: (method, u, form) => request(method, u, form, true),
};

/** Download a protected file through fetch so the auth header is sent. */
export async function download(url, filename) {
  const blob = await request('GET', url);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function openBlob(url) {
  const blob = await request('GET', url);
  window.open(URL.createObjectURL(blob), '_blank');
}
