import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/domain/ports/usuario.repository';
import type { UsuarioRepository } from '../../usuarios/domain/ports/usuario.repository';
import { AssumirEdicaoArtigoCommand } from './assumir-edicao-artigo.command';

@Injectable()
export class AssumirEdicaoArtigoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  async execute(command: AssumirEdicaoArtigoCommand): Promise<void> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const editor = await this.usuarioRepository.buscarPorId(command.editorId);
    if (!editor) {
      throw new NotFoundException('Editor não encontrado.');
    }
    if (editor.papel !== 'EDITOR') {
      throw new ForbiddenException('Apenas usuários com papel EDITOR podem assumir artigos.');
    }

    try {
      artigo.assumirArtigo(command.editorId);
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }

    await this.writeRepository.salvar(artigo);
  }
}
