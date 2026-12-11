#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOST="${SSH_HOST:-root@103.74.100.70}"
REMOTE_DIR="${REMOTE_DIR:-/opt/qpteam}"
IMAGE="${IMAGE:-qpteam-web:latest}"
ARCHIVE="${ARCHIVE:-/tmp/qpteam-web.tar.gz}"

cd "$ROOT"

if [ ! -f deploy/.env.production ]; then
  echo "Thiếu deploy/.env.production (xem deploy/.env.production.example)." >&2
  exit 1
fi

echo "==> Build image $IMAGE (linux/amd64)"
docker build --platform linux/amd64 -t "$IMAGE" .

echo "==> Đóng gói image"
docker save "$IMAGE" | gzip -1 > "$ARCHIVE"

echo "==> Chuyển lên $HOST:$REMOTE_DIR"
ssh "$HOST" "mkdir -p '$REMOTE_DIR'"
scp "$ARCHIVE" "$HOST:$REMOTE_DIR/app.tar.gz"
scp docker-compose.yml "$HOST:$REMOTE_DIR/docker-compose.yml"
scp deploy/.env.production "$HOST:$REMOTE_DIR/.env.production"

echo "==> Nạp image và khởi động container"
ssh "$HOST" "cd '$REMOTE_DIR' && gunzip -c app.tar.gz | docker load && rm -f app.tar.gz && docker compose up -d --remove-orphans && docker image prune -f"

rm -f "$ARCHIVE"
echo "==> Xong. Kiểm tra: https://vuquangphuc.com/api/health"
