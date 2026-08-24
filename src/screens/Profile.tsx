import { Check, ChevronRight, Globe2, LogOut, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { upgradeGuest, type AuthSession } from '../services/auth';
import type { LocaleCode, UserProfile } from '../types';

interface ProfileProps {
  profile: UserProfile;
  session: AuthSession;
  onProfileChange: (profile: UserProfile) => void;
  onSignOut: () => void;
  onUpgrade: (session: AuthSession) => void;
}

const locales: { code: LocaleCode; name: string; native: string; example: string }[] = [
  { code: 'en-US', name: 'English', native: 'English', example: '“Add milk”' },
  { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी', example: '“दूध जोड़ो”' },
  { code: 'es-ES', name: 'Spanish', native: 'Español', example: '“Añade leche”' },
  { code: 'fr-FR', name: 'French', native: 'Français', example: '“Ajoute du lait”' },
  { code: 'de-DE', name: 'German', native: 'Deutsch', example: '“Milch hinzufügen”' },
  { code: 'ja-JP', name: 'Japanese', native: '日本語', example: '“牛乳を追加”' },
];

export function Profile({ profile, session, onProfileChange, onSignOut, onUpgrade }: ProfileProps) {
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notifications, setNotifications] = useState(true);

  const submitUpgrade = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!email.includes('@') || password.length < 6) return setError('Use a valid email and a 6+ character password.');
    setBusy(true);
    try { onUpgrade(await upgradeGuest(email, password)); setUpgradeOpen(false); } catch { setError('That account could not be created. Try another email.'); } finally { setBusy(false); }
  };

  return <div className="screen-page profile-page"><header className="screen-header"><div><span className="eyebrow">YOUR SPACE</span><h1>Profile</h1></div><button className="icon-button" onClick={onSignOut} aria-label="Sign out"><LogOut size={18} /></button></header><section className="profile-hero"><span className="profile-avatar"><UserRound size={25} /></span><div><h2>{profile.handle}</h2><p>{profile.isGuest ? 'Guest profile · this device' : profile.email ?? session.email}</p></div><ShieldCheck className="profile-shield" size={19} /></section>{profile.isGuest && <section className="upgrade-banner"><div><span className="eyebrow">KEEP YOUR LIST SAFE</span><h3>Save your VoiceCart across devices.</h3><p>Upgrade your guest profile to an email account without losing anything.</p></div><button onClick={() => setUpgradeOpen(true)}>Upgrade <ChevronRight size={15} /></button></section>}{upgradeOpen && <form className="upgrade-form" onSubmit={submitUpgrade}><div className="section-heading"><h3>Create your account</h3><button type="button" onClick={() => setUpgradeOpen(false)}>Close</button></div><label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save my account'} <Check size={16} /></button></form>}<section className="profile-section"><div className="section-heading"><div><span className="eyebrow">VOICE PREFERENCES</span><h3>Choose your language</h3></div><Globe2 size={19} /></div><div className="locale-grid">{locales.map((locale) => <button className={profile.locale === locale.code ? 'locale-card selected' : 'locale-card'} key={locale.code} onClick={() => onProfileChange({ ...profile, locale: locale.code })}><span className="locale-check">{profile.locale === locale.code && <Check size={12} />}</span><strong>{locale.native}</strong><small>{locale.name}</small><em>{locale.example}</em></button>)}</div></section><section className="profile-section settings-section"><div className="setting-row"><span className="setting-icon"><Mail size={16} /></span><div><strong>Smart suggestions</strong><small>Get timely ideas from your list</small></div><button className={`toggle ${notifications ? 'on' : ''}`} onClick={() => setNotifications((value) => !value)} aria-label="Toggle smart suggestions"><span /></button></div><div className="setting-row"><span className="setting-icon"><Sparkles size={16} /></span><div><strong>Command feedback</strong><small>Show interpreted voice actions</small></div><span className="setting-value">Always on</span></div></section><button className="signout-button" onClick={onSignOut}><LogOut size={16} /> Sign out</button></div>;
}
