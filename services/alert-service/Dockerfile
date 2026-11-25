# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY shared ./shared
COPY services/alert-service/src ./services/alert-service/src
ENV PORT=3002
EXPOSE 3002
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/alert-service/src/index.ts"]
HEALTHCHECK --interval=5s --timeout=3s --retries=12 CMD node -e "fetch('http://localhost:3002/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
