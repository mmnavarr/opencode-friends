# Multi-stage Dockerfile for Bun server
# Stage 1: Builder
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy workspace files
COPY package.json bun.lockb ./
COPY packages/shared ./packages/shared
COPY packages/server ./packages/server

# Install all dependencies (including dev)
RUN bun install

# Build TypeScript
RUN bun run --filter server build

# Stage 2: Runtime (slim image)
FROM oven/bun:1-slim

WORKDIR /app

# Copy only production dependencies and built files from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/server/dist ./packages/server/dist
COPY --from=builder /app/packages/server/package.json ./packages/server/
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/

# Expose port
EXPOSE 8787

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8787/health || exit 1

# Start server
CMD ["bun", "run", "packages/server/dist/index.js"]
