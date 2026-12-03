let accessToken = null;
let refreshPromise = null;

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

async function toError(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return new ApiError(
    data?.error || `Ошибка запроса (${response.status})`,
    response.status,
    data?.details
  );
}

export async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    })
      .then(async (response) => {
        if (!response.ok) throw await toError(response);
        const data = await response.json();
        accessToken = data.accessToken;
        return data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const send = () =>
    fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

  let response = await send();

  if (response.status === 401 && auth && retry && !path.startsWith('/auth/')) {
    try {
      await refreshSession();
      response = await send();
    } catch {
      accessToken = null;
      window.dispatchEvent(new Event('auth:expired'));
    }
  }

  if (!response.ok) throw await toError(response);
  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path, body) => request(path, { method: 'DELETE', body }),
  publicGet: (path) => request(path, { auth: false }),
  publicPost: (path, body) => request(path, { method: 'POST', body, auth: false })
};

export async function downloadFile(path, fallbackName = 'document.pdf') {
  let response = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  });

  if (response.status === 401) {
    try {
      await refreshSession();
      response = await fetch(`/api${path}`, {
        credentials: 'include',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
      });
    } catch {
      window.dispatchEvent(new Event('auth:expired'));
    }
  }

  if (!response.ok) throw await toError(response);

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function uploadImage(file) {
  const form = new FormData();
  form.append('photo', file);
  const response = await fetch('/api/operator/uploads', {
    method: 'POST',
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    body: form
  });
  if (!response.ok) throw await toError(response);
  return response.json();
}
