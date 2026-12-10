# Add to Favorites

## Concept
Let users pin any app or feature page to their sidebar navigation for one-click access. Replaces the need to navigate through nested menus repeatedly.

## UX Rules
- Star/bookmark icon appears in the **top-right area of every feature page header** (not on individual rows)
- Clicking it toggles the page's pinned state
- Pinned pages appear in a **Favorites** section at the top of the sidebar
- Feedback: brief toast or icon fill animation on toggle

## State Management

```ts
// Stored in user preferences (backend) or localStorage fallback
interface FavoriteEntry {
  key: string;      // unique route or feature key, e.g. "invoices", "vat-filing"
  label: string;    // human-readable label shown in sidebar
  icon?: string;    // icon name from lucide-react
  href: string;     // route path
  order: number;    // display order in sidebar
}
```

## Hook Pattern

```ts
// hooks/useFavorites.ts
export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ovds_favorites') ?? '[]');
    } catch {
      return [];
    }
  });

  const isFavorited = (key: string) => favorites.some(f => f.key === key);

  const toggleFavorite = (entry: Omit<FavoriteEntry, 'order'>) => {
    setFavorites(prev => {
      const exists = prev.some(f => f.key === entry.key);
      const next = exists
        ? prev.filter(f => f.key !== entry.key)
        : [...prev, { ...entry, order: prev.length }];
      localStorage.setItem('ovds_favorites', JSON.stringify(next));
      return next;
    });
  };

  return { favorites, isFavorited, toggleFavorite };
}
```

## Page Header Button

```tsx
import { Star } from 'lucide-react';
import { useFavorites } from '../hooks/useFavorites';

interface FavoriteButtonProps {
  pageKey: string;
  label: string;
  href: string;
}

export const FavoriteButton: React.FC<FavoriteButtonProps> = ({ pageKey, label, href }) => {
  const { isFavorited, toggleFavorite } = useFavorites();
  const active = isFavorited(pageKey);

  return (
    <button
      type="button"
      onClick={() => {
        toggleFavorite({ key: pageKey, label, href });
        toast.success(active ? 'Removed from favorites' : 'Added to favorites');
      }}
      aria-label={active ? 'Remove from favorites' : 'Add to favorites'}
      title={active ? 'Remove from favorites' : 'Add to favorites'}
      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <Star
        size={14}
        className={active
          ? 'fill-amber-400 text-amber-400'
          : 'text-slate-400'}
      />
      <span className="hidden sm:inline text-slate-500">
        {active ? 'Favorited' : 'Favorite'}
      </span>
    </button>
  );
};
```

## Sidebar Favorites Section

```tsx
{favorites.length > 0 && (
  <nav aria-label="Favorites">
    <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
      Favorites
    </p>
    {favorites.map(fav => (
      <NavLink key={fav.key} to={fav.href} className={navLinkCls}>
        <Star size={14} className="fill-amber-400 text-amber-400 shrink-0" />
        <span className="truncate">{fav.label}</span>
      </NavLink>
    ))}
    <div className="my-2 border-t border-slate-100 dark:border-slate-800" />
  </nav>
)}
```

## Persistence Strategy
- **Primary:** Save to user preferences via `PATCH /settings/preferences` (backend-synced)
- **Fallback:** `localStorage` key `ovds_favorites` for guests or offline mode
- Sync on login: merge localStorage favorites into server preferences
