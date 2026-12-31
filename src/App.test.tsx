import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { signIn } from './services/conversationService';

const simulated = jest.fn();
const originalFetch = global.fetch;
const originalEnv = process.env;
const login = { statusCode: 200, data: { data: { Token: 'fixture-token' } } };
const records = { conversations: [{ _id: '1', state: 'open', startedAt: '2026-01-01', messages: [{ sender: 'user', content: 'Mensaje privado' }] }], total: 1 };
const json = (data: unknown, status = 200) => ({ status, json: async () => data });
const authorized = () => simulated.mockResolvedValueOnce(json(login)).mockResolvedValueOnce(json({ authorized: true }));

function submit() {
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'demo@example.test' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
}

beforeEach(() => {
  process.env = {
    ...originalEnv, REACT_APP_AUTH_API_URL: 'https://auth.example.test/service/',
    REACT_APP_API_URL: 'https://reports.example.test/api/', REACT_APP_APP_UUID_BACKOFFICE: 'backoffice',
  };
  global.fetch = simulated.mockReset();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  global.fetch = originalFetch;
  process.env = originalEnv;
});

test('requires personal authentication and explicit S9J access before reading any conversations', async () => {
  authorized().mockResolvedValueOnce(json(records));
  render(<App />);
  expect(simulated).not.toHaveBeenCalled();
  submit();
  expect(await screen.findByText('Mensaje privado')).toBeInTheDocument();
  const headers = { Authorization: 'Bearer fixture-token' };
  expect(simulated).toHaveBeenNthCalledWith(1, 'https://auth.example.test/service/auth/login', expect.objectContaining({
    method: 'POST', redirect: 'error', credentials: 'omit',
    body: JSON.stringify({ email: 'demo@example.test', password: 'test-password', appId: 'backoffice', rememberMe: false }),
  }));
  expect(simulated).toHaveBeenNthCalledWith(2, 'https://reports.example.test/api/conversations/access',
    expect.objectContaining({ headers, cache: 'no-store', redirect: 'error' }));
  expect(simulated).toHaveBeenNthCalledWith(3, 'https://reports.example.test/api/conversations?page=1&limit=5',
    expect.objectContaining({ headers }));
  expect(screen.queryByText(/Procesar/)).not.toBeInTheDocument();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
  expect(screen.queryByText('Mensaje privado')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Contraseña')).toHaveValue('');
  expect(simulated.mock.calls[2][1].signal.aborted).toBe(true);
});

test.each([401, 403])('clears displayed data when permission is revoked with HTTP %i', async status => {
  authorized().mockResolvedValueOnce(json(records)).mockResolvedValueOnce(json({}, status));
  render(<App />);
  submit();
  await screen.findByText('Mensaje privado');
  fireEvent.change(screen.getByLabelText('Filtrar por fecha'), { target: { value: '2026-02-01' } });
  expect(await screen.findByRole('alert')).toHaveTextContent('ya no tenés acceso');
  expect(screen.queryByText('Mensaje privado')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled();
});

test.each([json({}, 401), json({}, 403), json({ authorized: false }), json({}, 503)])(
  'blocks report requests when the authorization check fails', async result => {
    simulated.mockResolvedValueOnce(json(login)).mockResolvedValueOnce(result);
    render(<App />);
    submit();
    await screen.findByRole('alert');
    expect(simulated).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument();
  },
);

test('rejects missing credentials and non-HTTPS configuration without falling back to any environment', async () => {
  simulated.mockResolvedValueOnce(json({ statusCode: 200, data: {} }));
  await expect(signIn('demo@example.test', 'test-password', jest.fn())).rejects.toThrow();
  process.env.REACT_APP_AUTH_API_URL = 'http://insecure.example.test';
  await expect(signIn('demo@example.test', 'test-password', jest.fn())).rejects.toThrow();
  expect(simulated).toHaveBeenCalledTimes(1);
});

test('rechecks downloads and cannot reuse a rejected session', async () => {
  const denied = jest.fn();
  authorized().mockResolvedValueOnce(json({}, 403));
  const session = await signIn('demo@example.test', 'test-password', denied);
  await expect(session.download('2026-01-01', '2026-01-31')).rejects.toThrow();
  expect(simulated).toHaveBeenLastCalledWith(
    'https://reports.example.test/api/conversations/report?desde=2026-01-01&hasta=2026-01-31',
    expect.objectContaining({ headers: { Authorization: 'Bearer fixture-token' } }),
  );
  expect(denied).toHaveBeenCalledTimes(1);
  await expect(session.conversations(1, 5, '')).rejects.toThrow();
  expect(simulated).toHaveBeenCalledTimes(3);
});

test('sends Bearer authorization for each export and revokes temporary download URLs', async () => {
  const previousCreate = URL.createObjectURL;
  const previousRevoke = URL.revokeObjectURL;
  const files: string[] = [];
  URL.createObjectURL = jest.fn(() => 'blob:fixture');
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    files.push(this.download);
  });
  try {
    const file = { status: 200, blob: async () => new Blob(['fixture']) };
    authorized().mockResolvedValueOnce(file).mockResolvedValueOnce(file);
    const session = await signIn('demo@example.test', 'test-password', jest.fn());
    await session.download('2026-01-01');
    await session.download('2026-01-01', '2026-01-31');
    expect(files).toEqual(['reporte_s9j_2026-01-01.xlsx', 'reportes_s9j_2026-01-01_al_2026-01-31.zip']);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    for (const [, options] of simulated.mock.calls.slice(2)) {
      expect(options.headers.Authorization).toBe('Bearer fixture-token');
    }
    session.close();
  } finally {
    click.mockRestore();
    URL.createObjectURL = previousCreate;
    URL.revokeObjectURL = previousRevoke;
  }
});
