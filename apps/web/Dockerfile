# Build context: monorepo root (run: docker build -f apps/web/Dockerfile .)
# Requires NEXT_PUBLIC_API_URL build arg — the production API base URL.

FROM node:22-alpine AS deps
WORKDIR /app
# Copy workspace manifests for selective dependency install
COPY package.json package-lock.json ./
COPY packages/types/package.json        ./packages/types/
COPY packages/api-client/package.json   ./packages/api-client/
COPY packages/ui/package.json           ./packages/ui/
COPY packages/utils/package.json        ./packages/utils/
COPY apps/web/package.json              ./apps/web/
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY packages/ ./packages/
COPY apps/web/ ./apps/web/
COPY package.json tsconfig.base.json ./
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NODE_ENV=production
RUN npm run build --workspace=@apihub/web

# Standalone output bundles only the traced runtime files — no node_modules copy needed.
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# standalone/ mirrors the monorepo root structure; server.js lives at apps/web/server.js inside it.
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static     ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public            ./apps/web/public

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -qO- http://localhost:3000/ 2>/dev/null | grep -q "<!DOCTYPE html" || exit 1

CMD ["node", "apps/web/server.js"]
