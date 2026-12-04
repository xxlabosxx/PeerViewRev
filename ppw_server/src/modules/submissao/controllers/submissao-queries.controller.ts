import { Controller, Get, Headers, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import type {
  ArtigoDetailReadDto,
  ArtigoSummaryReadDto,
} from '../dtos/artigo-read.dto';
import { PdfSanitizerService } from '../infrastructure/pdf/pdf-sanitizer.service';
import { GetArtigoByIdHandler } from '../queries/get-artigo-by-id.handler';
import { GetArtigoByIdQuery } from '../queries/get-artigo-by-id.query';
import { ListArtigosSummaryHandler } from '../queries/list-artigos-summary.handler';
import { ListArtigosSummaryQuery } from '../queries/list-artigos-summary.query';

@Controller('submissoes')
export class SubmissaoQueriesController {
  constructor(
    private readonly listArtigosSummaryHandler: ListArtigosSummaryHandler,
    private readonly getArtigoByIdHandler: GetArtigoByIdHandler,
    private readonly pdfSanitizerService: PdfSanitizerService,
  ) {}

  @Get('artigos')
  async listArtigosSummary(
    @Headers('x-user-id') userId?: string,
    @Headers('x-user-role') role?: string,
  ): Promise<ArtigoSummaryReadDto[]> {
    return await this.listArtigosSummaryHandler.execute(
      new ListArtigosSummaryQuery(userId, role),
    );
  }

  @Get('artigo/:id')
  async getArtigoById(
    @Param('id') artigoId: string,
    @Headers('x-user-id') userId?: string,
    @Headers('x-user-role') role?: string,
  ): Promise<ArtigoDetailReadDto> {
    return await this.getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(artigoId, userId, role),
    );
  }

  @Get('arquivos/:filename')
  async downloadPdf(@Param('filename') filename: string, @Res() res: Response) {
    const filePath = await this.pdfSanitizerService.obterCaminhoArquivo(filename);
    res.setHeader('Content-Type', 'application/pdf');
    return res.sendFile(filePath);
  }
}
