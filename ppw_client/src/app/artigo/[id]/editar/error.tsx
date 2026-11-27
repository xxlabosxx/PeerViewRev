'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';

export default function EditarArtigoError({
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
        boundary: 'route-error-editar-artigo',
        modulo: 'edicao-manuscrito',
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
          Falha na Edição do Artigo
        </span>
        <h1 className="text-xl font-bold text-gray-900 mb-2">
          Erro ao carregar ou atualizar o manuscrito científico
        </h1>
        <p className="text-sm text-gray-600 mb-4">
          Não foi possível concluir a edição do artigo mantendo as restrições da máquina de
          estados. O erro foi enviado ao painel do GlitchTip.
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
