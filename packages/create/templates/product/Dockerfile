# One build, two images. The context is the repository root: the install is
# done once for both apps, and each target holds its own output alone.
# Pinned to Bun 1, the major alxia supports.
#
#   docker build --target api -t my-product:api .
#   docker build --target ui -t my-product:ui .

# Every dependency, then both builds: apps/api/dist and apps/ui/build.
FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY package.json bun.lock* ./
COPY apps/api/package.json apps/api/
COPY apps/ui/package.json apps/ui/
# The token of a private registry comes from the BuildKit secret
# npm_token, written to ~/.bunfig.toml for this install alone and removed in
# the same RUN: it is in no layer. Without the secret, the install is anonymous.
RUN --mount=type=secret,id=npm_token \
    if [ -s /run/secrets/npm_token ]; then \
      printf '[install.scopes]\n"@softistx" = { token = "%s", url = "https://registry.npmjs.org/" }\n' "$(cat /run/secrets/npm_token)" > "$HOME/.bunfig.toml"; \
    fi; \
    bun install --frozen-lockfile; status=$?; rm -f "$HOME/.bunfig.toml"; exit $status
COPY . .
RUN bun run build

# Each target runs as Bun's own non-root user, with --no-install: with no
# node_modules, Bun would otherwise fetch a package the build left out from the
# registry at startup, where this fails. Both listen on PORT (3000).
FROM oven/bun:1.5.0-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/apps/api/dist ./dist
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/health || exit 1
CMD ["bun", "--no-install", "dist/server.js"]

FROM oven/bun:1.5.0-alpine AS ui
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/apps/ui/build ./build
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/ || exit 1
CMD ["bun", "--no-install", "build/server/index.js"]
