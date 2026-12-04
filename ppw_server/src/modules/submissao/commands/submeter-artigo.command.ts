import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';

export class SubmeterArtigoCommand {
  @IsString()
  @IsNotEmpty()
  titulo: string;

  @IsString()
  @IsNotEmpty()
  resumo: string;

  @IsString()
  @IsNotEmpty()
  autorId: string;

  @IsString()
  @IsNotEmpty()
  nomeArquivoManuscrito: string;

  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  urlManuscrito: string;

  @IsOptional()
  @IsString()
  nomeArquivoIdentificado?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  urlManuscritoIdentificado?: string;

  constructor(props?: {
    titulo: string;
    resumo: string;
    autorId: string;
    nomeArquivoManuscrito: string;
    urlManuscrito: string;
    nomeArquivoIdentificado?: string;
    urlManuscritoIdentificado?: string;
  }) {
    if (props) {
      Object.assign(this, props);
    }
  }
}
