import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { VoiceOverlay } from './components/VoiceOverlay';
import { buildRecommendations } from './services/recommendations';
import { aiInsightsEnabled, requestAiRecommendations } from './services/aiInsights';
import { categoryForProduct, findProductByText, productById } from './data/productData';
import { recipeById } from './data/recipeData';
import { loadWorkspace, saveWorkspace, type Workspace } from './services/firestore';
import { logOut, profileFromSession, watchAuth, type AuthSession } from './services/auth';
import { Onboarding } from './screens/Onboarding';
import { Home } from './screens/Home';
import { ShoppingList } from './screens/ShoppingList';
import { Search } from './screens/Search';
import { Suggestions } from './screens/Suggestions';
import { Profile } from './screens/Profile';
import type { Product, Recommendation, Screen, SearchFilters, ShoppingHistory, ShoppingItem, ToastMessage, UserProfile, VoiceIntentBatch } from './types';

function App() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [history, setHistory] = useState<ShoppingHistory[]>([]);
  const [screen, setScreen] = useState<Screen>('home');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [searchFilters, setSearchFilters] = useState<SearchFilters>({ query: '', onlyAvailable: true });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<{ items: ShoppingItem[]; history: ShoppingHistory[] } | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<Recommendation[]>([]);
  const authEpoch = useRef(0);
  const lastAiAnalysis = useRef<{ signature: string; requestedAt: number } | null>(null);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    setToast({ id: `${Date.now()}`, message, tone });
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  const loadForSession = useCallback(async (nextSession: AuthSession) => {
    const requestEpoch = authEpoch.current;
    const fallback = profileFromSession(nextSession);
    try {
      const loaded = await loadWorkspace(nextSession.uid, fallback);
      if (requestEpoch !== authEpoch.current) return;
      const profileForSession = profileFromSession(nextSession, loaded.profile);
      setSession(nextSession);
      setProfile(profileForSession);
      setItems(loaded.items);
      setHistory(loaded.history);
      setScreen('home');
    } catch {
      if (requestEpoch !== authEpoch.current) return;
      setSession(nextSession);
      setProfile(fallback);
      setItems([]);
      setHistory([]);
      notify('We opened an empty local workspace while Firebase reconnects.', 'info');
    }
  }, [notify]);

  useEffect(() => {
    const unsubscribe = watchAuth((nextSession) => {
      authEpoch.current += 1;
      setAuthReady(true);
      if (!nextSession) {
        setSession(null);
        setProfile(null);
        return;
      }
      void loadForSession(nextSession);
    });
    return unsubscribe;
  }, [loadForSession]);

  useEffect(() => {
    if (!profile) return;
    const timeout = window.setTimeout(() => {
      const workspace: Workspace = { profile, items, history };
      void saveWorkspace(workspace).catch(() => notify('Your latest change is waiting to sync.', 'error'));
    }, 320);
    return () => window.clearTimeout(timeout);
  }, [profile, items, history, notify]);

  useEffect(() => {
    if (!profile || !aiInsightsEnabled() || (screen !== 'list' && screen !== 'suggestions')) {
      if (!profile) setAiRecommendations([]);
      return;
    }
    if (items.length === 0 && history.length === 0) {
      setAiRecommendations([]);
      return;
    }
    const signature = JSON.stringify({
      items: items.map((item) => [item.productId, item.name, item.quantity, item.checked]),
      history: history.slice(-10).map((entry) => [entry.productId, entry.name, entry.quantity]),
    });
    const now = Date.now();
    if (lastAiAnalysis.current && lastAiAnalysis.current.signature === signature) return;
    if (lastAiAnalysis.current && now - lastAiAnalysis.current.requestedAt < 30_000) return;
    lastAiAnalysis.current = { signature, requestedAt: now };
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void requestAiRecommendations(items, history, profile.locale).then((nextRecommendations) => {
        if (!cancelled) setAiRecommendations(nextRecommendations);
      });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [history, items, profile, screen]);

  const recommendations = useMemo(() => {
    const deterministic = buildRecommendations(history, items);
    const existingProductIds = new Set(deterministic.map((recommendation) => recommendation.product.id));
    return [...aiRecommendations.filter((recommendation) => !existingProductIds.has(recommendation.product.id)), ...deterministic].slice(0, 8);
  }, [aiRecommendations, history, items]);

  const addProduct = useCallback((product: Product, source: ShoppingItem['addedVia'] = 'manual') => {
    setUndoSnapshot({ items, history });
    setItems((current) => {
      const existing = current.find((item) => item.productId === product.id && !item.checked);
      if (existing) return current.map((item) => item.id === existing.id ? { ...item, quantity: item.quantity + 1, updatedAt: Date.now(), addedVia: source } : item);
      const now = Date.now();
      return [...current, { id: `${product.id}-${now}`, productId: product.id, name: product.name, category: product.category, quantity: 1, unit: product.unit, brand: product.brand, size: product.size, checked: false, addedVia: source, createdAt: now, updatedAt: now }];
    });
    notify(`${product.name} added to your list.`);
  }, [history, items, notify]);

  const handleIntents = useCallback((intents: VoiceIntentBatch) => {
    const actionable = intents.filter((intent) => intent.type !== 'unknown');
    if (actionable.length === 0) return notify('I could not understand that command yet.', 'info');

    if (actionable.length === 1 && actionable[0].type === 'search') {
      setSearchFilters(actionable[0].filters);
      setScreen('search');
      notify(`Searching for ${actionable[0].filters.query || 'products'}…`, 'info');
      return;
    }
    if (actionable.length === 1 && actionable[0].type === 'undo') {
      if (!undoSnapshot) return notify('There is nothing to undo yet.', 'info');
      setItems(undoSnapshot.items); setHistory(undoSnapshot.history); setUndoSnapshot(null); notify('Last action undone.');
      return;
    }

    let nextItems = [...items];
    let nextHistory = [...history];
    const added: string[] = [];
    const removed: string[] = [];
    const updated: string[] = [];
    const completed: string[] = [];
    const recipesAdded: string[] = [];
    const missing: string[] = [];

    const findExistingIndex = (name: string, openOnly = false) => {
      const normalized = name.toLocaleLowerCase();
      const product = findProductByText(name);
      return nextItems.findIndex((item) => {
        if (openOnly && item.checked) return false;
        return item.name.toLocaleLowerCase().includes(normalized)
          || normalized.includes(item.name.toLocaleLowerCase())
          || Boolean(product?.id && item.productId === product.id);
      });
    };

    for (const intent of actionable) {
      if (intent.type === 'search' || intent.type === 'undo') continue;

      if (intent.type === 'addRecipe') {
        const recipe = recipeById.get(intent.recipeId);
        if (!recipe) {
          missing.push(intent.recipeName);
          continue;
        }
        for (const ingredient of recipe.ingredients) {
          const product = ingredient.productId ? productById.get(ingredient.productId) : undefined;
          const ingredientName = product?.name ?? ingredient.name?.trim();
          if (!ingredientName) continue;
          const existingIndex = findExistingIndex(ingredientName, true);
          if (existingIndex >= 0) {
            const existing = nextItems[existingIndex];
            nextItems[existingIndex] = { ...existing, quantity: existing.quantity + ingredient.quantity, unit: ingredient.unit ?? existing.unit, updatedAt: Date.now(), addedVia: 'voice' };
          } else {
            const now = Date.now();
            nextItems.push({ id: `${product?.id ?? `recipe-${now}`}-${nextItems.length}`, productId: product?.id, name: ingredientName, category: product?.category ?? categoryForProduct(ingredientName), quantity: ingredient.quantity, unit: ingredient.unit ?? product?.unit ?? 'item', brand: product?.brand, size: product?.size, checked: false, addedVia: 'voice', createdAt: now, updatedAt: now });
          }
          added.push(ingredientName);
        }
        recipesAdded.push(recipe.name);
        continue;
      }

      const product = findProductByText(intent.itemName);

      if (intent.type === 'add') {
        const existingIndex = findExistingIndex(intent.itemName, true);
        if (existingIndex >= 0) {
          const existing = nextItems[existingIndex];
          nextItems[existingIndex] = { ...existing, quantity: existing.quantity + intent.quantity, unit: intent.unit ?? existing.unit, updatedAt: Date.now(), addedVia: 'voice' };
        } else {
          const now = Date.now();
          nextItems.push({ id: `${product?.id ?? 'voice'}-${now}-${nextItems.length}`, productId: product?.id, name: product?.name ?? intent.itemName, category: product?.category ?? categoryForProduct(intent.itemName), quantity: intent.quantity, unit: intent.unit ?? product?.unit ?? 'item', brand: product?.brand, size: product?.size, checked: false, addedVia: 'voice', createdAt: now, updatedAt: now });
        }
        added.push(product?.name ?? intent.itemName);
      } else {
        const existingIndex = findExistingIndex(intent.itemName);
        if (existingIndex < 0) {
          missing.push(intent.itemName);
          continue;
        }
        const existing = nextItems[existingIndex];
        if (intent.type === 'remove') {
          nextItems.splice(existingIndex, 1);
          removed.push(existing.name);
        } else if (intent.type === 'updateQuantity') {
          nextItems[existingIndex] = { ...existing, quantity: intent.quantity, unit: intent.unit ?? existing.unit, updatedAt: Date.now() };
          updated.push(existing.name);
        } else if (intent.type === 'complete') {
          nextItems[existingIndex] = { ...existing, checked: true, updatedAt: Date.now() };
          nextHistory.push({ id: `history-${existing.id}-${Date.now()}`, productId: existing.productId, name: existing.name, category: existing.category, quantity: existing.quantity, purchasedAt: Date.now() });
          completed.push(existing.name);
        }
      }
    }

    const changed = added.length + removed.length + updated.length + completed.length > 0;
    if (!changed) return notify(`I couldn’t find ${missing.join(', ')} on your list.`, 'info');
    setUndoSnapshot({ items, history });
    setItems(nextItems);
    setHistory(nextHistory);
    const summary = [
      added.length > 0 && `${added.length} item${added.length === 1 ? '' : 's'} added`,
      removed.length > 0 && `${removed.length} removed`,
      updated.length > 0 && `${updated.length} updated`,
      completed.length > 0 && `${completed.length} completed`,
      recipesAdded.length > 0 && `${recipesAdded.length} recipe${recipesAdded.length === 1 ? '' : 's'} added`,
      missing.length > 0 && `not found: ${missing.join(', ')}`,
    ].filter(Boolean).join(' · ');
    notify(`${summary}.`, missing.length > 0 ? 'info' : 'success');
  }, [history, items, notify, undoSnapshot]);

  const toggleItem = (item: ShoppingItem) => {
    setUndoSnapshot({ items, history });
    setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, checked: !candidate.checked, updatedAt: Date.now() } : candidate));
    if (!item.checked) setHistory((current) => [...current, { id: `history-${item.id}-${Date.now()}`, productId: item.productId, name: item.name, category: item.category, quantity: item.quantity, purchasedAt: Date.now() }]);
    notify(item.checked ? `${item.name} moved back to your list.` : `${item.name} completed.`);
  };

  const deleteItem = (item: ShoppingItem) => {
    setUndoSnapshot({ items, history });
    setItems((current) => current.filter((candidate) => candidate.id !== item.id));
    notify(`${item.name} removed.`, 'info');
  };

  const changeQuantity = (item: ShoppingItem, delta: number) => {
    setUndoSnapshot({ items, history });
    setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, quantity: Math.max(1, candidate.quantity + delta), updatedAt: Date.now() } : candidate));
  };

  const handleSignOut = useCallback(async () => {
    authEpoch.current += 1;
    await logOut();
    setSession(null);
    setProfile(null);
    setItems([]);
    setHistory([]);
  }, []);

  if (!authReady) return <main className="loading-shell"><div className="loading-mark"><span /><span /><span /></div><p>Warming up VoiceCart…</p></main>;
  if (!session || !profile) return <AuthGate onAuthenticated={(nextSession) => void loadForSession(nextSession)} />;
  if (!profile.onboardingComplete) return <Onboarding onComplete={() => setProfile((current) => current ? { ...current, onboardingComplete: true } : current)} />;

  return <div className="app-shell"><main className="app-content">
    {screen === 'home' && <Home profile={profile} items={items} recommendations={recommendations} onVoice={() => setVoiceOpen(true)} onOpenList={() => setScreen('list')} onOpenSuggestions={() => setScreen('suggestions')} onAddProduct={addProduct} />}
    {screen === 'list' && <ShoppingList items={items} recommendations={recommendations} onAddProduct={(recommendation) => addProduct(recommendation.product, 'suggestion')} onVoice={() => setVoiceOpen(true)} onToggle={toggleItem} onDelete={deleteItem} onQuantity={changeQuantity} />}
    {screen === 'search' && <Search filters={searchFilters} onFiltersChange={setSearchFilters} onAddProduct={addProduct} />}
    {screen === 'suggestions' && <Suggestions recommendations={recommendations} onAddProduct={addProduct} />}
    {screen === 'profile' && <Profile profile={profile} session={session} onProfileChange={setProfile} onSignOut={() => { void handleSignOut(); }} onUpgrade={(nextSession) => { setSession(nextSession); setProfile((current) => current ? { ...current, isGuest: false, email: nextSession.email } : current); notify('Your guest profile is now saved to your account.'); }} />}
  </main><BottomNav active={screen} onChange={setScreen} />{voiceOpen && <VoiceOverlay locale={profile.locale} onClose={() => setVoiceOpen(false)} onConfirm={handleIntents} />}{toast && <Toast toast={toast} onClose={() => setToast(null)} />}</div>;
}

export default App;
