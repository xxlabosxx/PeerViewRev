'use client';

import { startTransition, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import * as Sentry from '@sentry/nextjs';

export default function ResilienciaError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [eventId, setEventId] = useState<string | null>(null);

  useEffect(() => {
    const role =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('@App:role') || 'NEUTRO'
        : 'NEUTRO';
    const instituicao =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('@App:instituicao') || 'Não informada'
        : 'Não informada';

    const capturedId = Sentry.withScope((scope) => {
      scope.setLevel('error');
      scope.setTags({
        boundary: 'route-error-resiliencia',
        tema: 'revisao-artigos-cientificos',
        sistema: 'PeerViewRev',
        perfil_usuario: role,
      });
      scope.setExtras({
        digest: error.digest ?? 'N/A',
        rota: `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`,
        instituicao,
        timestamp: new Date().toISOString(),
      });
      return Sentry.captureException(error);
    });

    const timer = setTimeout(() => {
      setEventId(capturedId);
    }, 0);
    return () => clearTimeout(timer);
  }, [error, pathname, searchParams]);

  const handleReset = () => {
    const temFalhaNaUrl = Boolean(searchParams.get('falha'));
    if (temFalhaNaUrl) {
      startTransition(() => {
        router.replace('/resiliencia');
        router.refresh();
        reset();
      });
      return;
    }

    reset();
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white border border-red-200 rounded-2xl shadow-lg p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-bold text-xl shrink-0">
            !
          </div>
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full mb-1">
              Error Boundary de Rota (error.tsx)
            </span>
            <h1 className="text-xl font-bold text-gray-900">
              Interrupção no Processamento Editorial
            </h1>
          </div>
        </div>

        <p className="text-sm text-gray-600 leading-relaxed mb-4">
          Ocorreu uma falha inesperada durante a operação do fluxo de submissão/revisão por
          pares científicos. Sua sessão permanece preservada e a exceção foi encaminhada
          automaticamente para telemetria no <strong>GlitchTip</strong>.
        </p>

        <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono mb-5 space-y-1.5 overflow-x-auto">
          <p className="text-red-300 font-semibold">
            {error.name || 'Error'}: {error.message}
          </p>
          {error.digest && (
            <p className="text-slate-400">
              Digest Next.js: <span className="text-amber-300">{error.digest}</span>
            </p>
          )}
          <p className="text-emerald-400">
            GlitchTip / Sentry: evento capturado via Sentry.captureException(error)
            {eventId ? ` (ID: ${eventId})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="px-5 py-2.5 rounded-lg bg-black hover:bg-gray-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Tentar Novamente (reset)
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-lg bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-sm font-medium transition-colors"
          >
            Voltar ao Dashboard de Artigos
          </Link>
        </div>
      </div>
    </div>
  );
}
