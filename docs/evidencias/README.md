# Evidências de Teste — Quarto Trabalho Avaliativo (GlitchTip + Error Boundaries)

Esta pasta reúne as evidências visuais exigidas na entrega do 4º trabalho avaliativo.

## Checklist de 3 minutos para capturar os 2 prints no GlitchTip real

Como o Docker ainda precisa ser instalado localmente com sua senha `sudo`, execute os passos abaixo quando estiver na máquina:

1. **Instalar Docker e Docker Compose (uma única vez no Linux Mint):**
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2
   sudo systemctl enable --now docker
   sudo usermod -aG docker $USER
   newgrp docker
   ```

2. **Subir a infraestrutura do GlitchTip:**
   ```bash
   ./infra/setup-glitchtip.sh
   ```

3. **Criar organização/projeto no GlitchTip e configurar a DSN:**
   - Acesse `http://localhost:8000` e crie sua conta de administrador.
   - Crie uma organização (ex.: `PeerViewRev`) e um projeto na plataforma **JavaScript / Next.js**.
   - Copie a DSN exibida (ex.: `http://SUA_CHAVE@localhost:8000/1`).
   - Cole a DSN em `ppw_client/.env.local`:
     ```env
     NEXT_PUBLIC_SENTRY_DSN="http://SUA_CHAVE@localhost:8000/1"
     SENTRY_DSN="http://SUA_CHAVE@localhost:8000/1"
     NEXT_PUBLIC_APP_ENV="development"
     ```

4. **Rodar o frontend e disparar as falhas:**
   ```bash
   cd ppw_client && npm run dev
   ```
   - Acesse `http://localhost:3001/resiliencia` e clique nos botões de disparo dos cenários (`Erro de Renderização Client`, `Queda de Banco (Server Component)`, `Falha em Server Action`, `Colapso Global`).

5. **Salvar as 2 screenshots obrigatórias nesta pasta (`docs/evidencias/`):**
   - `01-error-boundary-em-acao.png`: tela do `error.tsx` em ação exibindo a mensagem temática e o botão de `reset()`.
   - `02-glitchtip-dashboard-stacktrace.png`: painel do GlitchTip em `http://localhost:8000` exibindo o erro capturado, *stack trace*, ambiente (`development`) e tags/metadados extras.

6. **Finalizar o envio no Git:**
   ```bash
   git add docs/evidencias/ && git commit -m "docs(evidencias): adiciona prints do error.tsx e painel do GlitchTip"
   git push -u origin feat/glitchtip-resiliencia
   git checkout main && git merge --no-ff feat/glitchtip-resiliencia -m "merge: integra resiliencia visual e telemetria GlitchTip na main"
   git push origin main
   ```
