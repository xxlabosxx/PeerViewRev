# Evidências de Teste — Quarto Trabalho Avaliativo (GlitchTip + Error Boundaries)

Esta pasta reúne as evidências reais capturadas com o **GlitchTip** rodando em Docker (`http://localhost:8000`) integrado ao frontend Next.js (`http://localhost:3001`).

## Credenciais Locais Provisionadas no GlitchTip

* **Painel Web:** `http://localhost:8000`
* **E-mail Admin:** `admin@peerviewrev.local`
* **Senha:** `PeerViewRev2026!`
* **Organização:** `PeerViewRev` (`peerviewrev`)
* **Projeto:** `PeerViewRev Next.js` (`peerviewrev-nextjs`)
* **DSN configurada em `ppw_client/.env.local` (arquivo ignorado no Git):**
  `http://5e8f026fb33b44f6a170e0ad77c15729@localhost:8000/1`

---

## Capturas de Tela Verificadas

### 1. Error Boundary de Rota (`error.tsx`) em Ação
![Error Boundary error.tsx em ação](./01-error-boundary-em-acao.png)

* Exibe o componente [`ppw_client/src/app/resiliencia/error.tsx`](../../ppw_client/src/app/resiliencia/error.tsx) após disparo de exceção no client, com mensagem temática do PeerViewRev, ID do evento capturado via `Sentry.captureException(error)` e botão de recuperação (`reset()`).

### 2. Painel do GlitchTip — Detalhe do Erro, Stacktrace, Ambiente e Tags
![Dashboard do GlitchTip com Stacktrace e Metadados](./02-glitchtip-dashboard-stacktrace.png)

* Mostra a issue `PEERVIEWREV-NEXTJS-3` no painel do GlitchTip com:
  * **Mensagem:** `Error: Falha ao processar formulário no client: erro ao validar anonimização Double-Blind e conflito institucional do manuscrito.`
  * **Ambiente / Release:** `environment: development` | `release: peerviewrev-client@1.0.0`
  * **Tags customizadas:** `tema: revisao-artigos-cientificos`, `sistema: PeerViewRev`, `boundary: route-error-resiliencia`, `perfil_usuario`
  * **Stacktrace completo** e metadados de navegador/SO (`Firefox 158.0`, `Linux`).

### 3. Lista Geral de Issues Capturadas no GlitchTip
![Lista de Issues no GlitchTip](./03-glitchtip-issues-lista.png)

* Mostra os 3 cenários distintos ingeridos com sucesso no projeto `peerviewrev-nextjs`:
  1. Erro de renderização client-side (`error.tsx`)
  2. Erro controlado com metadados extras (`OptimisticLockError` / `AuditLog`)
  3. Erro assíncrono em Server Component (`DatabaseConnectionError [P1001]`)
