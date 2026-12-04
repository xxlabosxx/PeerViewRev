export interface RevisaoReadRecord {
  id: string;
  artigoId: string;
  revisorId: string;
  nota: number;
  comentarios: string;
  estaAprovado: boolean;
}

export interface AuditLogReadRecord {
  id: string;
  artigoId: string;
  estadoAnterior: string | null;
  novoEstado: string;
  autorId: string;
  justificativa?: string;
  timestamp: Date;
}

/**
 * Estrutura pura de leitura retornada pelos adaptadores de consulta (InMemory / Prisma),
 * livre de entidades de domínio e sem execução de invariantes de escrita.
 */
export interface ArtigoReadRecord {
  id: string;
  titulo: string;
  resumo: string;
  status: string;
  versao: number;
  autorId: string;
  editorId?: string;
  nomeArquivoManuscrito: string;
  urlManuscrito: string;
  nomeArquivoIdentificado?: string;
  urlManuscritoIdentificado?: string;
  revisoresIds: string[];
  revisoes: RevisaoReadRecord[];
  historicoAuditoria: AuditLogReadRecord[];
}

export const ARTIGO_READ_REPOSITORY = 'ARTIGO_READ_REPOSITORY';

export interface ArtigoReadRepository {
  buscarPorId(id: string): Promise<ArtigoReadRecord | null>;
  buscarTodos(): Promise<ArtigoReadRecord[]>;
}
