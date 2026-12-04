import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RevisaoEntity } from '../domain/entity/revisao.entity';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/domain/ports/usuario.repository';
import type { UsuarioRepository } from '../../usuarios/domain/ports/usuario.repository';
import { SubmeterParecerRevisaoCommand } from './submeter-parecer-revisao.command';

@Injectable()
export class SubmeterParecerRevisaoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  async execute(command: SubmeterParecerRevisaoCommand): Promise<{ id: string }> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const revisor = await this.usuarioRepository.buscarPorId(command.revisorId);
    if (!revisor) {
      throw new NotFoundException('Revisor não encontrado.');
    }
    if (revisor.papel !== 'REVISOR') {
      throw new ForbiddenException('Apenas usuários com papel REVISOR podem submeter parecer.');
    }

    const autor = await this.usuarioRepository.buscarPorId(artigo.autorId);
    if (autor) {
      const verificacaoCoi = autor.possuiConflitoInstitucionalCom(revisor);
      if (verificacaoCoi.conflito) {
        throw new ForbiddenException(
          `Conflito de interesse (Blind Review): ${verificacaoCoi.motivo}`,
        );
      }
    }

    let revisaoId: string;
    try {
      const revisao = RevisaoEntity.create({
        artigoId: command.artigoId,
        revisorId: command.revisorId,
        nota: command.nota,
        comentarios: command.comentarios,
        estaAprovado: command.estaAprovado,
      });

      artigo.adicionarRevisao(revisao);
      revisaoId = revisao.id;
    } catch (error: any) {
      throw new BadRequestException(error.message);
    }

    await this.writeRepository.salvar(artigo);
    return { id: revisaoId };
  }
}
