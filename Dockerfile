FROM node:24-bookworm-slim AS build

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@12.15.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/workbench/package.json apps/workbench/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/mailpit-client/package.json packages/mailpit-client/package.json

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build
RUN pnpm deploy --filter @mpw/workbench --prod /prod/workbench

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build --chown=node:node /prod/workbench ./
RUN mkdir -p /workspace/.workbench && chown -R node:node /workspace

USER node
EXPOSE 8080

CMD ["node", "dist/server/main.js"]
