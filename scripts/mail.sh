#!/bin/sh
# MailHog local: servidor SMTP de demonstração (porta 1025) com caixa de entrada em http://localhost:8025.
# Só escuta nesta máquina e não envia nada para a internet. Os e-mails ficam em memória.
# Uso: sh scripts/mail.sh [start|stop|status]   ·   Binário: ./tools/MailHog ou "MailHog" no PATH.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
PID="$ROOT/tools/mailhog.pid"
BIN="$ROOT/tools/MailHog"
[ -x "$BIN" ] || BIN=$(command -v MailHog || command -v mailhog || true)

running() { [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; }

case "${1:-start}" in
  start)
    if [ -z "$BIN" ]; then
      echo "MailHog não encontrado: o app funciona, mas os e-mails ficam pendentes (veja o README, seção E-mail)."
      exit 0
    fi
    if ! running; then
      mkdir -p "$ROOT/tools"
      nohup "$BIN" -smtp-bind-addr 127.0.0.1:1025 -api-bind-addr 127.0.0.1:8025 -ui-bind-addr 127.0.0.1:8025 \
        >"$ROOT/tools/mailhog.log" 2>&1 &
      echo $! >"$PID"
      sleep 1
      running || { echo "MailHog não iniciou; veja tools/mailhog.log"; exit 1; }
    fi
    echo "MailHog: SMTP em 127.0.0.1:1025, caixa de entrada em http://localhost:8025"
    ;;
  stop) running && kill "$(cat "$PID")" && rm -f "$PID" && echo "MailHog desligado." || echo "MailHog não está rodando." ;;
  status) running && echo "MailHog rodando." || echo "MailHog parado." ;;
  *) echo "uso: sh scripts/mail.sh [start|stop|status]"; exit 1 ;;
esac
