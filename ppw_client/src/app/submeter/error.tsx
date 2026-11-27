'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';

export default function SubmeterError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.withScope((scope) => {
      scope.setLevel('error');
      scope.setTags({
        boundary: 'route-error-submeter',
        modulo: 'submissao-manuscrito',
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
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl shadow-md p-8">
        <span className="inline-block text-xs font-semibold uppercase tracking-wider text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full mb-3">
          Falha na Submissão de Manuscrito
        </span>
        <h1 className="text-xl font-bold text-gray-900 mb-2">
          Não foi possível processar a submissão do artigo
        </h1>
        <p className="text-sm text-gray-600 mb-4">
          Houve um erro ao carregar o formulário ou validar os arquivos PDF do sistema{' '}
          <em>Double-Blind Review</em>. O incidente foi registrado no GlitchTip para análise.
        </p>
        <div className="bg-gray-100 border border-gray-200 rounded-lg p-3 text-xs font-mono text-red-700 mb-5">
          {error.message}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-black hover:bg-gray-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Tentar Novamente
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-sm font-medium transition-colors"
          >
            Voltar ao Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
