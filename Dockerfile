# syntax=docker/dockerfile:1
# --- Build the React frontend ---
FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# --- Runtime: Express API + built frontend + Chromium for PDFs ---
FROM node:22-bookworm-slim
# Set to 1 to also install LibreOffice (needed only for PDFs of uploaded .docx templates; adds ~500 MB)
ARG INSTALL_LIBREOFFICE=0
ENV NODE_ENV=production \
    PORT=5000 \
    CHROME_PATH=/usr/bin/chromium \
    STORAGE_DIR=/data/storage \
    BACKUP_DIR=/data/backups
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-core fonts-dejavu-core ca-certificates curl \
 && if [ "$INSTALL_LIBREOFFICE" = "1" ]; then apt-get install -y --no-install-recommends libreoffice-writer-nogui; fi \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY backend/ ./
COPY --from=web /web/dist /app/frontend/dist
RUN mkdir -p /data/storage /data/backups
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD curl -fs http://localhost:${PORT:-5000}/api/health || exit 1
CMD ["node", "src/server.js"]
