#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.yml"

echo "=== Setup GlitchTip (APM Local) — PeerViewRev ==="

if ! command -v docker >/dev/null 2>&1; then
  echo "[ERRO] Docker não encontrado neste sistema."
  echo ""
  echo "No Linux Mint / Ubuntu, execute os comandos abaixo para instalar e habilitar o Docker:"
  echo "  sudo apt update && sudo apt install -y docker.io docker-compose-v2"
  echo "  sudo systemctl enable --now docker"
  echo "  sudo usermod -aG docker \$USER"
  echo "  newgrp docker"
  echo ""
  echo "Depois disso, execute este script novamente: ./infra/setup-glitchtip.sh"
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "[ERRO] Plugin 'docker compose' (v2) não encontrado."
  echo "Instale com: sudo apt update && sudo apt install -y docker-compose-v2"
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "[ERRO] Não foi possível acessar o daemon do Docker."
  echo "Verifique se o serviço está ativo (sudo systemctl start docker) e se seu usuário está no grupo docker."
  exit 1
fi

echo "[1/3] Subindo containers (postgres, redis, migrate, web)..."
docker compose -f "$COMPOSE_FILE" up -d --remove-orphans

echo "[2/3] Garantindo migração do banco do GlitchTip..."
docker compose -f "$COMPOSE_FILE" run --rm migrate

echo "[3/3] Aguardando http://localhost:8000 responder..."
for i in $(seq 1 40); do
  if curl -fsS "http://localhost:8000" >/dev/null 2>&1; then
    echo ""
    echo "✅ GlitchTip está online em http://localhost:8000"
    echo ""
    echo "Próximos passos:"
    echo "  1. Acesse http://localhost:8000 e crie sua conta de administrador."
    echo "  2. Crie uma organização (ex: PeerViewRev) e um projeto com plataforma Next.js / JavaScript."
    echo "  3. Copie a DSN gerada (ex: http://CHAVE@localhost:8000/1)."
    echo "  4. Cole a DSN em: $ROOT_DIR/ppw_client/.env.local"
    echo "     NEXT_PUBLIC_SENTRY_DSN=\"http://SUA_CHAVE@localhost:8000/1\""
    echo "     SENTRY_DSN=\"http://SUA_CHAVE@localhost:8000/1\""
    echo "  5. Reinicie o frontend (cd ppw_client && npm run dev) e acesse http://localhost:3001/resiliencia"
    exit 0
  fi
  sleep 2
done

echo "[AVISO] Os containers subiram, mas http://localhost:8000 ainda está inicializando."
echo "Acompanhe os logs com: docker compose -f infra/docker-compose.yml logs -f web"
