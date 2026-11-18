# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY services/ingest-service/src ./services/ingest-service/src
ENV PORT=3001
EXPOSE 3001
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/ingest-service/src/index.ts"]
