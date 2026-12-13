# ---- Build: static bundle -------------------------------------------------
FROM node:22-alpine AS build

RUN npm install --global pnpm@12.15.0

WORKDIR /app

# Install before copying the sources so the dependency layer survives app edits.
# pnpm-workspace.yaml carries the pnpm release-age policy.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# ---- Runtime: Caddy serves the bundle and proxies Mailpit -----------------
FROM caddy:2-alpine AS runtime

COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
COPY LICENSE THIRD-PARTY-NOTICES.md /licenses/

EXPOSE 8080
