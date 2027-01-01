FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm typecheck && pnpm test && pnpm exec vite build --config vite.render.config.ts
FROM nginx:stable-alpine
COPY infra/deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-render /usr/share/nginx/html
