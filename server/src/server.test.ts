import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import {
  DRAFT_ORDER,
  TOTAL_STEPS,
  type Ack,
  type ClientToServerEvents,
  type JoinResult,
  type RoomView,
  type ServerToClientEvents,
  type StepType,
} from '@draft/shared';
import { createDraftServer } from './app';
import { RoomStore } from './rooms';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: ReturnType<typeof createDraftServer>;
let url: string;
const clients: Client[] = [];

beforeEach(async () => {
  server = createDraftServer();
  await new Promise<void>((r) => server.http.listen(0, r));
  url = `http://localhost:${(server.http.address() as AddressInfo).port}`;
});

afterEach(async () => {
  clients.splice(0).forEach((c) => c.disconnect());
  await server.close();
});

const client = async (): Promise<Client> => {
  const c: Client = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(c);
  await new Promise<void>((r) => c.on('connect', () => r()));
  return c;
};

/** Resolves with the next room:state that satisfies the predicate. */
const nextState = (c: Client, pred: (v: RoomView) => boolean = () => true) =>
  new Promise<RoomView>((resolve) => {
    const h = (v: RoomView) => {
      if (pred(v)) {
        c.off('room:state', h);
        resolve(v);
      }
    };
    c.on('room:state', h);
  });

const create = (c: Client, side: 'blue' | 'red' = 'blue', teamName = 'T1') =>
  new Promise<Ack<JoinResult>>((r) => c.emit('room:create', { side, teamName }, r));
const join = (c: Client, roomId: string, token?: string | null) =>
  new Promise<Ack<JoinResult>>((r) => c.emit('room:join', { roomId, token }, r));
const act = (c: Client, type: StepType, championId: string) =>
  new Promise<Ack>((r) => c.emit('draft:action', { action: { type, championId } }, r));

async function setup() {
  const blue = await client();
  const red = await client();
  const created = await create(blue);
  if (!created.ok) throw new Error(created.reason);
  const joined = await join(red, created.roomId);
  if (!joined.ok) throw new Error(joined.reason);
  return { blue, red, roomId: created.roomId, blueToken: created.token, redToken: joined.token };
}

describe('rooms', () => {
  it('creator takes the chosen side and the second player gets the other one', async () => {
    const a = await client();
    const created = await create(a, 'red', 'Los Rojos');
    expect(created).toMatchObject({ ok: true, seat: 'red' });
    const b = await client();
    const seen = nextState(b);
    const joined = await join(b, (created as JoinResult).roomId);
    expect(joined).toMatchObject({ ok: true, seat: 'blue' });
    const view = await seen;
    expect(view.names.red).toBe('Los Rojos');
    expect(view.seats.blue).toEqual({ taken: true, online: true });
  });

  it('two simultaneous joins from the same connection keep the seat', async () => {
    const a = await client();
    const created = (await create(a)) as JoinResult;
    const b = await client();
    const [first, second] = await Promise.all([join(b, created.roomId), join(b, created.roomId)]);
    expect(first).toMatchObject({ ok: true, seat: 'red' });
    expect(second).toMatchObject({ ok: true, seat: 'red', token: (first as JoinResult).token });
  });

  it('third person joins as spectator and cannot act', async () => {
    const { roomId } = await setup();
    const spec = await client();
    expect(await join(spec, roomId)).toMatchObject({ ok: true, seat: 'spectator', token: null });
    expect(await act(spec, 'protect', 'Ahri')).toEqual({ ok: false, reason: 'Los espectadores no pueden actuar.' });
  });

  it('joining is case-insensitive and unknown rooms are rejected', async () => {
    const { roomId } = await setup();
    const c = await client();
    expect((await join(c, roomId.toLowerCase())).ok).toBe(true);
    expect(await join(c, 'NOPE99')).toEqual({ ok: false, reason: 'La sala no existe o expiró.' });
  });

  it('a player reclaims the same seat with its token after reconnecting', async () => {
    const { blue, roomId, blueToken } = await setup();
    blue.disconnect();
    const again = await client();
    expect(await join(again, roomId, blueToken)).toMatchObject({ ok: true, seat: 'blue', token: blueToken });
    // a wrong token does not steal a seat
    const intruder = await client();
    expect(await join(intruder, roomId, 'fake-token')).toMatchObject({ seat: 'spectator' });
  });

  it('a spectator can claim a seat only while its player is disconnected', async () => {
    const { red, roomId, redToken } = await setup();
    const spec = await client();
    await join(spec, roomId);
    const claim = () => new Promise<Ack<JoinResult>>((r) => spec.emit('seat:claim', { side: 'red' }, r));
    expect(await claim()).toEqual({ ok: false, reason: 'Ese lado está ocupado por un jugador conectado.' });
    red.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    const claimed = await claim();
    expect(claimed).toMatchObject({ ok: true, seat: 'red' });
    expect((claimed as JoinResult).token).not.toBe(redToken);
    // the old device's token no longer gives the seat back
    const old = await client();
    expect(await join(old, roomId, redToken)).toMatchObject({ seat: 'spectator' });
    // a seated player cannot claim the other side
    const blueAgain = await client();
    expect(await new Promise((r) => blueAgain.emit('seat:claim', { side: 'blue' }, r))).toMatchObject({ ok: false });
    expect(await act(spec, 'protect', 'Ahri')).toEqual({ ok: false, reason: 'No es tu turno.' }); // now really red
  });

  it('reports presence when a player disconnects', async () => {
    const { blue, red } = await setup();
    const seen = nextState(blue, (v) => !v.seats.red.online);
    red.disconnect();
    const view = await seen;
    expect(view.seats.red).toEqual({ taken: true, online: false });
  });
});

describe('draft over the network', () => {
  it('rejects actions out of turn and syncs valid ones to both players', async () => {
    const { blue, red } = await setup();
    expect(await act(red, 'protect', 'Zed')).toEqual({ ok: false, reason: 'No es tu turno.' });
    const redSees = nextState(red, (v) => v.draft.step === 1);
    expect(await act(blue, 'protect', 'Ahri')).toEqual({ ok: true });
    const view = await redSees;
    expect(view.draft.blue.protectedPick).toBe('Ahri');
    expect(view.log).toEqual([{ id: 1, team: 'blue', step: 0, kind: 'protect', championId: 'Ahri' }]);
    // blue cannot act twice in a row, red cannot take a protected champion
    expect((await act(blue, 'protect', 'Lux')).ok).toBe(false);
    expect((await act(red, 'protect', 'Ahri')).ok).toBe(false);
  });

  it('plays a complete 22-step draft with both clients in sync', async () => {
    const { blue, red } = await setup();
    const players = { blue, red };
    const blueDone = nextState(blue, (v) => v.draft.step === TOTAL_STEPS);
    const redDone = nextState(red, (v) => v.draft.step === TOTAL_STEPS);
    for (const step of DRAFT_ORDER) {
      const other = step.team === 'blue' ? red : blue;
      expect((await act(other, step.type, `x${step.index}`)).ok).toBe(false); // never the other team's turn
      expect(await act(players[step.team], step.type, `c${step.index}`)).toEqual({ ok: true });
    }
    const [b, r] = await Promise.all([blueDone, redDone]);
    expect(b).toEqual(r);
    expect(b.log).toHaveLength(TOTAL_STEPS);
    expect((await act(blue, 'pick', 'late')).ok).toBe(false);
  });

  it('relays hover only from the team on turn and clears it after acting', async () => {
    const { blue, red } = await setup();
    const seen = nextState(red, (v) => v.hover.blue === 'Ahri');
    red.emit('draft:hover', { championId: 'Zed' }); // ignored: not red's turn
    blue.emit('draft:hover', { championId: 'Ahri' });
    const v = await seen;
    expect(v.hover.red).toBeNull();
    const cleared = nextState(red, (x) => x.draft.step === 1);
    await act(blue, 'protect', 'Ahri');
    expect((await cleared).hover.blue).toBeNull();
  });

  it('players can rename their own team', async () => {
    const { blue, red } = await setup();
    const renamed = nextState(blue, (v) => v.names.red === 'G2');
    red.emit('team:rename', { name: '  G2  ' });
    expect((await renamed).names).toEqual({ blue: 'T1', red: 'G2' });
  });
});

describe('reset by vote', () => {
  const vote = (c: Client, v: boolean) => new Promise<unknown>((r) => c.emit('room:resetVote', { vote: v }, r));

  it('resets only when both teams vote yes', async () => {
    const { blue, red } = await setup();
    await act(blue, 'protect', 'Ahri');
    const proposed = nextState(red, (v) => v.resetVotes.blue);
    expect(await vote(blue, true)).toEqual({ ok: true, status: 'pending' });
    const p = await proposed;
    expect(p.draft.step).toBe(1); // nothing reset yet
    expect(p.resetVotes).toEqual({ blue: true, red: false });

    const reset = nextState(blue, (v) => v.draft.step === 0);
    expect(await vote(red, true)).toEqual({ ok: true, status: 'reset' });
    const v = await reset;
    expect(v.draft.blue.protectedPick).toBeNull();
    expect(v.log).toEqual([]);
    expect(v.resetVotes).toEqual({ blue: false, red: false });
  });

  it('a no vote rejects the proposal and the draft is kept', async () => {
    const { blue, red } = await setup();
    await act(blue, 'protect', 'Ahri');
    await vote(blue, true);
    expect(await vote(red, false)).toEqual({ ok: true, status: 'cancelled' });
    const later = nextState(blue, (v) => v.draft.step === 2);
    await act(red, 'protect', 'Zed');
    const v = await later;
    expect(v.resetVotes).toEqual({ blue: false, red: false });
    expect(v.draft.blue.protectedPick).toBe('Ahri');
  });

  it('a proposal expires when the draft moves on', async () => {
    const { blue, red } = await setup();
    await vote(red, true); // red proposes while blue is on turn
    const moved = nextState(red, (v) => v.draft.step === 1);
    await act(blue, 'protect', 'Ahri');
    expect((await moved).resetVotes).toEqual({ blue: false, red: false });
    expect(await vote(blue, true)).toEqual({ ok: true, status: 'pending' }); // red's old vote no longer counts
  });

  it('spectators cannot vote; a lone player can reset before a rival joins', async () => {
    const { roomId } = await setup();
    const spec = await client();
    await join(spec, roomId);
    expect(await vote(spec, true)).toEqual({ ok: false, reason: 'Los espectadores no pueden votar.' });

    const solo = await client();
    await create(solo);
    await act(solo, 'protect', 'Ahri');
    expect(await vote(solo, true)).toEqual({ ok: true, status: 'reset' });
  });
});

describe('allowed origins', () => {
  it('rejects websocket connections from other origins when CLIENT_ORIGIN is set', async () => {
    const strict = createDraftServer({ origins: ['https://ok.example'] });
    await new Promise<void>((r) => strict.http.listen(0, r));
    const port = (strict.http.address() as AddressInfo).port;
    const tryConnect = (origin: string) =>
      new Promise<boolean>((resolve) => {
        const c = connect(`http://localhost:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { origin } });
        c.on('connect', () => (c.disconnect(), resolve(true)));
        c.on('connect_error', () => (c.disconnect(), resolve(false)));
      });
    expect(await tryConnect('https://ok.example')).toBe(true);
    expect(await tryConnect('https://evil.example')).toBe(false);
    await strict.close();
  });
});

describe('RoomStore.purge', () => {
  it('removes only idle rooms with nobody connected', () => {
    let now = 0;
    const store = new RoomStore(() => now);
    const { room: idle } = store.create('blue', 'A');
    const { room: busy } = store.create('red', 'B');
    busy.connections.red = 1;
    now = 10_000;
    expect(store.purge(5_000)).toBe(1);
    expect(store.get(idle.id)).toBeUndefined();
    expect(store.get(busy.id)).toBe(busy);
  });
});
