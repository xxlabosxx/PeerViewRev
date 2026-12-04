import { IsNotEmpty, IsString } from 'class-validator';

export class AssumirEdicaoArtigoBodyDto {
  @IsString()
  @IsNotEmpty()
  editorId: string;
}

export class AssumirEdicaoArtigoCommand {
  constructor(
    public readonly artigoId: string,
    public readonly editorId: string,
  ) {}
}
