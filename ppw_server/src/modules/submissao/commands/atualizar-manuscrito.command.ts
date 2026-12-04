import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class AtualizarManuscritoBodyDto {
  @IsString()
  @IsNotEmpty()
  titulo: string;

  @IsString()
  @IsNotEmpty()
  resumo: string;

  @IsOptional()
  @IsString()
  nomeArquivoManuscrito?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  urlManuscrito?: string;

  @IsOptional()
  @IsString()
  nomeArquivoIdentificado?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  urlManuscritoIdentificado?: string;
}

export class AtualizarManuscritoCommand {
  constructor(
    public readonly artigoId: string,
    public readonly titulo: string,
    public readonly resumo: string,
    public readonly nomeArquivoManuscrito?: string,
    public readonly urlManuscrito?: string,
    public readonly nomeArquivoIdentificado?: string,
    public readonly urlManuscritoIdentificado?: string,
    public readonly atorId?: string,
    public readonly atorRole?: string,
  ) {}
}
