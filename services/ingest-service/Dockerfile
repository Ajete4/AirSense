# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY shared ./shared
COPY services/ingest-service/src ./services/ingest-service/src
ENV PORT=3001
EXPOSE 3001
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/ingest-service/src/index.ts"]
HEALTHCHECK --interval=5s --timeout=3s --retries=12 CMD node -e "fetch('http://localhost:3001/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
