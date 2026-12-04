export class PublicarArtigoCommand {
  constructor(
    public readonly artigoId: string,
    public readonly atorId?: string,
    public readonly justificativa?: string,
  ) {}
}
