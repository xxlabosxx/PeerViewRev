import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ARTIGO_WRITE_REPOSITORY } from '../domain/ports/artigo.write.repository';
import type { ArtigoWriteRepository } from '../domain/ports/artigo.write.repository';
import { ManuscritoValueObject } from '../domain/value-objects/manuscrito.value.object';
import { AtualizarManuscritoCommand } from './atualizar-manuscrito.command';

@Injectable()
export class AtualizarManuscritoHandler {
  constructor(
    @Inject(ARTIGO_WRITE_REPOSITORY)
    private readonly writeRepository: ArtigoWriteRepository,
  ) {}

  async execute(command: AtualizarManuscritoCommand): Promise<{ id: string }> {
    const artigo = await this.writeRepository.buscarPorId(command.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const roleUpper = (command.atorRole || '').trim().toUpperCase();
    if (roleUpper === 'REVISOR') {
      throw new ForbiddenException('Revisores não podem atualizar os dados do manuscrito.');
    }
    if (roleUpper === 'AUTOR' && command.atorId && artigo.autorId !== command.atorId) {
      throw new ForbiddenException('Você não tem permissão para atualizar o manuscrito de outro autor.');
    }

    try {
      let novoManuscrito: ManuscritoValueObject | undefined;
      if (command.nomeArquivoManuscrito && command.urlManuscrito) {
        novoManuscrito = ManuscritoValueObject.create({
          nomeArquivo: command.nomeArquivoManuscrito,
          url: command.urlManuscrito,
        });
      }

      let novoManuscritoIdentificado: ManuscritoValueObject | undefined;
      if (command.nomeArquivoIdentificado && command.urlManuscritoIdentificado) {
        novoManuscritoIdentificado = ManuscritoValueObject.create({
          nomeArquivo: command.nomeArquivoIdentificado,
          url: command.urlManuscritoIdentificado,
        });
      }

      artigo.alterarDados({
        titulo: command.titulo,
        resumo: command.resumo,
        manuscrito: novoManuscrito,
        manuscritoIdentificado: novoManuscritoIdentificado,
      });
    } catch (error: any) {
      throw new BadRequestException(
        error.message || 'Dados inválidos para atualização do manuscrito.',
      );
    }

    await this.writeRepository.salvar(artigo);
    return { id: artigo.id };
  }
}
