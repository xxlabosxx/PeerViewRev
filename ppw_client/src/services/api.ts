export const API_URL = 'http://localhost:3000';

// ============================================================================
// Read Models (Contratos exclusivos de Leitura / Projeção — Queries)
// ============================================================================

export interface RevisorAtribuidoSummaryReadDto {
  id: string;
  nome: string;
  instituicao?: string;
  jaAvaliou: boolean;
}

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

export interface ArtigoDetailReadDto extends Omit<ArtigoSummaryReadDto, 'totalEventosAuditoria' | 'jaAvaliadoPeloUsuario' | 'prontoParaDecisaoEditorial'> {
  revisoes: RevisaoReadDto[];
  historicoAuditoria: AuditLogReadDto[];
}

export interface UsuarioItem {
  id: string;
  nome: string;
  email: string;
  instituicao: string;
  papel: 'AUTOR' | 'EDITOR' | 'REVISOR';
}

// ============================================================================
// Command Contracts (Contratos exclusivos de Escrita — Commands)
// ============================================================================

export interface CommandResourceCreatedResult {
  id: string;
}

export interface SubmeterArtigoCommandInput {
  titulo: string;
  resumo: string;
  autorId: string;
  nomeArquivoManuscrito: string;
  urlManuscrito: string;
  nomeArquivoIdentificado?: string;
  urlManuscritoIdentificado?: string;
}

export interface AtualizarManuscritoCommandInput {
  titulo: string;
  resumo: string;
  nomeArquivoManuscrito?: string;
  urlManuscrito?: string;
  nomeArquivoIdentificado?: string;
  urlManuscritoIdentificado?: string;
}

export interface SubmeterParecerRevisaoCommandInput {
  artigoId: string;
  revisorId: string;
  nota: number;
  comentarios: string;
  estaAprovado: boolean;
}

function getViewerHeaders(viewer?: { userId?: string; role?: string }): Record<string, string> {
  const headers: Record<string, string> = {};
  const userId =
    viewer?.userId ??
    (typeof window !== 'undefined' ? localStorage.getItem('@App:userId') || '' : '');
  const role =
    viewer?.role ??
    (typeof window !== 'undefined' ? localStorage.getItem('@App:role') || '' : '');

  if (userId) headers['x-user-id'] = userId;
  if (role) headers['x-user-role'] = role;
  return headers;
}

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  const errorData = await response.json().catch(() => ({}));
  if (Array.isArray(errorData.message)) {
    return errorData.message.join(', ');
  }
  return errorData.message || fallback;
}

export const api = {
  // --------------------------------------------------------------------------
  // Queries (Side-effect free — retornam DTOs de Projeção)
  // --------------------------------------------------------------------------

  listArtigosSummary: async (viewer?: {
    userId?: string;
    role?: string;
  }): Promise<ArtigoSummaryReadDto[]> => {
    const response = await fetch(`${API_URL}/submissoes/artigos`, {
      cache: 'no-store',
      headers: getViewerHeaders(viewer),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao listar resumo de artigos'));
    }
    return response.json();
  },

  getArtigoById: async (
    id: string,
    viewer?: { userId?: string; role?: string },
  ): Promise<ArtigoDetailReadDto> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${id}`, {
      cache: 'no-store',
      headers: getViewerHeaders(viewer),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao buscar detalhes do artigo'));
    }
    return response.json();
  },

  // --------------------------------------------------------------------------
  // Commands (Alteração de estado — retornam apenas { id } ou void)
  // --------------------------------------------------------------------------

  uploadPdf: async (
    file: File,
    tipo: 'anonimizado' | 'identificado',
  ): Promise<{ nomeArquivo: string; url: string; tipo: string; metadadosLimpos: boolean }> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('tipo', tipo);

    const response = await fetch(`${API_URL}/submissoes/upload-pdf`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao enviar PDF'));
    }
    return response.json();
  },

  submeterArtigo: async (
    command: SubmeterArtigoCommandInput,
  ): Promise<CommandResourceCreatedResult> => {
    const response = await fetch(`${API_URL}/submissoes/artigo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getViewerHeaders(),
      },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao submeter artigo'));
    }
    return response.json();
  },

  atualizarManuscrito: async (
    id: string,
    command: AtualizarManuscritoCommandInput,
  ): Promise<CommandResourceCreatedResult> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getViewerHeaders(),
      },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao atualizar manuscrito'));
    }
    return response.json();
  },

  excluirArtigo: async (id: string): Promise<void> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${id}`, {
      method: 'DELETE',
      headers: getViewerHeaders(),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao excluir artigo'));
    }
  },

  assumirEdicaoArtigo: async (artigoId: string, editorId: string): Promise<void> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${artigoId}/assumir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
      body: JSON.stringify({ editorId }),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao assumir edição do artigo'));
    }
  },

  abandonarEdicaoArtigo: async (artigoId: string): Promise<void> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${artigoId}/abandonar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao abandonar edição do artigo'));
    }
  },

  atribuirRevisor: async (command: { artigoId: string; revisorId: string }): Promise<void> => {
    const response = await fetch(`${API_URL}/submissoes/atribuir-revisor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao atribuir revisor'));
    }
  },

  desatribuirRevisor: async (artigoId: string, revisorId: string): Promise<void> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${artigoId}/desatribuir-revisor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
      body: JSON.stringify({ revisorId }),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao desatribuir revisor'));
    }
  },

  submeterParecerRevisao: async (
    command: SubmeterParecerRevisaoCommandInput,
  ): Promise<CommandResourceCreatedResult> => {
    const response = await fetch(`${API_URL}/submissoes/revisao`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getViewerHeaders(),
      },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao submeter parecer de revisão'));
    }
    return response.json();
  },

  decidirStatusArtigo: async (
    artigoId: string,
    status: 'ACEITO' | 'REJEITADO',
    justificativa?: string,
  ): Promise<CommandResourceCreatedResult> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${artigoId}/decidir`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
      body: JSON.stringify({ status, justificativa }),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao decidir status do artigo'));
    }
    return response.json();
  },

  publicarArtigo: async (artigoId: string): Promise<CommandResourceCreatedResult> => {
    const response = await fetch(`${API_URL}/submissoes/artigo/${artigoId}/publicar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getViewerHeaders() },
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao publicar artigo'));
    }
    return response.json();
  },

  // --------------------------------------------------------------------------
  // Módulo de Usuários / Autenticação
  // --------------------------------------------------------------------------

  cadastrarUsuario: async (data: {
    nome: string;
    email: string;
    instituicao: string;
    senha: string;
    papel: string;
  }) => {
    const response = await fetch(`${API_URL}/usuarios/cadastro`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao cadastrar'));
    }
    return response.json();
  },

  loginUsuario: async (data: { nome: string; senha: string }) => {
    const response = await fetch(`${API_URL}/usuarios/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Usuário ou senha incorretos'));
    }
    return response.json();
  },

  getRevisores: async (): Promise<UsuarioItem[]> => {
    const response = await fetch(`${API_URL}/usuarios/revisores`, {
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao buscar revisores'));
    }
    return response.json();
  },

  getUsuarios: async (): Promise<UsuarioItem[]> => {
    const response = await fetch(`${API_URL}/usuarios`, {
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao buscar usuários'));
    }
    return response.json();
  },
};
