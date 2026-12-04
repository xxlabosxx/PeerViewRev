export class GetArtigoByIdQuery {
  constructor(
    public readonly artigoId: string,
    public readonly userId?: string,
    public readonly role?: string,
  ) {}
}
