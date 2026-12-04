import { Usuario } from '../../../usuarios/domain/Usuario';
import { ArtigoReadRecord } from '../../domain/ports/artigo.read.repository';
import {
  ArtigoDetailReadDto,
  ArtigoSummaryReadDto,
  AuditLogReadDto,
  RevisaoReadDto,
  RevisorAtribuidoSummaryReadDto,
} from '../../dtos/artigo-read.dto';

export type ViewerRole = 'AUTOR' | 'REVISOR' | 'EDITOR' | 'NEUTRO';

export interface ReadProjectionContext {
  userId?: string;
  role: ViewerRole;
  usuariosMap: Map<string, Usuario>;
}

export function normalizeViewerRole(role?: string): ViewerRole {
  const upper = (role || '').trim().toUpperCase();
  if (upper === 'AUTOR' || upper === 'REVISOR' || upper === 'EDITOR') {
    return upper;
  }
  return 'NEUTRO';
}

function calcularMediaNotas(notas: number[]): number | null {
  if (notas.length === 0) return null;
  const soma = notas.reduce((acc, n) => acc + n, 0);
  return Number((soma / notas.length).toFixed(1));
}

export class ArtigoReadProjector {
  static toSummaryDto(
    record: ArtigoReadRecord,
    ctx: ReadProjectionContext,
  ): ArtigoSummaryReadDto {
    const { role, userId, usuariosMap } = ctx;
    const estaPublicado = record.status === 'PUBLICADO';
    const foiDecidido =
      record.status === 'ACEITO' || record.status === 'REJEITADO' || estaPublicado;

    const getNomeUsuario = (id?: string): string | undefined =>
      id ? usuariosMap.get(id)?.nome : undefined;

    const editorNome = record.editorId ? (getNomeUsuario(record.editorId) ?? 'Editor') : undefined;
    const todosRevisoresAvaliaram =
      record.revisoresIds.length > 0 && record.revisoes.length >= record.revisoresIds.length;
    const jaAvaliadoPeloUsuario = Boolean(
      userId && record.revisoes.some((r) => r.revisorId === userId),
    );

    if (role === 'EDITOR') {
      const revisoresAtribuidos: RevisorAtribuidoSummaryReadDto[] = record.revisoresIds.map(
        (revId) => {
          const revUser = usuariosMap.get(revId);
          return {
            id: revId,
            nome: revUser?.nome ?? 'Revisor',
            instituicao: revUser?.instituicao,
            jaAvaliou: record.revisoes.some((r) => r.revisorId === revId),
          };
        },
      );

      return {
        id: record.id,
        titulo: record.titulo,
        resumo: record.resumo,
        status: record.status,
        versao: record.versao,
        nomeArquivoManuscrito: record.nomeArquivoManuscrito,
        urlManuscrito: record.urlManuscrito,
        nomeArquivoIdentificado: record.nomeArquivoIdentificado,
        urlManuscritoIdentificado: record.urlManuscritoIdentificado,
        autorId: record.autorId,
        autorNome: getNomeUsuario(record.autorId) ?? 'Autor',
        autorInstituicao: usuariosMap.get(record.autorId)?.instituicao,
        editorId: record.editorId,
        editorNome,
        blindReviewAtivo: false,
        totalRevisores: record.revisoresIds.length,
        totalRevisoes: record.revisoes.length,
        mediaNotas: calcularMediaNotas(record.revisoes.map((r) => r.nota)),
        totalEventosAuditoria: record.historicoAuditoria.length,
        jaAvaliadoPeloUsuario: false,
        prontoParaDecisaoEditorial: todosRevisoresAvaliaram,
        revisoresIds: [...record.revisoresIds],
        revisoresAtribuidos,
      };
    }

    if (role === 'REVISOR') {
      const autorRevelado = estaPublicado;
      const minhasRevisoes = record.revisoes.filter(
        (r) => Boolean(userId) && r.revisorId === userId,
      );

      return {
        id: record.id,
        titulo: record.titulo,
        resumo: record.resumo,
        status: record.status,
        versao: record.versao,
        nomeArquivoManuscrito: record.nomeArquivoManuscrito,
        urlManuscrito: record.urlManuscrito,
        nomeArquivoIdentificado: autorRevelado ? record.nomeArquivoIdentificado : undefined,
        urlManuscritoIdentificado: autorRevelado ? record.urlManuscritoIdentificado : undefined,
        autorId: autorRevelado ? record.autorId : 'ANONIMO',
        autorNome: autorRevelado
          ? (getNomeUsuario(record.autorId) ?? 'Autor')
          : 'Autor Anônimo (Double-Blind)',
        autorInstituicao: autorRevelado
          ? usuariosMap.get(record.autorId)?.instituicao
          : undefined,
        editorId: record.editorId,
        editorNome,
        blindReviewAtivo: !autorRevelado,
        totalRevisores: userId && record.revisoresIds.includes(userId) ? 1 : 0,
        totalRevisoes: minhasRevisoes.length,
        mediaNotas: calcularMediaNotas(minhasRevisoes.map((r) => r.nota)),
        totalEventosAuditoria: record.historicoAuditoria.length,
        jaAvaliadoPeloUsuario,
        prontoParaDecisaoEditorial: false,
        revisoresIds: userId && record.revisoresIds.includes(userId) ? [userId] : [],
        revisoresAtribuidos: [],
      };
    }

    if (role === 'AUTOR') {
      const ehProprioAutor = Boolean(userId) && record.autorId === userId;
      const revisoesVisiveis = ehProprioAutor && foiDecidido ? record.revisoes : [];

      return {
        id: record.id,
        titulo: record.titulo,
        resumo: record.resumo,
        status: record.status,
        versao: record.versao,
        nomeArquivoManuscrito: record.nomeArquivoManuscrito,
        urlManuscrito: record.urlManuscrito,
        nomeArquivoIdentificado: ehProprioAutor ? record.nomeArquivoIdentificado : undefined,
        urlManuscritoIdentificado: ehProprioAutor ? record.urlManuscritoIdentificado : undefined,
        autorId: record.autorId,
        autorNome: getNomeUsuario(record.autorId) ?? 'Autor',
        autorInstituicao: usuariosMap.get(record.autorId)?.instituicao,
        editorId: record.editorId,
        editorNome,
        blindReviewAtivo: true,
        totalRevisores: 0,
        totalRevisoes: revisoesVisiveis.length,
        mediaNotas: calcularMediaNotas(revisoesVisiveis.map((r) => r.nota)),
        totalEventosAuditoria: record.historicoAuditoria.length,
        jaAvaliadoPeloUsuario: false,
        prontoParaDecisaoEditorial: false,
        revisoresIds: [],
        revisoresAtribuidos: [],
      };
    }

    // NEUTRO / Vitrine Pública
    return {
      id: record.id,
      titulo: record.titulo,
      resumo: record.resumo,
      status: record.status,
      versao: record.versao,
      nomeArquivoManuscrito: record.nomeArquivoManuscrito,
      urlManuscrito: record.urlManuscrito,
      autorId: estaPublicado ? record.autorId : 'ANONIMO',
      autorNome: estaPublicado
        ? (getNomeUsuario(record.autorId) ?? 'Autor')
        : 'Autor Anônimo (Double-Blind)',
      autorInstituicao: estaPublicado
        ? usuariosMap.get(record.autorId)?.instituicao
        : undefined,
      editorId: record.editorId,
      editorNome,
      blindReviewAtivo: !estaPublicado,
      totalRevisores: 0,
      totalRevisoes: 0,
      mediaNotas: null,
      totalEventosAuditoria: record.historicoAuditoria.length,
      jaAvaliadoPeloUsuario: false,
      prontoParaDecisaoEditorial: false,
      revisoresIds: [],
      revisoresAtribuidos: [],
    };
  }

  static toDetailDto(
    record: ArtigoReadRecord,
    ctx: ReadProjectionContext,
  ): ArtigoDetailReadDto {
    const summary = this.toSummaryDto(record, ctx);
    const { role, userId, usuariosMap } = ctx;
    const estaPublicado = record.status === 'PUBLICADO';
    const foiDecidido =
      record.status === 'ACEITO' || record.status === 'REJEITADO' || estaPublicado;

    const getNomeUsuario = (id?: string): string | undefined =>
      id ? usuariosMap.get(id)?.nome : undefined;

    const mapearHistoricoAuditoria = (ocultarAutorManuscrito: boolean): AuditLogReadDto[] =>
      record.historicoAuditoria.map((log) => {
        const ehAcaoDoAutorDoArtigo = log.autorId === record.autorId;
        const deveMascararAtor = ocultarAutorManuscrito && ehAcaoDoAutorDoArtigo;

        return {
          id: log.id,
          artigoId: log.artigoId,
          estadoAnterior: log.estadoAnterior,
          novoEstado: log.novoEstado,
          autorId: deveMascararAtor ? 'ANONIMO' : log.autorId,
          autorNome: deveMascararAtor
            ? 'Autor Anônimo (Double-Blind)'
            : (getNomeUsuario(log.autorId) ??
              (ehAcaoDoAutorDoArtigo ? 'Autor' : 'Editor')),
          justificativa: log.justificativa,
          timestamp: log.timestamp.toISOString(),
        };
      });

    let revisoes: RevisaoReadDto[] = [];
    let ocultarAutorNaAuditoria = !estaPublicado;

    if (role === 'EDITOR') {
      ocultarAutorNaAuditoria = false;
      revisoes = record.revisoes.map((r) => ({
        id: r.id,
        revisorId: r.revisorId,
        revisorNome: getNomeUsuario(r.revisorId) ?? 'Revisor',
        artigoId: r.artigoId,
        nota: r.nota,
        comentarios: r.comentarios,
        estaAprovado: r.estaAprovado,
      }));
    } else if (role === 'REVISOR') {
      ocultarAutorNaAuditoria = !estaPublicado;
      revisoes = record.revisoes
        .filter((r) => Boolean(userId) && r.revisorId === userId)
        .map((r) => ({
          id: r.id,
          revisorId: r.revisorId,
          revisorNome: 'Minha Avaliação',
          artigoId: r.artigoId,
          nota: r.nota,
          comentarios: r.comentarios,
          estaAprovado: r.estaAprovado,
        }));
    } else if (role === 'AUTOR') {
      ocultarAutorNaAuditoria = false;
      const ehProprioAutor = Boolean(userId) && record.autorId === userId;
      revisoes =
        ehProprioAutor && foiDecidido
          ? record.revisoes.map((r, index) => ({
              id: r.id,
              revisorId: `REVISOR_${index + 1}`,
              revisorNome: `Revisor #${index + 1}`,
              artigoId: r.artigoId,
              nota: r.nota,
              comentarios: r.comentarios,
              estaAprovado: r.estaAprovado,
            }))
          : [];
    }

    return {
      id: summary.id,
      titulo: summary.titulo,
      resumo: summary.resumo,
      status: summary.status,
      versao: summary.versao,
      nomeArquivoManuscrito: summary.nomeArquivoManuscrito,
      urlManuscrito: summary.urlManuscrito,
      nomeArquivoIdentificado: summary.nomeArquivoIdentificado,
      urlManuscritoIdentificado: summary.urlManuscritoIdentificado,
      autorId: summary.autorId,
      autorNome: summary.autorNome,
      autorInstituicao: summary.autorInstituicao,
      editorId: summary.editorId,
      editorNome: summary.editorNome,
      blindReviewAtivo: summary.blindReviewAtivo,
      totalRevisores: summary.totalRevisores,
      totalRevisoes: summary.totalRevisoes,
      mediaNotas: summary.mediaNotas,
      revisoresIds: summary.revisoresIds,
      revisoresAtribuidos: summary.revisoresAtribuidos,
      revisoes,
      historicoAuditoria: mapearHistoricoAuditoria(ocultarAutorNaAuditoria),
    };
  }
}
