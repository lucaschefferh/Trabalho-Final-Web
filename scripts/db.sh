#!/bin/sh
# PostgreSQL local para quem não usa Docker: instância isolada em ./pgdata (porta 5433).
# Não toca em outro PostgreSQL da máquina. Só para desenvolvimento (aceita conexão local sem senha).
# Uso: sh scripts/db.sh [start|stop|status]
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
DATA="$ROOT/pgdata"
PORT=5433

command -v pg_ctl >/dev/null || { echo "PostgreSQL não encontrado (ex.: brew install postgresql@17)."; exit 1; }

case "${1:-start}" in
  start)
    [ -f "$DATA/PG_VERSION" ] || initdb -D "$DATA" -U delivery --auth=trust -E UTF8 >/dev/null
    pg_ctl -D "$DATA" status >/dev/null 2>&1 ||
      pg_ctl -D "$DATA" -l "$DATA/server.log" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -w start >/dev/null
    for name in delivery delivery_test; do
      createdb -h 127.0.0.1 -p "$PORT" -U delivery "$name" 2>/dev/null || true
    done
    echo "PostgreSQL local em 127.0.0.1:$PORT (bancos delivery e delivery_test)."
    ;;
  stop) pg_ctl -D "$DATA" stop ;;
  status) pg_ctl -D "$DATA" status ;;
  *) echo "uso: sh scripts/db.sh [start|stop|status]"; exit 1 ;;
esac
