'use client';

import { useState } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';
import { useProfile } from '../../contexts/ProfileContext';
import { isValidDsn } from '../../lib/telemetry';
import { simularFalhaServerActionSanitizacaoPdf } from './actions';

export default function PainelDisparadoresClient() {
  const { forcarColapsoGlobal, role } = useProfile();
  const [falhaRenderClient, setFalhaRenderClient] = useState(false);
  const [eventoManualId, setEventoManualId] = useState<string | null>(null);

  if (falhaRenderClient) {
    throw new Error(
      'Falha ao processar formulário no client: erro ao validar anonimização Double-Blind e conflito institucional do manuscrito.',
    );
  }

  const dsnConfigurada = isValidDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

  const dispararEventoComMetadadosExtras = () => {
    const id = Sentry.withScope((scope) => {
      scope.setLevel('error');
      scope.setTags({
        modulo: 'revisao-artigos-cientificos',
        cenario: 'conflito-concorrencia-audit-log',
        perfil_usuario: role,
      });
      scope.setExtras({
        artigoId: 'artigo-demo-acid-01',
        estadoTentado: 'ACEITO',
        versaoEsperada: 2,
        regraViolada: 'OptimisticLocking / AuditLog Imutável',
      });
      return Sentry.captureException(
        new Error(
          'OptimisticLockError: Conflito simultâneo ao decidir veredito editorial e gravar AuditLog no PeerViewRev.',
        ),
      );
    });
    setEventoManualId(id);
  };

  return (
    <div className="space-y-6">
      <div
        className={`rounded-xl border p-4 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
          dsnConfigurada
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        <div>
          <p className="font-semibold">
            {dsnConfigurada
              ? 'Telemetria GlitchTip / Sentry ativa neste ambiente'
              : 'DSN do GlitchTip ainda não configurada em ppw_client/.env.local'}
          </p>
          <p className="text-xs opacity-90 mt-0.5">
            {dsnConfigurada
              ? 'Os erros disparados abaixo serão capturados pelos Error Boundaries e enviados para o GlitchTip.'
              : 'Os Error Boundaries (error.tsx / global-error.tsx) funcionam normalmente; preencha NEXT_PUBLIC_SENTRY_DSN para enviar ao container GlitchTip.'}
          </p>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded bg-white/80 border border-current/20 shrink-0">
          env: {process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || 'development'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-3">
              Cenário 1 • Renderização Client-side
            </span>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Erro no Formulário de Submissão (error.tsx + reset)
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              Força uma exceção síncrona durante a renderização React no navegador, acionando{' '}
              <code className="bg-gray-100 px-1 rounded">src/app/resiliencia/error.tsx</code> e
              permitindo recuperação via <code className="bg-gray-100 px-1 rounded">reset()</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFalhaRenderClient(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Disparar Erro de Renderização Client
          </button>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full mb-3">
              Cenário 2 • Server Component Assíncrono
            </span>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Simulação de Queda de Banco antes da Renderização
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              Navega para <code className="bg-gray-100 px-1 rounded">?falha=banco-dados</code>,
              fazendo o Server Component assíncrono lançar exceção de conexão PostgreSQL antes de
              renderizar a página.
            </p>
          </div>
          <Link
            href="/resiliencia?falha=banco-dados"
            className="w-full text-center py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors"
          >
            Simular Queda de Banco (Server Component)
          </Link>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full mb-3">
              Cenário 3 • Server Action Assíncrona
            </span>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Falha na Sanitização de Metadados PDF (Double-Blind)
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              Executa uma Server Action assíncrona no servidor Next.js que falha ao processar um PDF
              corrompido, capturada por <code className="bg-gray-100 px-1 rounded">onRequestError</code>{' '}
              e pelo <code className="bg-gray-100 px-1 rounded">error.tsx</code>.
            </p>
          </div>
          <form action={simularFalhaServerActionSanitizacaoPdf}>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Disparar Falha em Server Action
            </button>
          </form>
        </div>

        <div className="bg-white border border-red-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full mb-3">
              Cenário 4 • Colapso no Root Layout
            </span>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              Exceção Global Crítica (global-error.tsx)
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              Lança um erro dentro do <code className="bg-gray-100 px-1 rounded">ProfileProvider</code>{' '}
              no <code className="bg-gray-100 px-1 rounded">app/layout.tsx</code>, ativando o{' '}
              <code className="bg-gray-100 px-1 rounded">global-error.tsx</code> com tags{' '}
              <code className="bg-gray-100 px-1 rounded">&lt;html&gt;</code> e{' '}
              <code className="bg-gray-100 px-1 rounded">&lt;body&gt;</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={forcarColapsoGlobal}
            className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Simular Colapso Global (global-error.tsx)
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-gray-900">
            Envio Direto com Metadados de Negócio (sem quebrar a UI)
          </h3>
          <p className="text-xs text-gray-600 mt-0.5">
            Envia um erro controlado de conflito de <em>AuditLog / Optimistic Lock</em> com tags e
            extras customizados para validar no painel do GlitchTip.
          </p>
          {eventoManualId && (
            <p className="text-xs font-mono text-emerald-700 mt-1.5">
              Evento enviado ao SDK Sentry/GlitchTip! ID: {eventoManualId}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dispararEventoComMetadadosExtras}
          className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-black text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          Enviar Evento com Extras
        </button>
      </div>
    </div>
  );
}
