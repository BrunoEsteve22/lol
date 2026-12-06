import { createServer, type Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { getStep, type ClientToServerEvents, type Seat, type ServerToClientEvents } from '@draft/shared';
import { cleanName, isTeam, RoomStore, toView, type Room } from './rooms';

interface SocketData {
  roomId: string | null;
  seat: Seat;
}

type DraftSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type DraftIo = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface DraftServerOptions {
  /** Allowed browser origins (CORS). Empty → any origin. */
  origins?: string[];
  maxIdleMs?: number;
}

export function createDraftServer({ origins = [], maxIdleMs = 6 * 60 * 60 * 1000 }: DraftServerOptions = {}) {
  const store = new RoomStore();

  const http: HttpServer = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, rooms: store.size }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('LoL Online Draft server');
  });

  const io: DraftIo = new Server(http, {
    cors: { origin: origins.length ? origins : true },
    // CORS headers don't cover raw WebSocket upgrades, so check the Origin header for every transport.
    allowRequest: (req, cb) => cb(null, !origins.length || origins.includes(req.headers.origin ?? '')),
    pingInterval: 20000,
  });

  const broadcast = (room: Room) => io.to(room.id).emit('room:state', toView(room));

  const leaveCurrent = (socket: DraftSocket) => {
    const { roomId, seat } = socket.data;
    if (!roomId) return;
    socket.leave(roomId);
    const room = store.get(roomId);
    socket.data.roomId = null;
    if (!room) return;
    if (seat !== 'spectator') {
      room.connections[seat] = Math.max(0, room.connections[seat] - 1);
      if (room.connections[seat] === 0) room.hover[seat] = null;
    }
    broadcast(room);
  };

  const enter = (socket: DraftSocket, room: Room, seat: Seat) => {
    leaveCurrent(socket);
    socket.data.roomId = room.id;
    socket.data.seat = seat;
    socket.join(room.id);
    if (seat !== 'spectator') room.connections[seat]++;
    broadcast(room);
  };

  const currentRoom = (socket: DraftSocket) => store.get(socket.data.roomId);

  io.on('connection', (socket: DraftSocket) => {
    socket.data.roomId = null;
    socket.data.seat = 'spectator';
    const safeAck = <T>(ack: unknown): ((r: T) => void) => (typeof ack === 'function' ? (ack as (r: T) => void) : () => {});

    socket.on('room:create', (p, ack) => {
      const reply = safeAck(ack);
      if (!isTeam(p?.side)) return reply({ ok: false, reason: 'Elige un lado válido.' });
      const { room, token } = store.create(p.side, p.teamName);
      enter(socket, room, p.side);
      reply({ ok: true, roomId: room.id, seat: p.side, token });
    });

    socket.on('room:join', (p, ack) => {
      const reply = safeAck(ack);
      const room = store.get(p?.roomId);
      if (!room) return reply({ ok: false, reason: 'La sala no existe o expiró.' });
      // A connection that already holds a seat here keeps it (duplicate/racing joins).
      const held = socket.data.roomId === room.id ? socket.data.seat : 'spectator';
      if (held !== 'spectator' && room.tokens[held]) {
        return reply({ ok: true, roomId: room.id, seat: held, token: room.tokens[held] });
      }
      const { seat, token } = store.join(room, p?.token);
      enter(socket, room, seat);
      reply({ ok: true, roomId: room.id, seat, token });
      if (seat !== 'spectator') {
        socket.to(room.id).emit('room:notice', { message: `${room.names[seat]} se conectó`, tone: seat });
      }
    });

    socket.on('seat:claim', (p, ack) => {
      const reply = safeAck(ack);
      const room = currentRoom(socket);
      if (!room) return reply({ ok: false, reason: 'No estás en una sala.' });
      if (!isTeam(p?.side)) return reply({ ok: false, reason: 'Elige un lado válido.' });
      // Only spectators may claim, so one player can never control both teams.
      if (socket.data.seat !== 'spectator') return reply({ ok: false, reason: 'Ya juegas en esta sala.' });
      const result = store.claim(room, p.side);
      if (!result.ok) return reply(result);
      enter(socket, room, p.side);
      reply({ ok: true, roomId: room.id, seat: p.side, token: result.token });
      socket.to(room.id).emit('room:notice', { message: `${room.names[p.side]} se conectó desde otro dispositivo`, tone: p.side });
    });

    socket.on('draft:action', (p, ack) => {
      const reply = safeAck(ack);
      const room = currentRoom(socket);
      if (!room) return reply({ ok: false, reason: 'No estás en una sala.' });
      // Clients announce applied actions from the log (they know champion display names).
      const result = store.act(room, socket.data.seat, p?.action);
      reply(result);
      if (result.ok) broadcast(room);
    });

    socket.on('draft:hover', (p) => {
      const room = currentRoom(socket);
      const seat = socket.data.seat;
      if (!room || seat === 'spectator' || getStep(room.draft.step)?.team !== seat) return;
      const id = typeof p?.championId === 'string' ? p.championId.slice(0, 40) : null;
      if (room.hover[seat] === id) return;
      room.hover[seat] = id;
      broadcast(room);
    });

    socket.on('team:rename', (p) => {
      const room = currentRoom(socket);
      const seat = socket.data.seat;
      if (!room || seat === 'spectator') return;
      room.names[seat] = cleanName(p?.name, room.names[seat]);
      store.touch(room);
      broadcast(room);
    });

    socket.on('room:resetVote', (p, ack) => {
      const reply = safeAck(ack);
      const room = currentRoom(socket);
      const seat = socket.data.seat;
      if (!room) return reply({ ok: false, reason: 'No estás en una sala.' });
      const hadProposal = room.resetVotes.blue || room.resetVotes.red;
      const result = store.voteReset(room, seat, p?.vote === true);
      reply(result);
      if (!result.ok || seat === 'spectator') return;
      broadcast(room);
      const name = room.names[seat];
      const message =
        result.status === 'reset'
          ? 'Draft reiniciado por votación de ambos equipos'
          : result.status === 'pending'
            ? `${name} propone reiniciar el draft`
            : hadProposal
              ? `${name} canceló/rechazó el reinicio`
              : null;
      if (message) io.to(room.id).emit('room:notice', { message, tone: result.status === 'reset' ? 'info' : 'gold' });
    });

    socket.on('disconnect', () => leaveCurrent(socket));
  });

  const purgeTimer = setInterval(() => store.purge(maxIdleMs), 15 * 60 * 1000);
  purgeTimer.unref();

  return {
    http,
    io,
    store,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(purgeTimer);
        io.close(() => resolve());
      }),
  };
}
