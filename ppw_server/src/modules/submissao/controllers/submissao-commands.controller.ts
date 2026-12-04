import {
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { PdfSanitizerService } from '../infrastructure/pdf/pdf-sanitizer.service';
import { SubmeterArtigoCommand } from '../commands/submeter-artigo.command';
import { SubmeterArtigoHandler } from '../commands/submeter-artigo.handler';
import {
  AtualizarManuscritoBodyDto,
  AtualizarManuscritoCommand,
} from '../commands/atualizar-manuscrito.command';
import { AtualizarManuscritoHandler } from '../commands/atualizar-manuscrito.handler';
import { ExcluirArtigoCommand } from '../commands/excluir-artigo.command';
import { ExcluirArtigoHandler } from '../commands/excluir-artigo.handler';
import {
  AssumirEdicaoArtigoBodyDto,
  AssumirEdicaoArtigoCommand,
} from '../commands/assumir-edicao-artigo.command';
import { AssumirEdicaoArtigoHandler } from '../commands/assumir-edicao-artigo.handler';
import { AbandonarEdicaoArtigoCommand } from '../commands/abandonar-edicao-artigo.command';
import { AbandonarEdicaoArtigoHandler } from '../commands/abandonar-edicao-artigo.handler';
import { AtribuirRevisorCommand } from '../commands/atribuir-revisor.command';
import { AtribuirRevisorHandler } from '../commands/atribuir-revisor.handler';
import {
  DesatribuirRevisorBodyDto,
  DesatribuirRevisorCommand,
} from '../commands/desatribuir-revisor.command';
import { DesatribuirRevisorHandler } from '../commands/desatribuir-revisor.handler';
import { SubmeterParecerRevisaoCommand } from '../commands/submeter-parecer-revisao.command';
import { SubmeterParecerRevisaoHandler } from '../commands/submeter-parecer-revisao.handler';
import {
  DecidirStatusArtigoBodyDto,
  DecidirStatusArtigoCommand,
} from '../commands/decidir-status-artigo.command';
import { DecidirStatusArtigoHandler } from '../commands/decidir-status-artigo.handler';
import { PublicarArtigoCommand } from '../commands/publicar-artigo.command';
import { PublicarArtigoHandler } from '../commands/publicar-artigo.handler';

@Controller('submissoes')
export class SubmissaoCommandsController {
  constructor(
    private readonly submeterArtigoHandler: SubmeterArtigoHandler,
    private readonly atualizarManuscritoHandler: AtualizarManuscritoHandler,
    private readonly excluirArtigoHandler: ExcluirArtigoHandler,
    private readonly assumirEdicaoArtigoHandler: AssumirEdicaoArtigoHandler,
    private readonly abandonarEdicaoArtigoHandler: AbandonarEdicaoArtigoHandler,
    private readonly atribuirRevisorHandler: AtribuirRevisorHandler,
    private readonly desatribuirRevisorHandler: DesatribuirRevisorHandler,
    private readonly submeterParecerRevisaoHandler: SubmeterParecerRevisaoHandler,
    private readonly decidirStatusArtigoHandler: DecidirStatusArtigoHandler,
    private readonly publicarArtigoHandler: PublicarArtigoHandler,
    private readonly pdfSanitizerService: PdfSanitizerService,
  ) {}

  @Post('upload-pdf')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async uploadPdf(
    @UploadedFile() file: Express.Multer.File,
    @Body('tipo') tipo: string | undefined,
    @Req() req: Request,
  ) {
    const tipoArquivo = tipo === 'identificado' ? 'identificado' : 'anonimizado';
    const host = req.get('host') || 'localhost:3000';
    const baseUrl = `${req.protocol || 'http'}://${host}`;
    return await this.pdfSanitizerService.processarESalvarPdf(
      file?.buffer,
      file?.originalname || '',
      tipoArquivo,
      baseUrl,
    );
  }

  @Post('artigo')
  async submeterArtigo(@Body() command: SubmeterArtigoCommand): Promise<{ id: string }> {
    return await this.submeterArtigoHandler.execute(command);
  }

  @Put('artigo/:id')
  async atualizarManuscrito(
    @Param('id') artigoId: string,
    @Body() body: AtualizarManuscritoBodyDto,
    @Headers('x-user-id') userId?: string,
    @Headers('x-user-role') role?: string,
  ): Promise<{ id: string }> {
    return await this.atualizarManuscritoHandler.execute(
      new AtualizarManuscritoCommand(
        artigoId,
        body.titulo,
        body.resumo,
        body.nomeArquivoManuscrito,
        body.urlManuscrito,
        body.nomeArquivoIdentificado,
        body.urlManuscritoIdentificado,
        userId,
        role,
      ),
    );
  }

  @Delete('artigo/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async excluirArtigo(@Param('id') artigoId: string): Promise<void> {
    await this.excluirArtigoHandler.execute(new ExcluirArtigoCommand(artigoId));
  }

  @Post('artigo/:id/assumir')
  @HttpCode(HttpStatus.NO_CONTENT)
  async assumirEdicaoArtigo(
    @Param('id') artigoId: string,
    @Body() body: AssumirEdicaoArtigoBodyDto,
  ): Promise<void> {
    await this.assumirEdicaoArtigoHandler.execute(
      new AssumirEdicaoArtigoCommand(artigoId, body.editorId),
    );
  }

  @Post('artigo/:id/abandonar')
  @HttpCode(HttpStatus.NO_CONTENT)
  async abandonarEdicaoArtigo(@Param('id') artigoId: string): Promise<void> {
    await this.abandonarEdicaoArtigoHandler.execute(
      new AbandonarEdicaoArtigoCommand(artigoId),
    );
  }

  @Post('atribuir-revisor')
  @HttpCode(HttpStatus.NO_CONTENT)
  async atribuirRevisor(@Body() command: AtribuirRevisorCommand): Promise<void> {
    await this.atribuirRevisorHandler.execute(command);
  }

  @Post('artigo/:id/desatribuir-revisor')
  @HttpCode(HttpStatus.NO_CONTENT)
  async desatribuirRevisor(
    @Param('id') artigoId: string,
    @Body() body: DesatribuirRevisorBodyDto,
  ): Promise<void> {
    await this.desatribuirRevisorHandler.execute(
      new DesatribuirRevisorCommand(artigoId, body.revisorId),
    );
  }

  @Post('revisao')
  async submeterParecerRevisao(
    @Body() command: SubmeterParecerRevisaoCommand,
  ): Promise<{ id: string }> {
    return await this.submeterParecerRevisaoHandler.execute(command);
  }

  @Patch('artigo/:id/decidir')
  async decidirStatusArtigo(
    @Param('id') artigoId: string,
    @Body() body: DecidirStatusArtigoBodyDto,
    @Headers('x-user-id') userId?: string,
  ): Promise<{ id: string }> {
    return await this.decidirStatusArtigoHandler.execute(
      new DecidirStatusArtigoCommand(
        artigoId,
        body.status,
        body.editorId || userId,
        body.justificativa,
      ),
    );
  }

  @Patch('artigo/:id/publicar')
  async publicarArtigo(
    @Param('id') artigoId: string,
    @Headers('x-user-id') userId?: string,
    @Body('justificativa') justificativa?: string,
  ): Promise<{ id: string }> {
    return await this.publicarArtigoHandler.execute(
      new PublicarArtigoCommand(artigoId, userId, justificativa),
    );
  }
}
