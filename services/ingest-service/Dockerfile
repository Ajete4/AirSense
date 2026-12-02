
# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY shared ./shared
COPY services/ingest-service/src ./services/ingest-service/src

RUN npx tsc \
    --target ES2022 \
    --module NodeNext \
    --moduleResolution NodeNext \
    --strict \
    --esModuleInterop \
    --skipLibCheck \
    --rootDir . \
    --outDir dist \
    services/ingest-service/src/index.ts


# Stage 2: Production
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist

USER node

EXPOSE 3001

HEALTHCHECK --interval=5s --timeout=3s --retries=12 \
    CMD node -e "fetch('http://localhost:3001/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/services/ingest-service/src/index.js"]
