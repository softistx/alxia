# Bun builds the app, and the image holds build/ alone: alxia's plugin
# bundles every dependency into build/server/index.js, alxia's server, which
# runs on Bun with no node_modules. Pinned to Bun 1, the major alxia
# supports.

# Every dependency, then react-router build: build/client and
# build/server/index.js.
FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY package.json bun.lock* bunfig.toml* ./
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

# The build, run as Bun's own non-root user with the start script's
# command, and --no-install: with no node_modules, Bun would otherwise
# fetch a package the build left out from the registry at startup,
# where this fails.
# The server listens on PORT (3000) and HOST (0.0.0.0). On Alpine, about
# 200 MB lighter: build/ is JavaScript, which runs the same on musl. A
# native addon built for glibc alone needs oven/bun:1.5.0 here.
FROM oven/bun:1.5.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/build ./build
USER bun
EXPOSE 3000
CMD ["bun", "--no-install", "build/server/index.js"]
