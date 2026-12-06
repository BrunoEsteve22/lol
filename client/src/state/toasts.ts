import { useSyncExternalStore } from 'react';
import type { NoticeTone } from '@draft/shared';

export interface Toast {
  id: number;
  message: string;
  tone: NoticeTone;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Shows a short-lived notification anywhere in the app. */
export function notify(message: string, tone: NoticeTone = 'info') {
  const id = nextId++;
  toasts = [...toasts.slice(-3), { id, message, tone }];
  emit();
  window.setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, 2600);
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toasts,
  );
}
