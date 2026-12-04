import { Injectable } from '@nestjs/common';
import * as path from 'path';
import { RecomendacaoRevisao, StatusArtigo } from '@prisma/client';
import { PrismaService } from '../../../../database/prisma.service';
import { ArtigoEntity } from '../../domain/entity/artigo.entity';
import { AuditLogEntity, RegistroAuditoriaTransicao } from '../../domain/entity/audit-log.entity';
import { RevisaoEntity } from '../../domain/entity/revisao.entity';
import { ArtigoWriteRepository } from '../../domain/ports/artigo.write.repository';
import { ManuscritoValueObject } from '../../domain/value-objects/manuscrito.value.object';
import {
  StatusArtigoEnum,
  StatusArtigoValueObject,
} from '../../domain/value-objects/status.value.object';

@Injectable()
export class ArtigoPrismaWriteRepository implements ArtigoWriteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorId(id: string): Promise<ArtigoEntity | null> {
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

    const manuscrito = ManuscritoValueObject.create({
      nomeArquivo: path.basename(record.arquivoUrl || 'manuscrito.pdf'),
      url: record.arquivoUrl,
    });

    const manuscritoIdentificado = record.arquivoIdentificadoUrl
      ? ManuscritoValueObject.create({
          nomeArquivo: path.basename(record.arquivoIdentificadoUrl),
          url: record.arquivoIdentificadoUrl,
        })
      : undefined;

    const revisoes = (record.revisoes || []).map((rev: any) =>
      RevisaoEntity.create(
        {
          artigoId: rev.artigoId,
          revisorId: rev.revisorId,
          nota: rev.nota,
          comentarios: rev.parecer,
          estaAprovado: rev.recomendacao === RecomendacaoRevisao.ACEITAR,
        },
        rev.id,
      ),
    );

    const historicoAuditoria = (record.logs || []).map((log: any) =>
      AuditLogEntity.create(
        {
          artigoId: log.artigoId,
          estadoAnterior: (log.estadoAnterior as StatusArtigoEnum) ?? null,
          novoEstado: log.novoEstado as StatusArtigoEnum,
          autorId: log.autorId,
          justificativa: log.justificativa ?? undefined,
          timestamp: log.timestamp,
        },
        log.id,
      ),
    );

    return ArtigoEntity.restore(
      {
        titulo: record.titulo,
        resumo: record.resumo,
        autorId: record.autorId,
        editorId: record.editorId ?? undefined,
        manuscrito,
        manuscritoIdentificado,
        status: StatusArtigoValueObject.create(record.status),
        versao: record.versao,
        revisoresIds: (record.revisores || []).map((r: any) => r.revisorId),
        revisoes,
        historicoAuditoria,
      },
      record.id,
    );
  }

  async salvarComAuditoria(
    artigo: ArtigoEntity,
    auditoria: RegistroAuditoriaTransicao,
  ): Promise<void> {
    const logEntity = AuditLogEntity.create({
      artigoId: artigo.id,
      estadoAnterior: auditoria.estadoAnterior,
      novoEstado: auditoria.novoEstado,
      autorId: auditoria.atorId,
      justificativa: auditoria.justificativa,
    });

    await this.prisma.$transaction(async (tx) => {
      if (auditoria.estadoAnterior === null) {
        await tx.artigo.create({
          data: {
            id: artigo.id,
            titulo: artigo.titulo,
            resumo: artigo.resumo,
            autorId: artigo.autorId,
            editorId: artigo.editorId ?? null,
            arquivoUrl: artigo.manuscrito.url,
            ...(artigo.manuscritoIdentificado?.url
              ? ({ arquivoIdentificadoUrl: artigo.manuscritoIdentificado.url } as Record<string, unknown>)
              : {}),
            status: artigo.status.getValue() as unknown as StatusArtigo,
            versao: artigo.versao,
          },
        });
      } else {
        const resultado = await tx.artigo.updateMany({
          where: {
            id: artigo.id,
            versao: artigo.versao,
          },
          data: {
            titulo: artigo.titulo,
            resumo: artigo.resumo,
            editorId: artigo.editorId ?? null,
            arquivoUrl: artigo.manuscrito.url,
            ...(artigo.manuscritoIdentificado?.url
              ? ({ arquivoIdentificadoUrl: artigo.manuscritoIdentificado.url } as Record<string, unknown>)
              : {}),
            status: artigo.status.getValue() as unknown as StatusArtigo,
            versao: { increment: 1 },
          },
        });

        if (resultado.count === 0) {
          throw new Error(
            'Conflito de concorrência: o artigo foi modificado por outra operação simultânea.',
          );
        }

        await tx.artigosRevisores.deleteMany({
          where: {
            artigoId: artigo.id,
            revisorId: { notIn: artigo.revisoresIds },
          },
        });

        for (const revisorId of artigo.revisoresIds) {
          await tx.artigosRevisores.upsert({
            where: {
              artigoId_revisorId: {
                artigoId: artigo.id,
                revisorId,
              },
            },
            create: {
              artigoId: artigo.id,
              revisorId,
            },
            update: {},
          });
        }
      }

      await tx.auditLog.create({
        data: {
          id: logEntity.id,
          artigoId: logEntity.artigoId,
          estadoAnterior: (logEntity.estadoAnterior as unknown as StatusArtigo) ?? null,
          novoEstado: logEntity.novoEstado as unknown as StatusArtigo,
          autorId: logEntity.autorId,
          justificativa: logEntity.justificativa ?? null,
          timestamp: logEntity.timestamp,
        },
      });
    });

    if (auditoria.estadoAnterior !== null) {
      artigo.incrementarVersao();
    }
    artigo.adicionarLogAuditoria(logEntity);
  }

  async salvar(artigo: ArtigoEntity): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.artigo.upsert({
        where: { id: artigo.id },
        create: {
          id: artigo.id,
          titulo: artigo.titulo,
          resumo: artigo.resumo,
          autorId: artigo.autorId,
          editorId: artigo.editorId ?? null,
          arquivoUrl: artigo.manuscrito.url,
          ...(artigo.manuscritoIdentificado?.url
            ? ({ arquivoIdentificadoUrl: artigo.manuscritoIdentificado.url } as Record<string, unknown>)
            : {}),
          status: artigo.status.getValue() as unknown as StatusArtigo,
          versao: artigo.versao,
        },
        update: {
          titulo: artigo.titulo,
          resumo: artigo.resumo,
          editorId: artigo.editorId ?? null,
          arquivoUrl: artigo.manuscrito.url,
          ...(artigo.manuscritoIdentificado?.url
            ? ({ arquivoIdentificadoUrl: artigo.manuscritoIdentificado.url } as Record<string, unknown>)
            : {}),
          status: artigo.status.getValue() as unknown as StatusArtigo,
        },
      });

      await tx.artigosRevisores.deleteMany({
        where: {
          artigoId: artigo.id,
          revisorId: { notIn: artigo.revisoresIds },
        },
      });

      for (const revisorId of artigo.revisoresIds) {
        await tx.artigosRevisores.upsert({
          where: {
            artigoId_revisorId: {
              artigoId: artigo.id,
              revisorId,
            },
          },
          create: {
            artigoId: artigo.id,
            revisorId,
          },
          update: {},
        });
      }

      for (const revisao of artigo.revisoes) {
        const recomendacao: RecomendacaoRevisao = revisao.estaAprovado
          ? RecomendacaoRevisao.ACEITAR
          : RecomendacaoRevisao.REJEITAR;

        await tx.revisao.upsert({
          where: {
            artigoId_revisorId: {
              artigoId: artigo.id,
              revisorId: revisao.revisorId,
            },
          },
          create: {
            id: revisao.id,
            artigoId: artigo.id,
            revisorId: revisao.revisorId,
            nota: revisao.nota,
            parecer: revisao.comentarios,
            recomendacao,
          },
          update: {
            nota: revisao.nota,
            parecer: revisao.comentarios,
            recomendacao,
          },
        });
      }
    });
  }

  async excluir(id: string): Promise<void> {
    await this.prisma.artigo.delete({
      where: { id },
    });
  }
}
