import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mic2, UserRound } from 'lucide-react';
import { continueAsGuest, signIn, signUp, type AuthSession } from '../services/auth';
import { firebaseEnabled } from '../services/firebase';

interface AuthGateProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.includes('@')) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Use at least 6 characters for your password.');
    setBusy(true);
    try {
      const session = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
      onAuthenticated(session);
    } catch (authError) {
      setError(authMessage(authError));
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setBusy(true);
    setError('');
    try {
      onAuthenticated(await continueAsGuest());
    } catch {
      setError('Guest mode is unavailable right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-shell">
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <section className="auth-card">
        <div className="brand-lockup"><span className="brand-mark"><Mic2 size={20} /></span><span>VoiceCart</span></div>
        <div className="auth-intro">
          <span className="eyebrow">YOUR VOICE, YOUR LIST</span>
          <h1>Shopping that listens.</h1>
          <p>Add groceries, find better options, and stay ahead of what you need.</p>
        </div>

        <div className="auth-tabs" role="tablist">
          <button className={mode === 'signin' ? 'selected' : ''} onClick={() => { setMode('signin'); setError(''); }} role="tab">Sign in</button>
          <button className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode('signup'); setError(''); }} role="tab">Sign up</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <label>Email address<input type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
          <label>Password
            <span className="password-field"><input type={showPassword ? 'text' : 'password'} placeholder="At least 6 characters" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Connecting…' : mode === 'signin' ? 'Continue to VoiceCart' : 'Create my account'}<ArrowRight size={17} /></button>
        </form>

        <div className="auth-divider"><span>or</span></div>
        <button className="guest-button" onClick={guest} disabled={busy}><UserRound size={17} /> Continue as guest</button>
        <p className="guest-note">Try every feature without signing in. You’ll get a private guest profile.</p>
        {!firebaseEnabled && <p className="demo-note"><LockKeyhole size={14} /> Demo mode is active. Add Firebase keys to sync across devices.</p>}
      </section>
    </main>
  );
}

function authMessage(authError: unknown) {
  const code = authError instanceof Error ? authError.message : '';
  if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password') || code.includes('auth/user-not-found')) return 'That email or password is not correct.';
  if (code.includes('auth/email-already-in-use')) return 'That email already has an account. Sign in instead.';
  if (code.includes('auth/operation-not-allowed')) return 'Email/password sign-in is disabled in Firebase Authentication.';
  if (code.includes('auth/network-request-failed')) return 'Firebase could not connect. Check your connection and try again.';
  return 'We could not complete that request. Check Firebase Authentication settings and try again.';
}
