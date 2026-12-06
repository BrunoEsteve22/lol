import { Toasts } from './components/Toasts';
import { Lobby } from './pages/Lobby';
import { RoomPage } from './pages/RoomPage';
import { roomIdFromPath, usePath } from './router';
import { useChampions } from './state/useChampions';

export default function App() {
  const path = usePath();
  const roomId = roomIdFromPath(path);
  return (
    <>
      {roomId ? <RoomRoute roomId={roomId} /> : <Lobby />}
      <Toasts />
    </>
  );
}

function RoomRoute({ roomId }: { roomId: string }) {
  const { state, retry } = useChampions();
  if (state.status === 'loading')
    return (
      <div className="splash">
        <div className="spinner" />
        Cargando campeones desde Data Dragon…
      </div>
    );
  if (state.status === 'error')
    return (
      <div className="splash">
        <p>No se pudo cargar la lista de campeones.</p>
        <code>{state.error}</code>
        <button className="btn" onClick={retry}>Reintentar</button>
      </div>
    );
  return <RoomPage key={roomId} roomId={roomId} champions={state.data.champions} version={state.data.version} />;
}
