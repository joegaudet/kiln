# The Kiln server of your own (Kiln Tracker FR-30). Build it from the root of the repo:
#   docker build -f server/Dockerfile -t kiln-server .
# Or run it with Postgres: docker compose -f server/compose.yaml up
# esbuild bundles the server and each dependency into one file, so the image has no node_modules.
FROM node:24.11.1-bookworm-slim AS build
WORKDIR /kiln
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@kiln/server..."
RUN pnpm --filter @kiln/server bundle

FROM node:24.11.1-bookworm-slim
WORKDIR /kiln
COPY --from=build /kiln/server/dist/main.mjs ./main.mjs
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "main.mjs"]
