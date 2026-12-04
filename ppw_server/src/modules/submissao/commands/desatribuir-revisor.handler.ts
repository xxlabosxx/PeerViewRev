import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { DesatribuirRevisorCommand } from './desatribuir-revisor.command';

@Injectable()
export class DesatribuirRevisorHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
  ) {}

  async execute(command: DesatribuirRevisorCommand): Promise<void> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const estadoAnterior = artigo.status.getValue();

    try {
      artigo.desatribuirRevisor(command.revisorId);
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }

    const novoEstado = artigo.status.getValue();
    try {
      if (estadoAnterior !== novoEstado) {
        await this.writeRepository.salvarComAuditoria(artigo, {
          estadoAnterior,
          novoEstado,
          atorId: artigo.editorId || artigo.autorId,
          justificativa:
            'Todos os revisores foram desatribuídos; manuscrito retornou ao estado PENDENTE.',
        });
      } else {
        await this.writeRepository.salvar(artigo);
      }
    } catch (error: any) {
      if (error?.message?.includes('Conflito de concorrência')) {
        throw new ConflictException(error.message);
      }
      throw new BadRequestException(error.message);
    }
  }
}
