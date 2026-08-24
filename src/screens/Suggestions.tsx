import { ArrowUpRight, CalendarDays, History, PackageCheck, Plus, Sparkles, Tag, Utensils } from 'lucide-react';
import { ProductVisual } from '../components/ProductVisual';
import type { Product, Recommendation } from '../types';

interface SuggestionsProps {
  recommendations: Recommendation[];
  onAddProduct: (product: Product, source?: 'suggestion' | 'search' | 'manual') => void;
}

const iconForType = { history: History, 'low-stock': PackageCheck, seasonal: CalendarDays, sale: Tag, substitute: ArrowUpRight, pairing: Sparkles, recipe: Utensils, ai: Sparkles };

export function Suggestions({ recommendations, onAddProduct }: SuggestionsProps) {
  return (
    <div className="screen-page suggestions-page"><header className="screen-header"><div><span className="eyebrow">LESS THINKING, BETTER SHOPPING</span><h1>Smart suggestions</h1></div><span className="sparkle-badge">✦</span></header><section className="suggestions-intro"><h2>Small nudges, right on time.</h2><p>VoiceCart uses your list and shopping rhythm to surface helpful ideas — never noise.</p></section><div className="suggestion-grid">{recommendations.map((recommendation) => { const Icon = iconForType[recommendation.type]; return <article className="suggestion-card" key={recommendation.id}><div className="suggestion-card-header"><span className={`recommendation-type type-${recommendation.type}`}><Icon size={14} /> {recommendation.type.replace('-', ' ')}</span><span className="confidence-dot" /></div><ProductVisual product={recommendation.product} size="large" /><h3>{recommendation.title}</h3><p>{recommendation.reason}</p><div className="suggestion-card-footer"><strong>${recommendation.product.price.toFixed(2)}</strong><button onClick={() => onAddProduct(recommendation.product, 'suggestion')}><Plus size={16} /> Add</button></div></article>; })}{recommendations.length === 0 && <div className="empty-state"><span className="empty-sparkle">✦</span><h3>Suggestions get smarter with history</h3><p>Complete a few items and we’ll spot your routines, seasonal picks, and helpful swaps.</p></div>}</div><div className="recommendation-note"><span>✦</span><p><strong>How this works</strong><br />We combine list context, recipes, history, season, availability, sales, and substitutions. Optional AI suggestions are validated against the same catalog.</p></div></div>
  );
}
