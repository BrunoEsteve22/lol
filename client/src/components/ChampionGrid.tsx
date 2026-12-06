import { memo } from 'react';
import type { ChampionStatus } from '@draft/shared';
import { iconUrl, type Champion } from '../data/ddragon';
import { useRoom } from '../state/RoomProvider';
import { ShieldIcon } from './icons';

interface CardProps {
  champion: Champion;
  status: ChampionStatus;
  selected: boolean;
  onSelect: (id: string | null) => void;
}

const ChampionCard = memo(function ChampionCard({ champion, status, selected, onSelect }: CardProps) {
  const { pickedBy, bannedBy, isProtected } = status;
  const locked = Boolean(pickedBy || bannedBy);
  const cls = [
    'champ',
    pickedBy && `is-picked is-picked--${pickedBy}`,
    bannedBy && 'is-banned',
    isProtected && 'is-protected',
    selected && 'is-selected',
  ]
    .filter(Boolean)
    .join(' ');
  const stateText = isProtected ? 'Pick protegido' : pickedBy ? 'Elegido' : bannedBy ? 'Baneado' : '';

  return (
    <button
      className={cls}
      onClick={() => onSelect(selected ? null : champion.id)}
      disabled={locked}
      aria-pressed={selected}
      title={`${champion.name}${stateText ? ` — ${stateText}` : ''}`}
    >
      <span className="champ__frame">
        <img src={iconUrl(champion.id)} alt="" loading="lazy" draggable={false} />
        {isProtected && (
          <span className="champ__shields">
            <ShieldIcon className={`shield shield--${pickedBy}`} />
          </span>
        )}
        {pickedBy && <span className={`champ__tag champ__tag--${pickedBy}`}>{isProtected ? 'PROT' : 'PICK'}</span>}
      </span>
      <span className="champ__name">{champion.name}</span>
    </button>
  );
});

export function ChampionGrid({ champions, statusOf }: { champions: Champion[]; statusOf: (id: string) => ChampionStatus }) {
  const { selectedId, select } = useRoom();
  if (!champions.length) return <p className="grid-empty">Ningún campeón coincide con los filtros.</p>;
  return (
    <div className="grid">
      {champions.map((c) => (
        <ChampionCard key={c.id} champion={c} status={statusOf(c.id)} selected={selectedId === c.id} onSelect={select} />
      ))}
    </div>
  );
}
