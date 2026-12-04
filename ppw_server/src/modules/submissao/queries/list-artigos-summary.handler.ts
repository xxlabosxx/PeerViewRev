import { Inject, Injectable } from '@nestjs/common';
import { ARTIGO_READ_REPOSITORY } from '../domain/ports/artigo.read.repository';
import type { ArtigoReadRepository } from '../domain/ports/artigo.read.repository';
import { USUARIO_REPOSITORY } from '../../usuarios/domain/ports/usuario.repository';
import type { UsuarioRepository } from '../../usuarios/domain/ports/usuario.repository';
import type { ArtigoSummaryReadDto } from '../dtos/artigo-read.dto';
import {
  ArtigoReadProjector,
  normalizeViewerRole,
} from '../infrastructure/mappers/artigo-read.projector';
import { ListArtigosSummaryQuery } from './list-artigos-summary.query';

@Injectable()
export class ListArtigosSummaryHandler {
  constructor(
    @Inject(ARTIGO_READ_REPOSITORY)
    private readonly readRepository: ArtigoReadRepository,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepository,
  ) {}

  async execute(query: ListArtigosSummaryQuery): Promise<ArtigoSummaryReadDto[]> {
    const [artigos, usuarios] = await Promise.all([
      this.readRepository.buscarTodos(),
      this.usuarioRepository.listarTodos(),
    ]);

    const usuariosMap = new Map(usuarios.map((u) => [u.id, u]));
    const role = normalizeViewerRole(query.role);
    const userId = query.userId?.trim();

    const artigosVisiveis = artigos.filter((artigo) => {
      if (role === 'EDITOR') {
        return true;
      }
      if (role === 'AUTOR') {
        return Boolean(userId) && artigo.autorId === userId;
      }
      if (role === 'REVISOR') {
        return userId ? artigo.revisoresIds.includes(userId) : false;
      }
      return artigo.status === 'PUBLICADO';
    });

    return artigosVisiveis.map((artigo) =>
      ArtigoReadProjector.toSummaryDto(artigo, {
        userId,
        role,
        usuariosMap,
      }),
    );
  }
}
