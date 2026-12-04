import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class DecidirStatusArtigoBodyDto {
  @IsString()
  @IsNotEmpty()
  status: 'ACEITO' | 'REJEITADO';

  @IsOptional()
  @IsString()
  justificativa?: string;

  @IsOptional()
  @IsString()
  editorId?: string;
}

export class DecidirStatusArtigoCommand {
  constructor(
    public readonly artigoId: string,
    public readonly status: 'ACEITO' | 'REJEITADO',
    public readonly atorId?: string,
    public readonly justificativa?: string,
  ) {}
}
