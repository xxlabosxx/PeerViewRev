export interface RevisorAtribuidoSummaryReadDto {
  id: string;
  nome: string;
  instituicao?: string;
  jaAvaliou: boolean;
}

/**
 * Read Model enxuto e achatado para listagem (cards do Dashboard no Next.js).
 * Traz joins de nomes resolvidos e contadores pré-calculados, sem carregar
 * coleções completas de pareceres textuais ou logs de auditoria.
 */
export interface ArtigoSummaryReadDto {
  id: string;
  titulo: string;
  resumo: string;
  status: string;
  versao: number;
  nomeArquivoManuscrito: string;
  urlManuscrito: string;
  nomeArquivoIdentificado?: string;
  urlManuscritoIdentificado?: string;
  autorId: string;
  autorNome: string;
  autorInstituicao?: string;
  editorId?: string;
  editorNome?: string;
  blindReviewAtivo: boolean;
  totalRevisores: number;
  totalRevisoes: number;
  mediaNotas: number | null;
  totalEventosAuditoria: number;
  jaAvaliadoPeloUsuario: boolean;
  prontoParaDecisaoEditorial: boolean;
  revisoresIds: string[];
  revisoresAtribuidos: RevisorAtribuidoSummaryReadDto[];
}

export interface RevisaoReadDto {
  id: string;
  revisorId: string;
  revisorNome: string;
  artigoId: string;
  nota: number;
  comentarios: string;
  estaAprovado: boolean;
}

export interface AuditLogReadDto {
  id: string;
  artigoId: string;
  estadoAnterior: string | null;
  novoEstado: string;
  autorId: string;
  autorNome: string;
  justificativa?: string;
  timestamp: string;
}

/**
 * Read Model detalhado exclusivo para visualização individual e edição no Next.js,
 * incluindo pareceres sanitizados por papel (Double-Blind) e trilha de auditoria.
 */
export interface ArtigoDetailReadDto {
  id: string;
  titulo: string;
  resumo: string;
  status: string;
  versao: number;
  nomeArquivoManuscrito: string;
  urlManuscrito: string;
  nomeArquivoIdentificado?: string;
  urlManuscritoIdentificado?: string;
  autorId: string;
  autorNome: string;
  autorInstituicao?: string;
  editorId?: string;
  editorNome?: string;
  blindReviewAtivo: boolean;
  totalRevisores: number;
  totalRevisoes: number;
  mediaNotas: number | null;
  revisoresIds: string[];
  revisoresAtribuidos: RevisorAtribuidoSummaryReadDto[];
  revisoes: RevisaoReadDto[];
  historicoAuditoria: AuditLogReadDto[];
}
