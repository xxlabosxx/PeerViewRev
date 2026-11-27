'use server';

import * as Sentry from '@sentry/nextjs';

export async function simularFalhaServerActionSanitizacaoPdf(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 100));

  Sentry.setTags({
    acao: 'server-action-sanitizar-pdf',
    modulo: 'double-blind-review',
    sistema: 'PeerViewRev',
  });
  Sentry.setExtra('etapa', 'pdf-lib-metadata-strip');

  throw new Error(
    'PdfSanitizerServerError: Falha assíncrona na Server Action ao limpar metadados de autoria (Double-Blind) do manuscrito PDF corrompido.',
  );
}
