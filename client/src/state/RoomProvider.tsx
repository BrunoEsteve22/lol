import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { getStep, validate, type DraftStep, type JoinResult, type ResetVoteResult, type RoomView, type Seat, type Team } from '@draft/shared';
import type { Champion } from '../data/ddragon';
import { joinRoom, request, saveToken, socket } from '../net/socket';
import { notify } from './toasts';

interface RoomContextValue {
  roomId: string;
  view: RoomView | null;
  seat: Seat | null;
  joinError: string | null;
  champions: Champion[];
  championById: Map<string, Champion>;
  nameOf: (id: string | null) => string;
  step: DraftStep | null;
  myTurn: boolean;
  selectedId: string | null;
  select: (id: string | null) => void;
  lockIn: () => void;
  randomSelect: (pool: Champion[]) => void;
  rename: (name: string) => void;
  claimSeat: (side: Team) => Promise<void>;
  /** true = propose/accept a reset, false = cancel/reject it. */
  voteReset: (vote: boolean) => Promise<void>;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used inside <RoomProvider>');
  return ctx;
}

const VERB = { protect: 'protegió', ban: 'baneó', pick: 'eligió' } as const;

export function RoomProvider({ roomId, champions, children }: { roomId: string; champions: Champion[]; children: ReactNode }) {
  const [view, setView] = useState<RoomView | null>(null);
  const [seat, setSeat] = useState<Seat | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const lastLogId = useRef<number | null>(null);

  const championById = useMemo(() => new Map(champions.map((c) => [c.id, c])), [champions]);
  const nameOf = useCallback((id: string | null) => (id ? (championById.get(id)?.name ?? id) : ''), [championById]);

  // Join (and re-join after every reconnect, e.g. when the server wakes up or the network drops).
  useEffect(() => {
    let alive = true;
    const doJoin = async () => {
      const r = await joinRoom(roomId);
      if (!alive) return;
      if (!r.ok) return setJoinError(r.reason);
      setJoinError(null);
      setSeat(r.seat);
      saveToken(r.roomId, r.token);
    };
    const onState = (v: RoomView) => v.id === roomId.toUpperCase() && setView(v);
    const onNotice = (n: { message: string; tone: Parameters<typeof notify>[1] }) => notify(n.message, n.tone);
    socket.on('room:state', onState);
    socket.on('room:notice', onNotice);
    socket.on('connect', doJoin);
    if (socket.connected) doJoin();
    return () => {
      alive = false;
      socket.off('room:state', onState);
      socket.off('room:notice', onNotice);
      socket.off('connect', doJoin);
    };
  }, [roomId]);

  // Announce every newly applied action (from either team) once.
  useEffect(() => {
    if (!view) return;
    const last = view.log.at(-1)?.id ?? 0;
    if (lastLogId.current !== null && last > lastLogId.current) {
      view.log
        .filter((e) => e.id > lastLogId.current!)
        .forEach((e) => notify(`${view.names[e.team]} ${VERB[e.kind]} a ${nameOf(e.championId)}`, e.kind === 'protect' ? 'gold' : e.team));
    }
    lastLogId.current = last;
  }, [view, nameOf]);

  const step = view ? getStep(view.draft.step) : null;
  const myTurn = Boolean(step && seat === step.team);

  // A new turn starts with an empty selection.
  useEffect(() => setSelectedId(null), [view?.draft.step]);

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (myTurn) socket.emit('draft:hover', { championId: id });
    },
    [myTurn],
  );

  const lockIn = useCallback(async () => {
    if (!view || !step) return notify('El draft ya terminó.', 'error');
    if (!myTurn) return notify('No es tu turno.', 'error');
    if (!selectedId) return notify('Selecciona un campeón primero.', 'error');
    const local = validate(view.draft, { type: step.type, championId: selectedId }, seat as Team);
    if (!local.ok) return notify(local.reason, 'error');
    const r = await request((ack) => socket.emit('draft:action', { action: { type: step.type, championId: selectedId } }, ack), 10000);
    if (!r.ok) notify(r.reason, 'error');
  }, [view, step, myTurn, selectedId, seat]);

  const randomSelect = useCallback(
    (pool: Champion[]) => {
      if (!view || !step || !myTurn) return;
      const valid = pool.filter((c) => validate(view.draft, { type: step.type, championId: c.id }).ok);
      if (!valid.length) return notify('No hay campeones disponibles con estos filtros.', 'error');
      select(valid[Math.floor(Math.random() * valid.length)].id);
    },
    [view, step, myTurn, select],
  );

  const rename = useCallback((name: string) => socket.emit('team:rename', { name }), []);

  const claimSeat = useCallback(async (side: Team) => {
    const r = await request<JoinResult>((ack) => socket.emit('seat:claim', { side }, ack), 10000);
    if (!r.ok) return notify(r.reason, 'error');
    saveToken(r.roomId, r.token);
    setSeat(r.seat);
    notify(`Ahora juegas como ${side === 'blue' ? 'Blue' : 'Red'} Side`, side);
  }, []);

  const voteReset = useCallback(async (vote: boolean) => {
    const r = await request<ResetVoteResult>((ack) => socket.emit('room:resetVote', { vote }, ack), 10000);
    if (!r.ok) notify(r.reason, 'error');
  }, []);

  const value: RoomContextValue = {
    roomId,
    view,
    seat,
    joinError,
    champions,
    championById,
    nameOf,
    step,
    myTurn,
    selectedId,
    select,
    lockIn,
    randomSelect,
    rename,
    claimSeat,
    voteReset,
  };
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}
