import { BadRequestException, ForbiddenException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PDFDocument } from 'pdf-lib';
import { ArtigoInMemoryReadRepository } from './infrastructure/adapters/artigo.inmemory.read.repository';
import { ArtigoInMemoryWriteRepository } from './infrastructure/adapters/artigo.inmemory.write.repository';
import { ArtigoPrismaWriteRepository } from './infrastructure/adapters/artigo.prisma.write.repository';
import { InMemoryArtigoStore } from './infrastructure/adapters/artigo.inmemory.store';
import { PdfSanitizerService } from './infrastructure/pdf/pdf-sanitizer.service';
import { SubmeterArtigoCommand } from './commands/submeter-artigo.command';
import { SubmeterArtigoHandler } from './commands/submeter-artigo.handler';
import { AssumirEdicaoArtigoCommand } from './commands/assumir-edicao-artigo.command';
import { AssumirEdicaoArtigoHandler } from './commands/assumir-edicao-artigo.handler';
import { AtribuirRevisorCommand } from './commands/atribuir-revisor.command';
import { AtribuirRevisorHandler } from './commands/atribuir-revisor.handler';
import { SubmeterParecerRevisaoCommand } from './commands/submeter-parecer-revisao.command';
import { SubmeterParecerRevisaoHandler } from './commands/submeter-parecer-revisao.handler';
import { DecidirStatusArtigoCommand } from './commands/decidir-status-artigo.command';
import { DecidirStatusArtigoHandler } from './commands/decidir-status-artigo.handler';
import { PublicarArtigoCommand } from './commands/publicar-artigo.command';
import { PublicarArtigoHandler } from './commands/publicar-artigo.handler';
import { AtualizarManuscritoCommand } from './commands/atualizar-manuscrito.command';
import { AtualizarManuscritoHandler } from './commands/atualizar-manuscrito.handler';
import { ListArtigosSummaryQuery } from './queries/list-artigos-summary.query';
import { ListArtigosSummaryHandler } from './queries/list-artigos-summary.handler';
import { GetArtigoByIdQuery } from './queries/get-artigo-by-id.query';
import { GetArtigoByIdHandler } from './queries/get-artigo-by-id.handler';
import { InMemoryUsuarioRepository } from '../usuarios/infrastructure/InMemoryUsuarioRepository';
import { ArtigoEntity } from './domain/entity/artigo.entity';
import { ManuscritoValueObject } from './domain/value-objects/manuscrito.value.object';
import { StatusArtigoEnum } from './domain/value-objects/status.value.object';

describe('CQRS, Double-Blind Review & Transações ACID (Backend)', () => {
  const arquivosCriados: string[] = [];

  let usuarioRepo: InMemoryUsuarioRepository;
  let readRepo: ArtigoInMemoryReadRepository;
  let writeRepo: ArtigoInMemoryWriteRepository;

  let submeterArtigoHandler: SubmeterArtigoHandler;
  let atualizarManuscritoHandler: AtualizarManuscritoHandler;
  let assumirEdicaoArtigoHandler: AssumirEdicaoArtigoHandler;
  let atribuirRevisorHandler: AtribuirRevisorHandler;
  let submeterParecerRevisaoHandler: SubmeterParecerRevisaoHandler;
  let decidirStatusHandler: DecidirStatusArtigoHandler;
  let publicarArtigoHandler: PublicarArtigoHandler;
  let listArtigosSummaryHandler: ListArtigosSummaryHandler;
  let getArtigoByIdHandler: GetArtigoByIdHandler;
  let pdfSanitizerService: PdfSanitizerService;

  beforeEach(() => {
    InMemoryArtigoStore.clear();
    usuarioRepo = new InMemoryUsuarioRepository();
    readRepo = new ArtigoInMemoryReadRepository();
    writeRepo = new ArtigoInMemoryWriteRepository();

    submeterArtigoHandler = new SubmeterArtigoHandler(writeRepo, usuarioRepo);
    atualizarManuscritoHandler = new AtualizarManuscritoHandler(writeRepo);
    assumirEdicaoArtigoHandler = new AssumirEdicaoArtigoHandler(writeRepo, usuarioRepo);
    atribuirRevisorHandler = new AtribuirRevisorHandler(writeRepo, usuarioRepo);
    submeterParecerRevisaoHandler = new SubmeterParecerRevisaoHandler(writeRepo, usuarioRepo);
    decidirStatusHandler = new DecidirStatusArtigoHandler(writeRepo);
    publicarArtigoHandler = new PublicarArtigoHandler(writeRepo);
    listArtigosSummaryHandler = new ListArtigosSummaryHandler(readRepo, usuarioRepo);
    getArtigoByIdHandler = new GetArtigoByIdHandler(readRepo, usuarioRepo);
    pdfSanitizerService = new PdfSanitizerService();
  });

  afterAll(async () => {
    await Promise.all(
      arquivosCriados.map(async (filePath) => {
        await fs.unlink(filePath).catch(() => undefined);
      }),
    );
  });

  it('deve remover metadados identificadores de PDFs anonimizados usando pdf-lib e preservar no identificado', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.setTitle('Artigo Secreto IFSP');
    doc.setAuthor('Gustavo Labos');
    doc.setSubject('Peer Review');
    doc.setKeywords(['blind', 'review', 'ifsp']);
    doc.setCreator('Microsoft Word');
    doc.setProducer('LibreOffice Writer');

    const pdfBuffer = Buffer.from(await doc.save());

    const anonResult = await pdfSanitizerService.processarESalvarPdf(
      pdfBuffer,
      'manuscrito.pdf',
      'anonimizado',
      'http://localhost:3000',
    );
    const anonFilename = path.basename(anonResult.url);
    const anonPath = await pdfSanitizerService.obterCaminhoArquivo(anonFilename);
    arquivosCriados.push(anonPath);

    expect(anonResult.metadadosLimpos).toBe(true);
    expect(anonResult.url).toContain('/submissoes/arquivos/blind_');

    const anonSavedBytes = await fs.readFile(anonPath);
    const loadedAnon = await PDFDocument.load(anonSavedBytes, { updateMetadata: false });
    expect(loadedAnon.getAuthor() || '').toBe('');
    expect(loadedAnon.getTitle() || '').toBe('');
    expect(loadedAnon.getSubject() || '').toBe('');
    expect(loadedAnon.getCreator() || '').toBe('');
    expect(loadedAnon.getProducer() || '').toBe('');

    const idResult = await pdfSanitizerService.processarESalvarPdf(
      pdfBuffer,
      'manuscrito_identificado.pdf',
      'identificado',
      'http://localhost:3000',
    );
    const idFilename = path.basename(idResult.url);
    const idPath = await pdfSanitizerService.obterCaminhoArquivo(idFilename);
    arquivosCriados.push(idPath);

    expect(idResult.metadadosLimpos).toBe(false);
    const idSavedBytes = await fs.readFile(idPath);
    const loadedId = await PDFDocument.load(idSavedBytes, { updateMetadata: false });
    expect(loadedId.getAuthor()).toBe('Gustavo Labos');
    expect(loadedId.getTitle()).toBe('Artigo Secreto IFSP');
  });

  it('deve garantir que Commands retornem apenas { id } ou void (nunca o objeto completo) e validar COI', async () => {
    const autor = await usuarioRepo.criar(
      'Autor Teste',
      '123',
      'AUTOR',
      'autor@ifsp.edu.br',
      'IFSP - Câmpus São Paulo',
    );
    const editor = await usuarioRepo.criar(
      'Editor COI',
      '123',
      'EDITOR',
      'editor@conferencia.org',
      'Conferência',
    );
    const revisorMesmaInst = await usuarioRepo.criar(
      'Revisor Mesma Inst',
      '123',
      'REVISOR',
      'prof@gmail.com',
      'ifsp - campus sao paulo',
    );
    const revisorMesmoDominio = await usuarioRepo.criar(
      'Revisor Mesmo Dominio',
      '123',
      'REVISOR',
      'outro@ifsp.edu.br',
      'Instituto Federal de SP',
    );
    const revisorExternoGmailAutor = await usuarioRepo.criar(
      'Autor Gmail',
      '123',
      'AUTOR',
      'pessoa1@gmail.com',
      'USP',
    );
    const revisorExternoGmail = await usuarioRepo.criar(
      'Revisor Externo',
      '123',
      'REVISOR',
      'pessoa2@gmail.com',
      'UNICAMP',
    );

    const submissao1 = await submeterArtigoHandler.execute(
      new SubmeterArtigoCommand({
        titulo: 'Artigo COI',
        resumo: 'Resumo completo do artigo sobre conflito institucional.',
        autorId: autor.id,
        nomeArquivoManuscrito: 'blind.pdf',
        urlManuscrito: 'http://localhost:3000/submissoes/arquivos/blind_1.pdf',
      }),
    );

    expect(Object.keys(submissao1)).toEqual(['id']);
    expect(typeof submissao1.id).toBe('string');

    const atualizacaoResult = await atualizarManuscritoHandler.execute(
      new AtualizarManuscritoCommand(
        submissao1.id,
        'Artigo COI Revisado',
        'Resumo atualizado mantendo regra de retorno mínimo de Command.',
        undefined,
        undefined,
        undefined,
        undefined,
        autor.id,
        'AUTOR',
      ),
    );
    expect(atualizacaoResult).toEqual({ id: submissao1.id });

    await expect(
      assumirEdicaoArtigoHandler.execute(
        new AssumirEdicaoArtigoCommand(submissao1.id, editor.id),
      ),
    ).resolves.toBeUndefined();

    await expect(
      atribuirRevisorHandler.execute(
        new AtribuirRevisorCommand({
          artigoId: submissao1.id,
          revisorId: revisorMesmaInst.id,
        }),
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      atribuirRevisorHandler.execute(
        new AtribuirRevisorCommand({
          artigoId: submissao1.id,
          revisorId: revisorMesmoDominio.id,
        }),
      ),
    ).rejects.toThrow(BadRequestException);

    const submissao2 = await submeterArtigoHandler.execute(
      new SubmeterArtigoCommand({
        titulo: 'Artigo Externo',
        resumo: 'Resumo do artigo entre instituições diferentes com Gmail.',
        autorId: revisorExternoGmailAutor.id,
        nomeArquivoManuscrito: 'blind2.pdf',
        urlManuscrito: 'http://localhost:3000/submissoes/arquivos/blind_2.pdf',
      }),
    );

    await assumirEdicaoArtigoHandler.execute(
      new AssumirEdicaoArtigoCommand(submissao2.id, editor.id),
    );

    await expect(
      atribuirRevisorHandler.execute(
        new AtribuirRevisorCommand({
          artigoId: submissao2.id,
          revisorId: revisorExternoGmail.id,
        }),
      ),
    ).resolves.toBeUndefined();
  });

  it('deve segregar projeções de Summary e Detail nas Queries aplicando Double-Blind e revelando autoria apenas em PUBLICADO', async () => {
    const autor = await usuarioRepo.criar(
      'Maria Silva',
      '123',
      'AUTOR',
      'maria@usp.br',
      'USP',
    );
    const editor = await usuarioRepo.criar(
      'Editor Chefe',
      '123',
      'EDITOR',
      'editor@revista.org',
      'Revista Científica',
    );
    const revisor1 = await usuarioRepo.criar(
      'Dr. Carlos',
      '123',
      'REVISOR',
      'carlos@unicamp.br',
      'UNICAMP',
    );
    const revisorNaoAtribuido = await usuarioRepo.criar(
      'Dr. Intruso',
      '123',
      'REVISOR',
      'intruso@ufrj.br',
      'UFRJ',
    );

    const sub = await submeterArtigoHandler.execute(
      new SubmeterArtigoCommand({
        titulo: 'Arquitetura CQRS e Blind Review em NestJS',
        resumo: 'Estudo sobre segregação de comandos, queries e projeções de leitura.',
        autorId: autor.id,
        nomeArquivoManuscrito: 'versao_anonima.pdf',
        urlManuscrito: 'http://localhost:3000/submissoes/arquivos/blind_demo.pdf',
        nomeArquivoIdentificado: 'versao_identificada.pdf',
        urlManuscritoIdentificado: 'http://localhost:3000/submissoes/arquivos/identified_demo.pdf',
      }),
    );

    await assumirEdicaoArtigoHandler.execute(
      new AssumirEdicaoArtigoCommand(sub.id, editor.id),
    );
    await atribuirRevisorHandler.execute(
      new AtribuirRevisorCommand({ artigoId: sub.id, revisorId: revisor1.id }),
    );

    // Revisor não atribuído não pode acessar o artigo
    await expect(
      getArtigoByIdHandler.execute(
        new GetArtigoByIdQuery(sub.id, revisorNaoAtribuido.id, 'REVISOR'),
      ),
    ).rejects.toThrow(ForbiddenException);
    const listaIntruso = await listArtigosSummaryHandler.execute(
      new ListArtigosSummaryQuery(revisorNaoAtribuido.id, 'REVISOR'),
    );
    expect(listaIntruso).toHaveLength(0);

    // Revisor atribuído vê apenas versão anonimizada e sem identidade do autor
    const visaoRevisorDurante = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, revisor1.id, 'REVISOR'),
    );
    expect(visaoRevisorDurante.autorId).toBe('ANONIMO');
    expect(visaoRevisorDurante.autorNome).toBe('Autor Anônimo (Double-Blind)');
    expect(visaoRevisorDurante.autorInstituicao).toBeUndefined();
    expect(visaoRevisorDurante.urlManuscrito).toContain('blind_demo.pdf');
    expect(visaoRevisorDurante.urlManuscritoIdentificado).toBeUndefined();
    expect(visaoRevisorDurante.blindReviewAtivo).toBe(true);

    // Revisor envia avaliação (Command retorna apenas { id })
    const revResult = await submeterParecerRevisaoHandler.execute(
      new SubmeterParecerRevisaoCommand({
        artigoId: sub.id,
        revisorId: revisor1.id,
        nota: 5,
        comentarios: 'Excelente rigor metodológico.',
        estaAprovado: true,
      }),
    );
    expect(Object.keys(revResult)).toEqual(['id']);

    // Verifica que o Summary Read Model traz contadores achatados sem coleções brutas de auditoria/pareceres
    const resumoEditor = await listArtigosSummaryHandler.execute(
      new ListArtigosSummaryQuery(editor.id, 'EDITOR'),
    );
    expect(resumoEditor).toHaveLength(1);
    expect(resumoEditor[0].totalRevisores).toBe(1);
    expect(resumoEditor[0].totalRevisoes).toBe(1);
    expect(resumoEditor[0].mediaNotas).toBe(5);
    expect(resumoEditor[0].prontoParaDecisaoEditorial).toBe(true);
    expect('revisoes' in resumoEditor[0]).toBe(false);
    expect('historicoAuditoria' in resumoEditor[0]).toBe(false);

    // Antes da decisão editorial, autor não vê pareceres nem revisores
    const visaoAutorAntes = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, autor.id, 'AUTOR'),
    );
    expect(visaoAutorAntes.revisoresIds).toEqual([]);
    expect(visaoAutorAntes.revisoes).toEqual([]);

    // Editor vê tudo no Detail Read Model
    const visaoEditor = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, editor.id, 'EDITOR'),
    );
    expect(visaoEditor.autorNome).toBe('Maria Silva');
    expect(visaoEditor.urlManuscritoIdentificado).toContain('identified_demo.pdf');
    expect(visaoEditor.revisoes[0].revisorNome).toBe('Dr. Carlos');

    // Não permite publicar antes de ACEITO
    await expect(
      publicarArtigoHandler.execute(new PublicarArtigoCommand(sub.id, editor.id)),
    ).rejects.toThrow(BadRequestException);

    // Editor decide ACEITO (Command retorna apenas { id })
    const decideResult = await decidirStatusHandler.execute(
      new DecidirStatusArtigoCommand(sub.id, 'ACEITO', editor.id),
    );
    expect(decideResult).toEqual({ id: sub.id });

    // Autor vê pareceres com identidade do revisor mascarada (Revisor #1)
    const visaoAutorAceito = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, autor.id, 'AUTOR'),
    );
    expect(visaoAutorAceito.revisoresIds).toEqual([]);
    expect(visaoAutorAceito.revisoes).toHaveLength(1);
    expect(visaoAutorAceito.revisoes[0].revisorId).toBe('REVISOR_1');
    expect(visaoAutorAceito.revisoes[0].revisorNome).toBe('Revisor #1');

    // Revisor ainda NÃO vê identidade do autor enquanto status for apenas ACEITO
    const visaoRevisorAceito = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, revisor1.id, 'REVISOR'),
    );
    expect(visaoRevisorAceito.autorId).toBe('ANONIMO');

    // Publicar (Reveal) -> PUBLICADO (Command retorna apenas { id })
    const pubResult = await publicarArtigoHandler.execute(
      new PublicarArtigoCommand(sub.id, editor.id),
    );
    expect(pubResult).toEqual({ id: sub.id });

    // Após PUBLICADO, revisor e público veem identidade do autor e versão identificada
    const visaoRevisorPublicado = await getArtigoByIdHandler.execute(
      new GetArtigoByIdQuery(sub.id, revisor1.id, 'REVISOR'),
    );
    expect(visaoRevisorPublicado.status).toBe('PUBLICADO');
    expect(visaoRevisorPublicado.autorId).toBe(autor.id);
    expect(visaoRevisorPublicado.autorNome).toBe('Maria Silva');
    expect(visaoRevisorPublicado.autorInstituicao).toBe('USP');
    expect(visaoRevisorPublicado.urlManuscritoIdentificado).toContain('identified_demo.pdf');
    expect(visaoRevisorPublicado.blindReviewAtivo).toBe(false);

    const vitrinePublica = await listArtigosSummaryHandler.execute(
      new ListArtigosSummaryQuery(undefined, 'NEUTRO'),
    );
    expect(vitrinePublica).toHaveLength(1);
    expect(vitrinePublica[0].autorNome).toBe('Maria Silva');
    expect(vitrinePublica[0].revisoresIds).toEqual([]);
    expect(vitrinePublica[0].totalRevisoes).toBe(0);

    // Verifica que todas as 4 transições foram registradas de forma imutável no AuditLog
    expect(visaoRevisorPublicado.historicoAuditoria).toHaveLength(4);
    expect(
      visaoRevisorPublicado.historicoAuditoria.map((l) => [l.estadoAnterior, l.novoEstado]),
    ).toEqual([
      [null, 'PENDENTE'],
      ['PENDENTE', 'EM_REVISAO'],
      ['EM_REVISAO', 'ACEITO'],
      ['ACEITO', 'PUBLICADO'],
    ]);
  });

  it('deve executar transação ACID ($transaction) com Optimistic Locking e gravar AuditLog no ArtigoPrismaWriteRepository', async () => {
    const operacoesExecutadas: string[] = [];
    const mockTx = {
      artigo: {
        updateMany: jest.fn().mockImplementation(async ({ where }) => {
          operacoesExecutadas.push(`artigo.updateMany(v=${where.versao})`);
          return { count: 1 };
        }),
      },
      artigosRevisores: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        upsert: jest.fn().mockResolvedValue({}),
      },
      auditLog: {
        create: jest.fn().mockImplementation(async ({ data }) => {
          operacoesExecutadas.push(`auditLog.create(${data.estadoAnterior}->${data.novoEstado})`);
          return data;
        }),
      },
    };

    const mockPrismaService = {
      $transaction: jest.fn().mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      }),
    };

    const prismaWriteRepo = new ArtigoPrismaWriteRepository(mockPrismaService as any);
    const artigo = ArtigoEntity.create({
      titulo: 'Artigo ACID Prisma',
      resumo: 'Teste de atomicidade',
      autorId: 'autor-1',
      manuscrito: ManuscritoValueObject.create({
        nomeArquivo: 'artigo.pdf',
        url: 'http://localhost:3000/submissoes/arquivos/blind_artigo.pdf',
      }),
    });
    artigo.assumirArtigo('editor-1');
    artigo.atribuirRevisor('rev-1');

    await prismaWriteRepo.salvarComAuditoria(artigo, {
      estadoAnterior: StatusArtigoEnum.PENDENTE,
      novoEstado: StatusArtigoEnum.EM_REVISAO,
      atorId: 'editor-1',
      justificativa: 'Início da revisão por pares',
    });

    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    expect(operacoesExecutadas).toEqual([
      'artigo.updateMany(v=1)',
      'auditLog.create(PENDENTE->EM_REVISAO)',
    ]);
    expect(artigo.versao).toBe(2);
    expect(artigo.historicoAuditoria).toHaveLength(1);
    expect(artigo.historicoAuditoria[0].justificativa).toBe('Início da revisão por pares');
  });

  it('deve abortar a transação ACID (rollback) no ArtigoPrismaWriteRepository quando houver conflito de versão (Optimistic Lock)', async () => {
    const mockTx = {
      artigo: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      artigosRevisores: {
        deleteMany: jest.fn(),
        upsert: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
    };

    const mockPrismaService = {
      $transaction: jest.fn().mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      }),
    };

    const prismaWriteRepo = new ArtigoPrismaWriteRepository(mockPrismaService as any);
    const artigo = ArtigoEntity.create({
      titulo: 'Artigo Concorrente',
      resumo: 'Resumo',
      autorId: 'autor-1',
      manuscrito: ManuscritoValueObject.create({
        nomeArquivo: 'artigo.pdf',
        url: 'http://localhost:3000/submissoes/arquivos/blind_artigo.pdf',
      }),
    });

    await expect(
      prismaWriteRepo.salvarComAuditoria(artigo, {
        estadoAnterior: StatusArtigoEnum.EM_REVISAO,
        novoEstado: StatusArtigoEnum.ACEITO,
        atorId: 'editor-1',
        justificativa: 'Aprovado',
      }),
    ).rejects.toThrow('Conflito de concorrência');

    expect(mockTx.auditLog.create).not.toHaveBeenCalled();
    expect(artigo.versao).toBe(1);
    expect(artigo.historicoAuditoria).toHaveLength(0);
  });
});
