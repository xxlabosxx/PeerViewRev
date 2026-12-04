import { IsNotEmpty, IsString } from 'class-validator';

export class DesatribuirRevisorBodyDto {
  @IsString()
  @IsNotEmpty()
  revisorId: string;
}

export class DesatribuirRevisorCommand {
  constructor(
    public readonly artigoId: string,
    public readonly revisorId: string,
  ) {}
}
