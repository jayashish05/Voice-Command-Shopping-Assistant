import type { ShoppingHistory, ShoppingItem, UserProfile } from '../types';

interface StoredWorkspace {
  profile: UserProfile;
  items: ShoppingItem[];
  history: ShoppingHistory[];
  updatedAt?: number;
}

const prefix = 'voicecart.workspace.';

function key(uid: string) {
  return `${prefix}${uid}`;
}

export function readLocalWorkspace(uid: string): StoredWorkspace | null {
  try {
    const raw = localStorage.getItem(key(uid));
    return raw ? (JSON.parse(raw) as StoredWorkspace) : null;
  } catch {
    return null;
  }
}

export function writeLocalWorkspace(workspace: StoredWorkspace) {
  localStorage.setItem(key(workspace.profile.uid), JSON.stringify(workspace));
}

export function makeGuestHandle() {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `user_${suffix}`;
}

export function makeLocalProfile(uid: string, overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    uid,
    handle: overrides.handle ?? makeGuestHandle(),
    email: overrides.email,
    locale: overrides.locale ?? 'en-US',
    onboardingComplete: overrides.onboardingComplete ?? false,
    isGuest: overrides.isGuest ?? true,
    createdAt: overrides.createdAt ?? Date.now(),
  };
}
