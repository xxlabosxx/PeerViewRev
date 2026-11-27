'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.withScope((scope) => {
      scope.setLevel('fatal');
      scope.setTags({
        boundary: 'global-error-root',
        modulo: 'root-layout',
        sistema: 'PeerViewRev',
      });
      scope.setExtras({
        digest: error.digest ?? 'N/A',
        timestamp: new Date().toISOString(),
      });
      Sentry.captureException(error);
    });
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          backgroundColor: '#0f172a',
          color: '#f8fafc',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '36rem',
            width: '100%',
            backgroundColor: '#1e293b',
            border: '1px solid #ef4444',
            borderRadius: '1rem',
            padding: '2rem',
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.45)',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: '#fecaca',
              backgroundColor: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              padding: '0.25rem 0.65rem',
              borderRadius: '9999px',
              marginBottom: '0.85rem',
            }}
          >
            Falha Crítica Global (global-error.tsx)
          </span>

          <h1 style={{ fontSize: '1.35rem', fontWeight: 700, margin: '0 0 0.65rem 0' }}>
            Colapso Estrutural na Plataforma PeerViewRev
          </h1>

          <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: 1.55, margin: '0 0 1rem 0' }}>
            Uma exceção não capturada atingiu o layout raiz da aplicação de revisão por pares
            científicos. O erro crítico foi reportado ao GlitchTip para diagnóstico imediato.
          </p>

          <pre
            style={{
              backgroundColor: '#020617',
              color: '#fca5a5',
              padding: '0.9rem',
              borderRadius: '0.65rem',
              fontSize: '0.78rem',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              margin: '0 0 1.25rem 0',
            }}
          >
            {error.message || 'Erro crítico desconhecido no layout raiz.'}
            {error.digest ? `\nDigest: ${error.digest}` : ''}
          </pre>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                backgroundColor: '#ef4444',
                color: '#ffffff',
                border: 'none',
                borderRadius: '0.5rem',
                padding: '0.65rem 1.15rem',
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Recuperar Aplicação (reset)
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.assign('/');
                }
              }}
              style={{
                backgroundColor: 'transparent',
                color: '#e2e8f0',
                border: '1px solid #475569',
                borderRadius: '0.5rem',
                padding: '0.65rem 1.15rem',
                fontSize: '0.875rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Recarregar Início
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
