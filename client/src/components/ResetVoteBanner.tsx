import { otherTeam, TEAMS } from '@draft/shared';
import { useRoom } from '../state/RoomProvider';

/** Shows a pending reset proposal: accept/reject for the rival, waiting/cancel for the proposer. */
export function ResetVoteBanner() {
  const { view, seat, voteReset } = useRoom();
  const votes = view!.resetVotes;
  const proposer = TEAMS.find((t) => votes[t]);
  if (!proposer) return null;
  const names = view!.names;

  if (seat === proposer) {
    return (
      <div className="vote vote--waiting" role="status">
        Propusiste reiniciar el draft. Esperando que <b>{names[otherTeam(proposer)]}</b> acepte…
        <button className="btn btn--ghost" onClick={() => voteReset(false)}>Cancelar</button>
      </div>
    );
  }
  if (seat === 'spectator') {
    return (
      <div className="vote" role="status">
        <b>{names[proposer]}</b> propuso reiniciar el draft (falta el voto de {names[otherTeam(proposer)]}).
      </div>
    );
  }
  return (
    <div className="vote vote--ask" role="alertdialog" aria-label="Votación de reinicio">
      <b>{names[proposer]}</b> propone reiniciar el draft. ¿Aceptas?
      <button className="btn btn--danger" onClick={() => voteReset(true)}>Aceptar y reiniciar</button>
      <button className="btn btn--ghost" onClick={() => voteReset(false)}>Rechazar</button>
    </div>
  );
}
