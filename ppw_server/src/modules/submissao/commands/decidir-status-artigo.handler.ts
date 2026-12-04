import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { StatusArtigoEnum } from '../domain/value-objects/status.value.object';
import { DecidirStatusArtigoCommand } from './decidir-status-artigo.command';

@Injectable()
export class DecidirStatusArtigoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
  ) {}

  async execute(command: DecidirStatusArtigoCommand): Promise<{ id: string }> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const estadoAnterior = artigo.status.getValue();

    try {
      artigo.decidirStatus(
        command.status as StatusArtigoEnum.ACEITO | StatusArtigoEnum.REJEITADO,
      );
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }

    const atorId = command.atorId || artigo.editorId || artigo.autorId;
    const justificativa =
      command.justificativa?.trim() ||
      `Decisão editorial registrada: manuscrito ${artigo.status.getValue()}.`;

    try {
      await this.writeRepository.salvarComAuditoria(artigo, {
        estadoAnterior,
        novoEstado: artigo.status.getValue(),
        atorId,
        justificativa,
      });
    } catch (error: any) {
      if (error?.message?.includes('Conflito de concorrência')) {
        throw new ConflictException(error.message);
      }
      throw new BadRequestException(error.message);
    }

    return { id: artigo.id };
  }
}
