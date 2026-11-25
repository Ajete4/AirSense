# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY services/dashboard-service/src ./services/dashboard-service/src
ENV PORT=3003
EXPOSE 3003
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/dashboard-service/src/index.ts"]
HEALTHCHECK --interval=5s --timeout=3s --retries=12 CMD node -e "fetch('http://localhost:3003/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
