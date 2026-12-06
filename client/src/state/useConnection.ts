import { useEffect, useState } from 'react';
import { socket } from '../net/socket';

export type ConnectionStatus = 'connecting' | 'waking' | 'connected' | 'offline';

/** Tracks the socket connection; "waking" after a few seconds without connecting (free-tier cold start). */
export function useConnection(): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>(socket.connected ? 'connected' : 'connecting');

  useEffect(() => {
    let wakeTimer: number | undefined;
    const armWake = () => {
      window.clearTimeout(wakeTimer);
      wakeTimer = window.setTimeout(() => !socket.connected && setStatus('waking'), 3500);
    };
    const onConnect = () => {
      window.clearTimeout(wakeTimer);
      setStatus('connected');
    };
    const onDisconnect = () => {
      setStatus('offline');
      armWake();
    };
    if (!socket.connected) armWake();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', armWake);
    return () => {
      window.clearTimeout(wakeTimer);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', armWake);
    };
  }, []);

  return status;
}
