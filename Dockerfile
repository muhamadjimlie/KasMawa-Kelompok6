FROM node:20-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app
ENV NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=2000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=60000 \
    NPM_CONFIG_FETCH_TIMEOUT=120000 \
    NPM_CONFIG_MAXSOCKETS=5
COPY package*.json ./
# Cache npm dari host opsional (via build secret) untuk mengurangi ketergantungan jaringan.
RUN --mount=type=secret,id=npmcache,target=/tmp/npmcache,required=false \
    if [ -d /tmp/npmcache ]; then cp -a /tmp/npmcache/. /root/.npm/; fi && \
    npm ci --prefer-offline --no-audit --no-fund
COPY tsconfig.json tsconfig.web.json vite.config.ts vitest.web.config.ts tailwind.config.cjs postcss.config.cjs ./
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
COPY web ./web
RUN npm run build

FROM node:20-alpine AS runtime
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
COPY --from=build /app/node_modules ./node_modules
RUN npm prune --omit=dev --offline --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY prisma ./prisma
COPY config ./config
RUN chown -R node:node /app/node_modules
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/config || exit 1
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/server.js"]
