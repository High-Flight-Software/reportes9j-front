function apiBase(value?: string) {
  if (!value?.trim()) throw new Error('Configuración incompleta');
  const url = new URL(value.trim());
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) {
    throw new Error('Configuración inválida');
  }
  return url.toString().replace(/\/+$/, '');
}

const options: RequestInit = { cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' };

export type ReportSession = Awaited<ReturnType<typeof signIn>>;

export async function signIn(email: string, password: string, onDenied: () => void) {
  const auth = apiBase(process.env.REACT_APP_AUTH_API_URL);
  const reports = apiBase(process.env.REACT_APP_API_URL) + '/conversations';
  const appId = process.env.REACT_APP_APP_UUID_BACKOFFICE?.trim();
  if (!appId) throw new Error('Configuración incompleta');

  const response = await fetch(auth + '/auth/login', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password, appId, rememberMe: false }),
  });
  if (response.status !== 200) throw new Error('Inicio de sesión rechazado');
  const login = await response.json();
  const token = login?.data?.data?.Token;
  if (login?.statusCode !== 200 || typeof token !== 'string' || !token || /[\s,]/.test(token)) {
    throw new Error('Sesión inválida');
  }

  return authorizedSession(reports, token, onDenied);
}

async function authorizedSession(reports: string, token: string, onDenied: () => void) {
  // Only this closure holds the token. Closing the session cancels pending
  // downloads and prevents even a retained callback from making new requests.
  const controller = new AbortController();
  const close = () => {
    token = '';
    controller.abort();
  };
  async function read(path: string) {
    if (!token) throw new Error('Sesión cerrada');
    const result = await fetch(reports + path, {
      ...options,
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!token) throw new Error('Sesión cerrada');
    if (result.status === 401 || result.status === 403) {
      close();
      onDenied();
    }
    if (result.status !== 200) throw new Error('No se pudo acceder al reporte');
    return result;
  }

  try {
    const access = await (await read('/access')).json();
    if (access?.authorized !== true) throw new Error('Acceso no autorizado');
  } catch (error) {
    close();
    throw error;
  }

  return {
    close,
    async conversations(page: number, limit: number, fecha: string) {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (fecha) params.set('fecha', fecha);
      const result = await (await read('?' + params)).json();
      if (!token || !Array.isArray(result?.conversations) || !Number.isSafeInteger(result.total)) {
        throw new Error('Respuesta de reportes inválida');
      }
      return result;
    },
    async download(date: string, end?: string) {
      const range = Boolean(end);
      const params = new URLSearchParams(end ? { desde: date, hasta: end } : { fecha: date });
      const file = await (await read('/report?' + params)).blob();
      if (!token) throw new Error('Sesión cerrada');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = range ? `reportes_s9j_${date}_al_${end}.zip` : `reporte_s9j_${date}.xlsx`;
      try {
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        URL.revokeObjectURL(link.href);
      }
    },
  };
}
