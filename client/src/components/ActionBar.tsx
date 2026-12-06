import { useState } from 'react';
import type { Champion } from '../data/ddragon';
import { useRoom } from '../state/RoomProvider';
import { ConfirmDialog } from './ConfirmDialog';

const LABEL = { protect: 'PROTECTED PICK', ban: 'BAN', pick: 'PICK' } as const;

export function ActionBar({ pool }: { pool: Champion[] }) {
  const { step, myTurn, seat, selectedId, lockIn, randomSelect, reset, view } = useRoom();
  const [confirmReset, setConfirmReset] = useState(false);
  const isPlayer = seat === 'blue' || seat === 'red';

  return (
    <div className={`controls controls--${myTurn ? step!.team : 'none'}`}>
      <div className="controls__group">
        <button
          className={`btn btn--main btn--${step?.type ?? 'done'}`}
          disabled={!myTurn || !selectedId}
          onClick={lockIn}
          title="Confirmar (Enter)"
        >
          {step ? LABEL[step.type] : 'DRAFT COMPLETO'}
        </button>
        <button className="btn" disabled={!myTurn} onClick={() => randomSelect(pool)} title="Seleccionar un campeón aleatorio válido (R)">
          RANDOM
        </button>
      </div>
      <div className="controls__group">
        {isPlayer && (
          <button className="btn btn--danger" disabled={!view || view.log.length === 0} onClick={() => setConfirmReset(true)}>
            RESET
          </button>
        )}
      </div>
      {confirmReset && (
        <ConfirmDialog
          title="¿Reiniciar el draft?"
          message="Se borrarán todos los picks y bans para ambos equipos. Esta acción no se puede deshacer."
          confirmLabel="Reiniciar"
          onConfirm={() => {
            reset();
            setConfirmReset(false);
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  );
}
