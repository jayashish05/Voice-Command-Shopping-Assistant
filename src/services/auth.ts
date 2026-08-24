import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, authPersistenceReady, firebaseEnabled } from './firebase';
import { makeGuestHandle, makeLocalProfile, readLocalWorkspace, writeLocalWorkspace } from './storage';
import type { LocaleCode, UserProfile } from '../types';

export interface AuthSession {
  uid: string;
  email?: string;
  isGuest: boolean;
  displayName?: string;
}

function sessionFromUser(user: User): AuthSession {
  return { uid: user.uid, email: user.email ?? undefined, isGuest: user.isAnonymous, displayName: user.displayName ?? undefined };
}

function localGuestSession(): AuthSession {
  const uid = localStorage.getItem('voicecart.local.uid') ?? `local-${crypto.randomUUID()}`;
  localStorage.setItem('voicecart.local.uid', uid);
  localStorage.setItem('voicecart.local.mode', 'true');
  localStorage.removeItem('voicecart.local.email');
  return { uid, isGuest: true };
}

function localSession(): AuthSession | null {
  if (localStorage.getItem('voicecart.local.mode') !== 'true') return null;
  const uid = localStorage.getItem('voicecart.local.uid');
  if (!uid) return null;
  return { uid, isGuest: !localStorage.getItem('voicecart.local.email'), email: localStorage.getItem('voicecart.local.email') ?? undefined };
}

function clearLocalMode() {
  localStorage.removeItem('voicecart.local.mode');
}

export function watchAuth(callback: (session: AuthSession | null) => void) {
  if (!firebaseEnabled || !auth) {
    const uid = localStorage.getItem('voicecart.local.uid');
    callback(uid ? { uid, isGuest: !localStorage.getItem('voicecart.local.email'), email: localStorage.getItem('voicecart.local.email') ?? undefined } : null);
    return () => undefined;
  }
  const activeAuth = auth;
  let unsubscribe: (() => void) | undefined;
  let cancelled = false;
  void authPersistenceReady.then(() => {
    if (cancelled) return;
    unsubscribe = onAuthStateChanged(activeAuth, (user) => callback(user ? sessionFromUser(user) : localSession()));
  });
  return () => { cancelled = true; unsubscribe?.(); };
}

export async function continueAsGuest(): Promise<AuthSession> {
  if (firebaseEnabled && auth) {
    try {
      const result = await signInAnonymously(auth);
      clearLocalMode();
      return sessionFromUser(result.user);
    } catch {
      // Keep the demo usable when Anonymous Auth has not been enabled yet.
      return localGuestSession();
    }
  }

  return localGuestSession();
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  if (firebaseEnabled && auth) {
    const result = await signInWithEmailAndPassword(auth, email, password);
    clearLocalMode();
    return sessionFromUser(result.user);
  }
  const uid = localStorage.getItem('voicecart.local.uid') ?? `local-${crypto.randomUUID()}`;
  localStorage.setItem('voicecart.local.uid', uid);
  localStorage.setItem('voicecart.local.email', email);
  localStorage.setItem('voicecart.local.mode', 'true');
  return { uid, email, isGuest: false };
}

export async function signUp(email: string, password: string): Promise<AuthSession> {
  if (firebaseEnabled && auth) {
    const current = auth.currentUser;
    if (current?.isAnonymous) {
      const credential = EmailAuthProvider.credential(email, password);
      const result = await linkWithCredential(current, credential);
      await updateProfile(result.user, { displayName: result.user.displayName ?? makeGuestHandle() });
      clearLocalMode();
      return sessionFromUser(result.user);
    }
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: makeGuestHandle() });
    clearLocalMode();
    return sessionFromUser(result.user);
  }
  const uid = localStorage.getItem('voicecart.local.uid') ?? `local-${crypto.randomUUID()}`;
  localStorage.setItem('voicecart.local.uid', uid);
  localStorage.setItem('voicecart.local.email', email);
  localStorage.setItem('voicecart.local.mode', 'true');
  return { uid, email, isGuest: false };
}

export async function upgradeGuest(email: string, password: string) {
  return signUp(email, password);
}

export async function logOut() {
  if (firebaseEnabled && auth) {
    await signOut(auth);
  }
  localStorage.removeItem('voicecart.local.uid');
  localStorage.removeItem('voicecart.local.email');
  localStorage.removeItem('voicecart.local.mode');
}

export function profileFromSession(session: AuthSession, existing?: UserProfile): UserProfile {
  return {
    ...makeLocalProfile(session.uid, {
      ...(existing ?? {}),
      email: session.email ?? existing?.email,
      handle: existing?.handle ?? session.displayName ?? makeGuestHandle(),
      isGuest: session.isGuest,
      locale: existing?.locale ?? ('en-US' as LocaleCode),
    }),
    uid: session.uid,
    email: session.email ?? existing?.email,
    isGuest: session.isGuest,
  };
}

export function migrateLocalWorkspace(session: AuthSession, profile: UserProfile) {
  const localUid = localStorage.getItem('voicecart.local.uid');
  if (!localUid || localUid === session.uid) return;
  const localWorkspace = readLocalWorkspace(localUid);
  if (localWorkspace) writeLocalWorkspace({ ...localWorkspace, profile: { ...localWorkspace.profile, ...profile } });
}
