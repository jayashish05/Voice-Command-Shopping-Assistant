import { ArrowRight, ChevronRight, Clock3, ListPlus, Sparkles, TrendingUp } from 'lucide-react';
import { products } from '../data/productData';
import { ProductVisual } from '../components/ProductVisual';
import { VoiceButton } from '../components/VoiceButton';
import type { Product, Recommendation, ShoppingItem, UserProfile } from '../types';

interface HomeProps {
  profile: UserProfile;
  items: ShoppingItem[];
  recommendations: Recommendation[];
  onVoice: () => void;
  onOpenList: () => void;
  onOpenSuggestions: () => void;
  onAddProduct: (product: Product, source?: 'suggestion' | 'search' | 'manual') => void;
}

export function Home({ profile, items, recommendations, onVoice, onOpenList, onOpenSuggestions, onAddProduct }: HomeProps) {
  const firstName = profile.handle.replace(/^user_/, 'friend');
  const seasonal = products.find((product) => product.seasonMonths.includes(new Date().getMonth() + 1)) ?? products[0];
  const openItems = items.filter((item) => !item.checked);
  return (
    <div className="screen-page home-page">
      <header className="screen-header home-header"><div><span className="eyebrow">GOOD MORNING</span><h1>Hey, {firstName}</h1></div><button className="avatar-button" onClick={() => undefined} aria-label="Profile"><span>{profile.handle.slice(-2).toUpperCase()}</span></button></header>
      <section className="voice-hero"><div className="hero-copy"><span className="eyebrow">VOICE-FIRST SHOPPING</span><h2>What’s on your mind?</h2><p>Speak naturally. I’ll handle the list.</p></div><VoiceButton onClick={onVoice} /></section>
      <section className="quick-commands"><div className="section-heading"><h3>Quick commands</h3><span>Try one</span></div><div className="chip-row"><button onClick={() => onVoice()}>Add groceries <ArrowRight size={14} /></button><button onClick={() => onVoice()}>Find organic <SearchGlyph /></button><button onClick={() => onVoice()}>Under $5 <SearchGlyph /></button></div></section>
      <section className="list-preview"><div className="section-heading"><div><span className="eyebrow">YOUR LIST</span><h3>{openItems.length ? `${openItems.length} items to get` : 'Your list is ready'}</h3></div><button className="link-button" onClick={onOpenList}>View all <ChevronRight size={15} /></button></div>{openItems.length ? <div className="preview-list">{openItems.slice(0, 3).map((item) => <div className="preview-row" key={item.id}><span className="preview-check" /><span className="preview-item-name">{item.name}</span><span className="quantity-badge">{item.quantity} {item.unit}</span></div>)}</div> : <button className="empty-card" onClick={onVoice}><ListPlus size={18} /><span>Say “add milk” to start your list</span><ChevronRight size={16} /></button>}</section>
      <section className="suggestion-strip"><div className="section-heading"><div><span className="eyebrow">SMART PICKS</span><h3>Made for your next shop</h3></div><button className="link-button" onClick={onOpenSuggestions}>See all <ChevronRight size={15} /></button></div><div className="suggestion-scroll">{recommendations.slice(0, 3).map((recommendation) => <button className="mini-product-card" key={recommendation.id} onClick={() => onAddProduct(recommendation.product, 'suggestion')}><ProductVisual product={recommendation.product} size="small" /><span className="mini-product-text"><strong>{recommendation.title}</strong><small>{recommendation.reason}</small></span><span className="plus-icon">+</span></button>)}{recommendations.length === 0 && <div className="empty-inline"><Clock3 size={16} /> Your smart picks will appear after a few shops.</div>}</div></section>
      {recommendations.length > 0 && <section className="seasonal-card"><div className="seasonal-icon"><TrendingUp size={20} /></div><div><span className="eyebrow">IN SEASON NOW</span><h3>{seasonal.name}</h3><p>Fresh, well-timed, and ready for your list.</p></div><button onClick={() => onAddProduct(seasonal, 'suggestion')} aria-label={`Add ${seasonal.name}`}><Sparkles size={17} /></button></section>}
    </div>
  );
}

function SearchGlyph() { return <span className="chip-symbol">⌕</span>; }
