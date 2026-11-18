# Build context: repository root
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY services/alert-service/src ./services/alert-service/src
ENV PORT=3002
EXPOSE 3002
CMD ["node", "node_modules/tsx/dist/cli.mjs", "services/alert-service/src/index.ts"]
