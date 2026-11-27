import Link from 'next/link';
import PainelDisparadoresClient from './PainelDisparadoresClient';

export const dynamic = 'force-dynamic';

export default async function ResilienciaPage({
  searchParams,
}: {
  searchParams: Promise<{ falha?: string }>;
}) {
  const params = await searchParams;

  if (params?.falha === 'banco-dados') {
    await new Promise((resolve) => setTimeout(resolve, 120));
    throw new Error(
      'DatabaseConnectionError [P1001]: Simulação de queda do PostgreSQL ao buscar fila de artigos científicos e trilha AuditLog no Server Component.',
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-gray-700 bg-gray-200 px-2.5 py-1 rounded-full mb-2">
              Observabilidade &amp; Tolerância a Falhas
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
              Painel de Resiliência e Telemetria (GlitchTip)
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Disparadores intencionais baseados nas regras do PeerViewRev para validar{' '}
              <code className="bg-gray-200/70 px-1 rounded">error.tsx</code>,{' '}
              <code className="bg-gray-200/70 px-1 rounded">global-error.tsx</code> e captura no
              GlitchTip.
            </p>
          </div>

          <Link
            href="/"
            className="px-4 py-2 rounded-lg bg-white hover:bg-gray-100 border border-gray-300 text-sm font-medium text-gray-800 shrink-0 text-center"
          >
            Voltar ao Dashboard
          </Link>
        </div>

        <PainelDisparadoresClient />
      </div>
    </div>
  );
}
