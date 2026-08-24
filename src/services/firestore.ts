import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, firebaseEnabled } from './firebase';
import { readLocalWorkspace, writeLocalWorkspace } from './storage';
import type { ShoppingHistory, ShoppingItem, UserProfile } from '../types';

export interface Workspace {
  profile: UserProfile;
  items: ShoppingItem[];
  history: ShoppingHistory[];
  updatedAt?: number;
}

export async function loadWorkspace(uid: string, fallback: UserProfile): Promise<Workspace> {
  if (!firebaseEnabled || !db || uid.startsWith('local-')) {
    return readLocalWorkspace(uid) ?? { profile: fallback, items: [], history: [] };
  }

  const localMirror = readLocalWorkspace(uid);
  try {
    const snapshot = await getDoc(doc(db, 'users', uid));
    if (!snapshot.exists()) return localMirror ?? { profile: fallback, items: [], history: [] };
    const data = snapshot.data() as Partial<Workspace>;
    const remoteUpdatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0;
    if (localMirror?.updatedAt && localMirror.updatedAt > remoteUpdatedAt) return localMirror;
    return {
      profile: { ...fallback, ...(data.profile ?? {}) },
      items: Array.isArray(data.items) ? data.items : [],
      history: Array.isArray(data.history) ? data.history : [],
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : undefined,
    };
  } catch (error) {
    // Keep the signed-in UI usable during a rules/network hiccup. The next
    // successful save still syncs this exact UID-owned mirror to Firestore.
    if (localMirror) return localMirror;
    throw error;
  }
}

export async function saveWorkspace(workspace: Workspace): Promise<void> {
  // Always keep a same-device mirror, including while Firebase is offline.
  const nextWorkspace = { ...workspace, updatedAt: Date.now() };
  writeLocalWorkspace(nextWorkspace);
  if (!firebaseEnabled || !db || workspace.profile.uid.startsWith('local-')) {
    return;
  }

  await setDoc(
    doc(db, 'users', workspace.profile.uid),
    { profile: workspace.profile, items: workspace.items, history: workspace.history, updatedAt: nextWorkspace.updatedAt, syncedAt: serverTimestamp() },
    { merge: true },
  );
}
