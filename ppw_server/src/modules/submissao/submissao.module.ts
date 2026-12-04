import { Module } from '@nestjs/common';
import { UsuariosModule } from '../usuarios/UsuariosModule';
import { AbandonarEdicaoArtigoHandler } from './commands/abandonar-edicao-artigo.handler';
import { AssumirEdicaoArtigoHandler } from './commands/assumir-edicao-artigo.handler';
import { AtribuirRevisorHandler } from './commands/atribuir-revisor.handler';
import { AtualizarManuscritoHandler } from './commands/atualizar-manuscrito.handler';
import { DecidirStatusArtigoHandler } from './commands/decidir-status-artigo.handler';
import { DesatribuirRevisorHandler } from './commands/desatribuir-revisor.handler';
import { ExcluirArtigoHandler } from './commands/excluir-artigo.handler';
import { PublicarArtigoHandler } from './commands/publicar-artigo.handler';
import { SubmeterArtigoHandler } from './commands/submeter-artigo.handler';
import { SubmeterParecerRevisaoHandler } from './commands/submeter-parecer-revisao.handler';
import { SubmissaoCommandsController } from './controllers/submissao-commands.controller';
import { SubmissaoQueriesController } from './controllers/submissao-queries.controller';
import { ARTIGO_READ_REPOSITORY } from './domain/ports/artigo.read.repository';
import { ARTIGO_WRITE_REPOSITORY } from './domain/ports/artigo.write.repository';
import { ArtigoInMemoryReadRepository } from './infrastructure/adapters/artigo.inmemory.read.repository';
import { ArtigoInMemoryWriteRepository } from './infrastructure/adapters/artigo.inmemory.write.repository';
import { ArtigoPrismaReadRepository } from './infrastructure/adapters/artigo.prisma.read.repository';
import { ArtigoPrismaWriteRepository } from './infrastructure/adapters/artigo.prisma.write.repository';
import { PdfSanitizerService } from './infrastructure/pdf/pdf-sanitizer.service';
import { GetArtigoByIdHandler } from './queries/get-artigo-by-id.handler';
import { ListArtigosSummaryHandler } from './queries/list-artigos-summary.handler';

const usarPrisma = process.env.USE_PRISMA === 'true';

const commandHandlers = [
  SubmeterArtigoHandler,
  AtualizarManuscritoHandler,
  ExcluirArtigoHandler,
  AssumirEdicaoArtigoHandler,
  AbandonarEdicaoArtigoHandler,
  AtribuirRevisorHandler,
  DesatribuirRevisorHandler,
  SubmeterParecerRevisaoHandler,
  DecidirStatusArtigoHandler,
  PublicarArtigoHandler,
];

const queryHandlers = [ListArtigosSummaryHandler, GetArtigoByIdHandler];

@Module({
  imports: [UsuariosModule],
  controllers: [SubmissaoCommandsController, SubmissaoQueriesController],
  providers: [
    PdfSanitizerService,
    ArtigoInMemoryReadRepository,
    ArtigoInMemoryWriteRepository,
    ArtigoPrismaReadRepository,
    ArtigoPrismaWriteRepository,
    {
      provide: ARTIGO_READ_REPOSITORY,
      useExisting: usarPrisma ? ArtigoPrismaReadRepository : ArtigoInMemoryReadRepository,
    },
    {
      provide: ARTIGO_WRITE_REPOSITORY,
      useExisting: usarPrisma ? ArtigoPrismaWriteRepository : ArtigoInMemoryWriteRepository,
    },
    ...commandHandlers,
    ...queryHandlers,
  ],
  exports: [ARTIGO_READ_REPOSITORY, ARTIGO_WRITE_REPOSITORY, ...queryHandlers],
})
export class SubmissaoModule {}
