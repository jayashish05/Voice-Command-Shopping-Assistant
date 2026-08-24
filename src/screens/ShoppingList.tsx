import { useState } from 'react';
import { Check, ChevronDown, Minus, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { ProductVisual } from '../components/ProductVisual';
import type { Category, Recommendation, ShoppingItem } from '../types';

interface ShoppingListProps {
  items: ShoppingItem[];
  onVoice: () => void;
  onToggle: (item: ShoppingItem) => void;
  onDelete: (item: ShoppingItem) => void;
  onQuantity: (item: ShoppingItem, delta: number) => void;
  recommendations: Recommendation[];
  onAddProduct: (recommendation: Recommendation) => void;
}

const categoryOrder: Category[] = ['Produce', 'Dairy', 'Bakery', 'Pantry', 'Meat & Protein', 'Snacks', 'Beverages', 'Household'];

export function ShoppingList({ items, onVoice, onToggle, onDelete, onQuantity, recommendations, onAddProduct }: ShoppingListProps) {
  const [query, setQuery] = useState('');
  const normalized = query.toLocaleLowerCase();
  const visible = items.filter((item) => item.name.toLocaleLowerCase().includes(normalized));
  const grouped = categoryOrder.map((category) => ({ category, items: visible.filter((item) => item.category === category) })).filter((group) => group.items.length);
  return (
    <div className="screen-page list-page">
      <header className="screen-header"><div><span className="eyebrow">THE ESSENTIALS</span><h1>Shopping list</h1></div><button className="icon-button"><ChevronDown size={18} /></button></header>
      <div className="list-summary"><span><strong>{items.filter((item) => !item.checked).length}</strong> items left</span><span>{items.filter((item) => item.checked).length} completed</span></div>
      <label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your list" /></label>
      <div className="list-groups">{grouped.length ? grouped.map(({ category, items: groupItems }) => <section className="list-group" key={category}><div className="category-heading"><span>{category}</span><small>{groupItems.length}</small></div>{groupItems.map((item) => <div className={`shopping-row ${item.checked ? 'checked' : ''}`} key={item.id}><button className="check-button" onClick={() => onToggle(item)} aria-label={item.checked ? `Mark ${item.name} incomplete` : `Mark ${item.name} complete`}>{item.checked && <Check size={14} />}</button><div className="shopping-item-main"><strong>{item.name}</strong><small>{item.brand ?? 'VoiceCart pick'} · {item.size ?? item.unit}</small></div><div className="quantity-stepper"><button onClick={() => onQuantity(item, -1)} aria-label={`Decrease ${item.name}`}><Minus size={13} /></button><span>{item.quantity}</span><button onClick={() => onQuantity(item, 1)} aria-label={`Increase ${item.name}`}><Plus size={13} /></button></div><button className="delete-button" onClick={() => onDelete(item)} aria-label={`Delete ${item.name}`}><Trash2 size={16} /></button></div>)}</section>) : <div className="empty-state"><ProductVisual product={{id:'empty',name:'Milk',aliases:[],category:'Dairy',brand:'',size:'',unit:'',price:0,currency:'USD',available:true,rating:0,emoji:'🛒',substituteIds:[],seasonMonths:[],onSale:false,reorderAfterDays:1}} size="large" /><h3>{items.length ? 'No items match that search' : 'Your list is empty'}</h3><p>{items.length ? 'Try a different item or use your voice to add something new.' : 'Say a grocery, a complete list, or a recipe to get started.'}</p></div>}</div>
      {recommendations.length > 0 && <section className="list-insights" aria-label="Shopping list insights"><div className="section-heading"><div><span className="eyebrow">LIST INSIGHTS</span><h3>Make this shop easier</h3></div><Sparkles size={18} /></div><p className="list-insights-intro">VoiceCart checked your list for useful pairings, missing recipe ingredients, and items you may be running low on.</p><div className="list-insight-stack">{recommendations.slice(0, 4).map((recommendation) => <article className="list-insight-card" key={recommendation.id}><div className="list-insight-copy"><span className={`recommendation-type type-${recommendation.type}`}>{recommendation.type.replace('-', ' ')}</span><strong>{recommendation.title}</strong><p>{recommendation.reason}</p></div><button className="list-insight-add" onClick={() => onAddProduct(recommendation)} aria-label={`Add ${recommendation.product.name}`}><Plus size={16} /></button></article>)}</div></section>}
      <button className="list-voice-cta" onClick={onVoice}><span className="cta-mic"><MicGlyph /></span><span><strong>Add with your voice</strong><small>Say a grocery, list, or recipe</small></span><ChevronDown className="rotate-cta" size={18} /></button>
    </div>
  );
}

function MicGlyph() { return <span className="mic-glyph">●</span>; }
