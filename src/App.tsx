import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import ConversationList from './components/ConversationList';
import { ReportSession, signIn } from './services/conversationService';
import './App.css';

const App: React.FC = () => {
  const [session, setSession] = useState<ReportSession | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const active = useRef<ReportSession | null>(null);
  const generation = useRef(0);

  const invalidate = useCallback(() => {
    generation.current++;
    active.current?.close();
    active.current = null;
  }, []);

  const logout = useCallback((reason = '') => {
    invalidate();
    setSession(null);
    setPending(false);
    setMessage(reason);
    toast.dismiss();
  }, [invalidate]);

  useEffect(() => {
    const hide = () => logout();
    window.addEventListener('pagehide', hide);
    return () => {
      invalidate();
      window.removeEventListener('pagehide', hide);
    };
  }, [invalidate, logout]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const attempt = ++generation.current;
    setPending(true);
    setMessage('');
    const fields = new FormData(event.currentTarget);
    event.currentTarget.reset();
    try {
      const verified = await signIn(String(fields.get('email')), String(fields.get('password')), () => {
        if (generation.current === attempt) logout('Tu sesión venció o ya no tenés acceso a estos reportes.');
      });
      if (generation.current !== attempt) return verified.close();
      active.current = verified;
      setSession(verified);
    } catch {
      if (generation.current === attempt) setMessage('No pudimos verificar el acceso. Revisá tu cuenta de BackOffice e intentá de nuevo.');
    } finally {
      if (generation.current === attempt) setPending(false);
    }
  }

  return (
    <main>
      {session ? (
        <ConversationList session={session} onLogout={() => logout()} />
      ) : (
        <div className="signin">
          <form onSubmit={login}>
            <p className="product">HiChat</p>
            <h1>Reportes S9J</h1>
            <p>Ingresá con tu cuenta de BackOffice.</p>
            <label>Correo electrónico
              <input name="email" type="email" required autoComplete="username" disabled={pending} />
            </label>
            <label>Contraseña
              <input name="password" type="password" required autoComplete="current-password" disabled={pending} />
            </label>
            {message && <p role="alert">{message}</p>}
            <button type="submit" disabled={pending}>{pending ? 'Verificando…' : 'Ingresar'}</button>
          </form>
        </div>
      )}
      <ToastContainer />
    </main>
  );
};

export default App;
