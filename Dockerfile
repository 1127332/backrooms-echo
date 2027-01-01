FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# vite build: inlines JS/CSS into dist/index.html (MP3 lazy asset) and writes offline play.html / 后室回声_双击即玩.html with embedded MP3
RUN npm run build && npm prune --omit=dev
ENV PORT=8787 HOST=0.0.0.0
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=4s --start-period=15s --retries=3 \
  CMD wget -q -O - http://127.0.0.1:8787/api/health >/dev/null || exit 1
CMD ["node", "server/index.js"]
