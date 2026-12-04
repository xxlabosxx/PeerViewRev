import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ARTIGO_READ_REPOSITORY } from '../domain/ports/artigo.read.repository';
import type { ArtigoReadRepository } from '../domain/ports/artigo.read.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/domain/ports/usuario.repository';
import type { UsuarioRepository } from '../../usuarios/domain/ports/usuario.repository';
import type { ArtigoDetailReadDto } from '../dtos/artigo-read.dto';
import {
  ArtigoReadProjector,
  normalizeViewerRole,
} from '../infrastructure/mappers/artigo-read.projector';
import { GetArtigoByIdQuery } from './get-artigo-by-id.query';

@Injectable()
export class GetArtigoByIdHandler {
  constructor(
    @Inject(ARTIGO_READ_REPOSITORY)
    private readonly readRepository: ArtigoReadRepository,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  async execute(query: GetArtigoByIdQuery): Promise<ArtigoDetailReadDto> {
    const artigo = await this.readRepository.buscarPorId(query.artigoId);
    if (!artigo) {
      throw new NotFoundException('Artigo não encontrado.');
    }

    const role = normalizeViewerRole(query.role);
    const userId = query.userId?.trim();
    const estaPublicado = artigo.status === 'PUBLICADO';

    if (role === 'REVISOR') {
      if (!userId || !artigo.revisoresIds.includes(userId)) {
        throw new ForbiddenException(
          'Acesso negado (Blind Review): você não foi atribuído como revisor deste artigo.',
        );
      }
    } else if (role === 'AUTOR') {
      if (!userId || (artigo.autorId !== userId && !estaPublicado)) {
        throw new ForbiddenException(
          'Acesso negado: você só pode visualizar seus próprios artigos submetidos.',
        );
      }
    } else if (role === 'NEUTRO') {
      if (!estaPublicado) {
        throw new ForbiddenException(
          'Autenticação necessária para visualizar artigos antes da publicação.',
        );
      }
    }

    const usuarios = await this.usuarioRepository.listarTodos();
    const usuariosMap = new Map(usuarios.map((u) => [u.id, u]));

    return ArtigoReadProjector.toDetailDto(artigo, {
      userId,
      role,
      usuariosMap,
    });
  }
}
