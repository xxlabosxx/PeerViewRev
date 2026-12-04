import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { ExcluirArtigoCommand } from './excluir-artigo.command';

@Injectable()
export class ExcluirArtigoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
  ) {}

  async execute(command: ExcluirArtigoCommand): Promise<void> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    await this.writeRepository.excluir(command.artigoId);
  }
}
