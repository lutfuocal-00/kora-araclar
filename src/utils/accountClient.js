const TOKEN_KEY = 'kora-account-token';

export function getAccountToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAccountToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function accountGetMe() {
  const token = getAccountToken();
  if (!token) return { ok: false, unauthenticated: true };
  const res = await fetch('/api/site-state?scope=account&action=me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    setAccountToken('');
    return { ok: false, unauthenticated: true };
  }
  return { ok: res.ok && Boolean(data?.ok), ...data };
}

export async function accountPost(action, payload = {}) {
  const token = getAccountToken();
  const res = await fetch('/api/site-state', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ scope: 'account', action, ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && action !== 'login' && action !== 'register') {
    setAccountToken('');
  }
  if ((action === 'login' || action === 'register') && data?.ok && data?.token) {
    setAccountToken(data.token);
  }
  if (action === 'logout') {
    setAccountToken('');
  }
  return { ok: res.ok && Boolean(data?.ok), status: res.status, ...data };
}

export function compressAvatarFile(file, size = 128) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
