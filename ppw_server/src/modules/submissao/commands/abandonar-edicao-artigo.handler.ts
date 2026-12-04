import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { AbandonarEdicaoArtigoCommand } from './abandonar-edicao-artigo.command';

@Injectable()
export class AbandonarEdicaoArtigoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
  ) {}

  async execute(command: AbandonarEdicaoArtigoCommand): Promise<void> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    try {
      artigo.abandonarArtigo();
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }

    await this.writeRepository.salvar(artigo);
  }
}
