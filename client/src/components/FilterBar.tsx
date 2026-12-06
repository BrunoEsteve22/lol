import { ROLES, type Role } from '../data/championRoles';
import { SearchIcon } from './icons';

export interface Filters {
  query: string;
  role: Role | null;
  availableOnly: boolean;
}

export function FilterBar({ filters, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  return (
    <div className="filters">
      <label className="search">
        <SearchIcon />
        <input
          type="search"
          placeholder="Buscar campeón…"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          aria-label="Buscar campeón"
        />
      </label>
      <div className="roles" role="group" aria-label="Filtrar por rol">
        {ROLES.map((r) => (
          <button
            key={r.id}
            className={`chip ${filters.role === r.id ? 'is-on' : ''}`}
            aria-pressed={filters.role === r.id}
            onClick={() => onChange({ ...filters, role: filters.role === r.id ? null : r.id })}
          >
            {r.label}
          </button>
        ))}
      </div>
      <label className="toggle">
        <input
          type="checkbox"
          checked={filters.availableOnly}
          onChange={(e) => onChange({ ...filters, availableOnly: e.target.checked })}
        />
        <span className="toggle__track" />
        Solo disponibles
      </label>
    </div>
  );
}
