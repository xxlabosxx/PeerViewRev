import * as Sentry from '@sentry/nextjs';

export function isValidDsn(dsn?: string | null): dsn is string {
  if (!dsn) return false;
  const trimmed = dsn.trim();
  if (!trimmed) return false;
  if (trimmed.includes('PUBLIC_KEY_AQUI')) return false;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://');
}

export interface ContextoTelemetriaOpcoes {
  boundary: string;
  modulo: string;
  nivel?: 'error' | 'fatal' | 'warning';
  detalhesExtras?: Record<string, unknown>;
}

export function capturarErroComContexto(
  error: Error & { digest?: string },
  opcoes: ContextoTelemetriaOpcoes,
): string {
  let role = 'DESCONHECIDO';
  let instituicao = 'Não informada';
  let rota = 'server-side';

  if (typeof window !== 'undefined') {
    role = window.localStorage.getItem('@App:role') || 'NEUTRO';
    instituicao = window.localStorage.getItem('@App:instituicao') || 'Não informada';
    rota = `${window.location.pathname}${window.location.search}`;
  }

  return Sentry.withScope((scope) => {
    scope.setLevel(opcoes.nivel ?? 'error');
    scope.setTags({
      boundary: opcoes.boundary,
      modulo: opcoes.modulo,
      sistema: 'PeerViewRev',
      perfil_usuario: role,
    });
    scope.setExtras({
      digest: error.digest ?? 'N/A',
      rota,
      instituicao,
      timestamp: new Date().toISOString(),
      ...(opcoes.detalhesExtras ?? {}),
    });

    return Sentry.captureException(error);
  });
}
