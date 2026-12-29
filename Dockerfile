FROM node:22-bookworm-slim

# System packages for preview text rendering & bundled crisp fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
    imagemagick \
    fonts-dejavu-core \
    fonts-noto-core \
    fonts-jetbrains-mono \
    bash \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json bun.lock* package-lock.json* ./
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .

ENV NODE_ENV=production
ENV PORT=3000

RUN npm run build

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
