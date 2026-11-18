# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY services/dashboard-service/src ./services/dashboard-service/src
ENV PORT=3003
EXPOSE 3003
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/dashboard-service/src/index.ts"]
