import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, JoinResult, ServerToClientEvents, Team } from '@draft/shared';

export type DraftSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/** One shared connection for the whole app. */
export const socket: DraftSocket = io(SERVER_URL, {
  transports: ['websocket', 'polling'],
  reconnectionDelayMax: 4000,
});

const tokenKey = (roomId: string) => `lol-draft:token:${roomId}`;
export const getToken = (roomId: string) => localStorage.getItem(tokenKey(roomId));
export const saveToken = (roomId: string, token: string | null) => {
  if (token) localStorage.setItem(tokenKey(roomId), token);
};

/** Emits with an acknowledgement and a timeout (the free server may be waking up). */
export function request<T extends object>(
  emit: (ack: (r: Ack<T>) => void) => void,
  timeoutMs = 60000,
): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, reason: 'El servidor no respondió. Intenta de nuevo.' }), timeoutMs);
    emit((r) => {
      clearTimeout(timer);
      resolve(r);
    });
  });
}

export const createRoom = (side: Team, teamName: string) =>
  request<JoinResult>((ack) => socket.emit('room:create', { side, teamName }, ack));

export const joinRoom = (roomId: string) =>
  request<JoinResult>((ack) => socket.emit('room:join', { roomId, token: getToken(roomId) }, ack));
