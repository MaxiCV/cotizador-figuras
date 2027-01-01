# Se construye con Software/ como contexto: necesita el lockfile y los paquetes shared y db.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY db/package.json db/
COPY api/package.json api/
RUN npm ci --no-audit --no-fund -w api
COPY shared shared
COPY db db
COPY api api
RUN npm run build -w api

FROM node:24-alpine AS runtime
ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY db/package.json db/
COPY api/package.json api/
RUN npm ci --no-audit --no-fund --omit=dev -w api && npm cache clean --force
# Node.js ejecuta shared y db como TypeScript, sin compilarlos.
COPY shared/src shared/src
COPY db/src db/src
COPY db/migrations db/migrations
COPY --from=build /app/api/dist api/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=5s --start-period=30s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1:3000/api/v1/health || exit 1
# La API es la única que usa la base, así que aplica las migraciones pendientes antes de atender.
CMD ["sh", "-c", "node db/src/cli.ts migrate && exec node --enable-source-maps api/dist/main.js"]
