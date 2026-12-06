#!/usr/bin/env bash
set -e

# URL publik Codespace (dipakai untuk isi QR meja)
if [ -n "$CODESPACE_NAME" ]; then
  APP_URL="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
else
  APP_URL="http://localhost:3000"
fi

if [ ! -f .env ]; then
  cat > .env <<ENV
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kopipos?schema=public"
AUTH_SECRET="$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 40)"
APP_URL="$APP_URL"
MIDTRANS_SERVER_KEY=""
MIDTRANS_IS_PRODUCTION="false"
TAX_RATE="0"
SEED_PASSWORD="Ganti123!"
ENV
fi

npm install
# Tunggu Postgres siap
for i in $(seq 1 30); do
  (echo > /dev/tcp/localhost/5432) >/dev/null 2>&1 && break
  sleep 1
done
npx prisma db push --skip-generate
npm run db:seed

echo ""
echo "=============================================="
echo " Siap! Jalankan:  npm run dev"
echo " Lalu buka tab PORTS -> port 3000 -> buka di browser"
echo " Login: founder / Ganti123!  (atau kasir.jkt, dst.)"
echo " Agar QR meja bisa di-scan dari HP: di tab PORTS,"
echo " klik kanan port 3000 -> Port Visibility -> Public"
echo "=============================================="
