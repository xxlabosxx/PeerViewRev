import { Injectable } from '@nestjs/common';
import * as path from 'path';
import { RecomendacaoRevisao } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma.service';
import {
  ArtigoReadRecord,
  ArtigoReadRepository,
} from '../../domain/ports/artigo.read.repository';

@Injectable()
export class ArtigoPrismaReadRepository implements ArtigoReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapRecordToReadRecord(record: any): ArtigoReadRecord {
    return {
      id: record.id,
      titulo: record.titulo,
      resumo: record.resumo,
      status: String(record.status),
      versao: record.versao ?? 1,
      autorId: record.autorId,
      editorId: record.editorId ?? undefined,
      nomeArquivoManuscrito: path.basename(record.arquivoUrl || 'manuscrito.pdf'),
      urlManuscrito: record.arquivoUrl,
      nomeArquivoIdentificado: record.arquivoIdentificadoUrl
        ? path.basename(record.arquivoIdentificadoUrl)
        : undefined,
      urlManuscritoIdentificado: record.arquivoIdentificadoUrl ?? undefined,
      revisoresIds: (record.revisores || []).map((r: any) => r.revisorId),
      revisoes: (record.revisoes || []).map((rev: any) => ({
        id: rev.id,
        artigoId: rev.artigoId,
        revisorId: rev.revisorId,
        nota: rev.nota,
        comentarios: rev.parecer,
        estaAprovado: rev.recomendacao === RecomendacaoRevisao.ACEITAR,
      })),
      historicoAuditoria: (record.logs || []).map((log: any) => ({
        id: log.id,
        artigoId: log.artigoId,
        estadoAnterior: log.estadoAnterior ? String(log.estadoAnterior) : null,
        novoEstado: String(log.novoEstado),
        autorId: log.autorId,
        justificativa: log.justificativa ?? undefined,
        timestamp: log.timestamp instanceof Date ? log.timestamp : new Date(log.timestamp),
      })),
    };
  }

  async buscarPorId(id: string): Promise<ArtigoReadRecord | null> {
    const record = await this.prisma.artigo.findUnique({
      where: { id },
      include: {
        revisores: true,
        revisoes: true,
        logs: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });

    if (!record) return null;
    return this.mapRecordToReadRecord(record);
  }

  async buscarTodos(): Promise<ArtigoReadRecord[]> {
    const records = await this.prisma.artigo.findMany({
      include: {
        revisores: true,
        revisoes: true,
        logs: {
          orderBy: { timestamp: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((r) => this.mapRecordToReadRecord(r));
  }
}
