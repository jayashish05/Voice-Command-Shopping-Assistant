import { Home, ListChecks, Search, Sparkles, UserRound } from 'lucide-react';
import type { Screen } from '../types';

interface BottomNavProps {
  active: Screen;
  onChange: (screen: Screen) => void;
}

const items: { id: Screen; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'list', label: 'List', icon: ListChecks },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'suggestions', label: 'Ideas', icon: Sparkles },
  { id: 'profile', label: 'Profile', icon: UserRound },
];

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Primary navigation">
      {items.map(({ id, label, icon: Icon }) => (
        <button className={`nav-item ${active === id ? 'active' : ''}`} key={id} onClick={() => onChange(id)} aria-label={label}>
          <Icon size={19} strokeWidth={active === id ? 2.5 : 1.8} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
