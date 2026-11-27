FROM node:24.22.3-bookworm-slim AS workspace
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@12.23.0
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile

FROM workspace AS api
RUN pnpm db:generate && pnpm --filter @promethee/api build && mkdir /data && chown node:node /data
ENV API_HOST=0.0.0.0 API_PORT=3001 DATABASE_URL=file:/data/promethee.db NODE_ENV=production
USER node
CMD ["node", "apps/api/dist/server.js"]

FROM workspace AS web-build
RUN pnpm --filter @promethee/web build

FROM nginxinc/nginx-unprivileged:stable-bookworm AS web
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=web-build /app/apps/web/dist /usr/share/nginx/html
