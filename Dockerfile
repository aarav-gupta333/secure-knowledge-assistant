FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

# Dependencies first, so a source change does not reinstall them.
COPY package.json package-lock.json* ./
RUN npm install --include=dev

COPY . .
RUN npx tsc -p tsconfig.json

# Cache the embedding model in the image so the first ingest does not download it.
RUN node -e "import('@huggingface/transformers').then(m => m.pipeline('feature-extraction', process.env.SKA_EMBEDDING_MODEL || 'Xenova/bge-small-en-v1.5'))" \
 || echo "model not pre-cached; it will download on first ingest"

EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD curl -fsS http://localhost:8000/health || exit 1

CMD ["node", "dist/src/api/server.js"]
