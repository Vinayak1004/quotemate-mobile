# syntax=docker/dockerfile:1.7
FROM ghcr.io/puppeteer/puppeteer:23.5.0 AS base
USER root
RUN corepack enable
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* turbo.json tsconfig.base.json ./
COPY apps/pdf-worker/package.json apps/pdf-worker/package.json
COPY packages/pdf-templates/package.json packages/pdf-templates/package.json
COPY packages/utils/package.json packages/utils/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter @quotemate/pdf-worker build

FROM ghcr.io/puppeteer/puppeteer:23.5.0 AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/apps/pdf-worker/dist ./dist
COPY --from=build /repo/apps/pdf-worker/node_modules ./node_modules
COPY --from=build /repo/apps/pdf-worker/package.json ./package.json
EXPOSE 5000
CMD ["node","dist/main.js"]
