# The sales app: the BFF, which also serves the built mobile web app.
# Build from the repository root: docker build -f bff/Dockerfile .
FROM node:24-alpine AS mobile
WORKDIR /mobile
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY mobile/ ./
RUN npm run build

FROM node:24-alpine AS bff
WORKDIR /bff
COPY bff/package.json bff/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY bff/ ./
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production STATIC_DIR=/app/public
WORKDIR /app
COPY --from=bff /bff/package.json ./
COPY --from=bff /bff/node_modules ./node_modules
COPY --from=bff /bff/dist ./dist
COPY --from=mobile /mobile/dist ./public
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
