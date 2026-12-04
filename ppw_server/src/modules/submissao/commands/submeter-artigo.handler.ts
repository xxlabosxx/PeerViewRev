import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ArtigoEntity } from '../domain/entity/artigo.entity';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { ManuscritoValueObject } from '../domain/value-objects/manuscrito.value.object';
import { USUARIO_REPOSITORY } from '../../usuarios/domain/ports/usuario.repository';
import type { UsuarioRepository } from '../../usuarios/domain/ports/usuario.repository';
import { SubmeterArtigoCommand } from './submeter-artigo.command';

@Injectable()
export class SubmeterArtigoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  async execute(command: SubmeterArtigoCommand): Promise<{ id: string }> {
    const autor = await this.usuarioRepository.buscarPorId(command.autorId);
    if (!autor) {
      throw new NotFoundException('Autor informado não encontrado.');
    }
    if (autor.papel !== 'AUTOR') {
      throw new ForbiddenException('Apenas usuários com perfil AUTOR podem submeter artigos.');
    }

    try {
      const manuscrito = ManuscritoValueObject.create({
        nomeArquivo: command.nomeArquivoManuscrito,
        url: command.urlManuscrito,
      });

      const manuscritoIdentificado =
        command.nomeArquivoIdentificado && command.urlManuscritoIdentificado
          ? ManuscritoValueObject.create({
              nomeArquivo: command.nomeArquivoIdentificado,
              url: command.urlManuscritoIdentificado,
            })
          : undefined;

      const artigoEntity = ArtigoEntity.create({
        titulo: command.titulo,
        resumo: command.resumo,
        autorId: command.autorId,
        manuscrito,
        manuscritoIdentificado,
      });

      await this.writeRepository.salvarComAuditoria(artigoEntity, {
        estadoAnterior: null,
        novoEstado: artigoEntity.status.getValue(),
        atorId: command.autorId,
        justificativa: 'Submissão inicial do manuscrito científico.',
      });

      return { id: artigoEntity.id };
    } catch (error: any) {
      if (error?.message?.includes('Conflito de concorrência')) {
        throw new ConflictException(error.message);
      }
      throw new BadRequestException(error.message || 'Erro ao submeter artigo.');
    }
  }
}
