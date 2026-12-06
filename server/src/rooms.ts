import { randomInt, randomUUID } from 'node:crypto';
import {
  applyDraftAction,
  createInitialDraft,
  getStep,
  MAX_NAME_LENGTH,
  otherTeam,
  ROOM_ID_LENGTH,
  TEAMS,
  validate,
  type Ack,
  type DraftAction,
  type DraftState,
  type LogEntry,
  type ResetVoteResult,
  type RoomView,
  type Seat,
  type Team,
} from '@draft/shared';

export interface Room {
  id: string;
  draft: DraftState;
  log: LogEntry[];
  names: Record<Team, string>;
  tokens: Record<Team, string | null>;
  /** Number of open connections per seat (a player may have several tabs). */
  connections: Record<Team, number>;
  hover: Record<Team, string | null>;
  resetVotes: Record<Team, boolean>;
  nextLogId: number;
  lastActivity: number;
}

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const DEFAULT_NAMES: Record<Team, string> = { blue: 'Blue Side', red: 'Red Side' };

export const cleanName = (name: unknown, fallback: string) =>
  typeof name === 'string' && name.trim() ? name.trim().slice(0, MAX_NAME_LENGTH) : fallback;

export const isTeam = (v: unknown): v is Team => v === 'blue' || v === 'red';

export class RoomStore {
  private rooms = new Map<string, Room>();

  constructor(private now: () => number = Date.now) {}

  get size() {
    return this.rooms.size;
  }

  get(id: unknown): Room | undefined {
    return typeof id === 'string' ? this.rooms.get(id.trim().toUpperCase()) : undefined;
  }

  create(side: Team, teamName: unknown): { room: Room; token: string } {
    let id: string;
    do {
      id = Array.from({ length: ROOM_ID_LENGTH }, () => ID_ALPHABET[randomInt(ID_ALPHABET.length)]).join('');
    } while (this.rooms.has(id));
    const token = randomUUID();
    const room: Room = {
      id,
      draft: createInitialDraft(),
      log: [],
      names: { ...DEFAULT_NAMES, [side]: cleanName(teamName, DEFAULT_NAMES[side]) },
      tokens: { blue: null, red: null, [side]: token },
      connections: { blue: 0, red: 0 },
      hover: { blue: null, red: null },
      resetVotes: { blue: false, red: false },
      nextLogId: 1,
      lastActivity: this.now(),
    };
    this.rooms.set(id, room);
    return { room, token };
  }

  /** Reclaims a seat by token, else takes a free seat, else joins as spectator. */
  join(room: Room, token: unknown): { seat: Seat; token: string | null } {
    this.touch(room);
    const owned = TEAMS.find((t) => typeof token === 'string' && room.tokens[t] === token);
    if (owned) return { seat: owned, token: token as string };
    const free = TEAMS.find((t) => room.tokens[t] === null);
    if (free) {
      const fresh = randomUUID();
      room.tokens[free] = fresh;
      return { seat: free, token: fresh };
    }
    return { seat: 'spectator', token: null };
  }

  /** Gives `side` to a new owner when nobody is connected on it; the old token stops working. */
  claim(room: Room, side: Team): { ok: true; token: string } | { ok: false; reason: string } {
    if (room.connections[side] > 0) return { ok: false, reason: 'Ese lado está ocupado por un jugador conectado.' };
    const token = randomUUID();
    room.tokens[side] = token;
    this.touch(room);
    return { ok: true, token };
  }

  act(room: Room, seat: Seat, action: DraftAction): Ack {
    if (seat === 'spectator') return { ok: false, reason: 'Los espectadores no pueden actuar.' };
    if (!action || typeof action !== 'object') return { ok: false, reason: 'Acción inválida.' };
    const result = validate(room.draft, action, seat);
    if (!result.ok) return result;
    const step = getStep(room.draft.step)!;
    room.draft = applyDraftAction(room.draft, action);
    room.log.push({ id: room.nextLogId++, team: seat, step: step.index, kind: step.type, championId: action.championId });
    room.hover[seat] = null;
    room.resetVotes = { blue: false, red: false }; // a proposal is about the draft as it was
    this.touch(room);
    return { ok: true };
  }

  /**
   * Records a reset vote. The draft resets only when both teams vote yes
   * (or when the other side has no player yet, since nobody can object).
   * A "no" from either team cancels the proposal.
   */
  voteReset(room: Room, seat: Seat, vote: boolean): Ack<ResetVoteResult> {
    if (seat === 'spectator') return { ok: false, reason: 'Los espectadores no pueden votar.' };
    this.touch(room);
    if (!vote) {
      room.resetVotes = { blue: false, red: false };
      return { ok: true, status: 'cancelled' };
    }
    room.resetVotes[seat] = true;
    const rival = otherTeam(seat);
    if (room.resetVotes[rival] || room.tokens[rival] === null) {
      this.reset(room);
      return { ok: true, status: 'reset' };
    }
    return { ok: true, status: 'pending' };
  }

  reset(room: Room) {
    room.draft = createInitialDraft();
    room.log = [];
    room.hover = { blue: null, red: null };
    room.resetVotes = { blue: false, red: false };
    this.touch(room);
  }

  touch(room: Room) {
    room.lastActivity = this.now();
  }

  /** Removes rooms idle for longer than maxIdleMs. Returns how many were removed. */
  purge(maxIdleMs: number): number {
    const limit = this.now() - maxIdleMs;
    let removed = 0;
    for (const [id, room] of this.rooms) {
      const online = room.connections.blue + room.connections.red > 0;
      if (!online && room.lastActivity < limit) {
        this.rooms.delete(id);
        removed++;
      }
    }
    return removed;
  }
}

export function toView(room: Room): RoomView {
  return {
    id: room.id,
    draft: room.draft,
    log: room.log,
    names: room.names,
    seats: {
      blue: { taken: room.tokens.blue !== null, online: room.connections.blue > 0 },
      red: { taken: room.tokens.red !== null, online: room.connections.red > 0 },
    },
    hover: room.hover,
    resetVotes: room.resetVotes,
  };
}
