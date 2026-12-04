import { Injectable } from '@nestjs/common';
import { ArtigoEntity } from '../../domain/entity/artigo.entity';
import {
  ArtigoReadRecord,
  ArtigoReadRepository,
} from '../../domain/ports/artigo.read.repository';
import { InMemoryArtigoStore } from './artigo.inmemory.store';

@Injectable()
export class ArtigoInMemoryReadRepository implements ArtigoReadRepository {
  private mapToReadRecord(artigo: ArtigoEntity): ArtigoReadRecord {
    const props = artigo.getProps();
    const logs = InMemoryArtigoStore.auditLogs.get(artigo.id) ?? props.historicoAuditoria ?? [];
    const versao = InMemoryArtigoStore.versoes.get(artigo.id) ?? artigo.versao;

    return {
      id: artigo.id,
      titulo: props.titulo,
      resumo: props.resumo,
      status: props.status.getValue(),
      versao,
      autorId: props.autorId,
      editorId: props.editorId,
      nomeArquivoManuscrito: props.manuscrito.nomeArquivo,
      urlManuscrito: props.manuscrito.url,
      nomeArquivoIdentificado: props.manuscritoIdentificado?.nomeArquivo,
      urlManuscritoIdentificado: props.manuscritoIdentificado?.url,
      revisoresIds: [...props.revisoresIds],
      revisoes: props.revisoes.map((r) => ({
        id: r.id,
        artigoId: r.artigoId,
        revisorId: r.revisorId,
        nota: r.nota,
        comentarios: r.comentarios,
        estaAprovado: r.estaAprovado,
      })),
      historicoAuditoria: logs.map((l) => ({
        id: l.id,
        artigoId: l.artigoId,
        estadoAnterior: l.estadoAnterior,
        novoEstado: l.novoEstado,
        autorId: l.autorId,
        justificativa: l.justificativa,
        timestamp: l.timestamp,
      })),
    };
  }

  async buscarPorId(id: string): Promise<ArtigoReadRecord | null> {
    const artigo = InMemoryArtigoStore.artigos.get(id);
    return artigo ? this.mapToReadRecord(artigo) : null;
  }

  async buscarTodos(): Promise<ArtigoReadRecord[]> {
    return Array.from(InMemoryArtigoStore.artigos.values()).map((a) => this.mapToReadRecord(a));
  }
}
