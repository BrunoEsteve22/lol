import { useConnection } from '../state/useConnection';

const TEXT = {
  connecting: 'Conectando…',
  waking: 'Despertando servidor… (puede tardar ~1 min)',
  connected: 'En línea',
  offline: 'Sin conexión — reintentando…',
};

export function ConnectionBadge() {
  const status = useConnection();
  return (
    <span className={`conn conn--${status}`} role="status">
      <i />
      {TEXT[status]}
    </span>
  );
}
