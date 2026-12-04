import { IsNotEmpty, IsString } from 'class-validator';

export class AtribuirRevisorCommand {
  @IsString()
  @IsNotEmpty()
  artigoId: string;

  @IsString()
  @IsNotEmpty()
  revisorId: string;

  constructor(props?: { artigoId: string; revisorId: string }) {
    if (props) {
      Object.assign(this, props);
    }
  }
}
