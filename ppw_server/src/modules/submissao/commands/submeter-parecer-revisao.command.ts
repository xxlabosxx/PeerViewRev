import { IsBoolean, IsNotEmpty, IsNumber, IsString, Max, Min } from 'class-validator';

export class SubmeterParecerRevisaoCommand {
  @IsString()
  @IsNotEmpty()
  artigoId: string;

  @IsString()
  @IsNotEmpty()
  revisorId: string;

  @IsNumber()
  @Min(1)
  @Max(5)
  nota: number;

  @IsString()
  @IsNotEmpty()
  comentarios: string;

  @IsBoolean()
  estaAprovado: boolean;

  constructor(props?: {
    artigoId: string;
    revisorId: string;
    nota: number;
    comentarios: string;
    estaAprovado: boolean;
  }) {
    if (props) {
      Object.assign(this, props);
    }
  }
}
