#!/usr/bin/env bash
# Redeploy en la instancia OCI: git pull, dependencias, build, PM2 y recarga de Nginx.
# Uso (desde la raíz del repo): bash deploy/redeploy.sh
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO=/usr/share/nginx/html/georriesgo

git -C "$RAIZ" pull --ff-only

cd "$RAIZ/backend"
npm install --omit=dev
if pm2 describe georriesgo-api >/dev/null 2>&1; then
  pm2 restart georriesgo-api --update-env
else
  pm2 start src/server.js --name georriesgo-api
  pm2 save
fi

cd "$RAIZ/frontend"
npm install
npm run build

sudo rm -rf "$DESTINO"
sudo mkdir -p "$DESTINO"
sudo cp -r dist/. "$DESTINO"/
sudo restorecon -R "$DESTINO"
sudo nginx -t
sudo systemctl reload nginx
echo "Listo: pm2 status y http://<IP o dominio>/api/health"
