# =============================================================================
# Stage 1: Base configuration
# =============================================================================
FROM oven/bun:1.2.2-slim AS base

ENV NODE_ENV=production
ENV BUN_INSTALL_CACHE_DIR=/tmp/bun-cache

WORKDIR /usr/src/app

RUN apt-get update && apt-get install -y \
    wget \
    ca-certificates \
    dumb-init \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# =============================================================================
# Stage 2: Dependencies installation
# =============================================================================
FROM base AS deps

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile --production --no-cache

# =============================================================================
# Stage 3: Build stage
# =============================================================================
FROM base AS builder

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile --no-cache

COPY src ./src
COPY tsconfig.json ./

RUN bun run build

RUN test -d .mastra/output || (echo "Build failed: .mastra/output not found" && exit 1)

# =============================================================================
# Stage 4: Production runtime
# =============================================================================
FROM oven/bun:1.2.2-slim AS production

ENV NODE_ENV=production
ENV BUN_INSTALL_CACHE_DIR=/tmp/bun-cache

WORKDIR /usr/src/app

RUN apt-get update && apt-get install -y \
    wget \
    ca-certificates \
    dumb-init \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/.mastra ./.mastra
COPY --from=builder /usr/src/app/package.json ./

EXPOSE 4111

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:4111/health || exit 1

ENTRYPOINT ["dumb-init", "--"]

CMD ["bun", "run", ".mastra/output/index.mjs"]
