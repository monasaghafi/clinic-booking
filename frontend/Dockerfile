# ---- build the Angular app (browser bundle + server render) ----
FROM node:20-alpine AS build

# Optional: an npm mirror if registry.npmjs.org is slow or blocked where you
# build, e.g. docker compose build --build-arg NPM_REGISTRY=https://mirror.example/
ARG NPM_REGISTRY=https://registry.npmjs.org/

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --registry=${NPM_REGISTRY}
COPY . .
RUN npx ng build --configuration production

# ---- run the Node server: renders public pages for search engines, ----
# ---- serves the built files, and the app shell for signed-in areas  ----
FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist/frontend ./dist/frontend
ENV NODE_ENV=production \
    PORT=4000 \
    # Where this server reaches the API, and the public address of the site.
    API_INTERNAL_URL=http://backend:8000 \
    SITE_URL=http://localhost:4200
EXPOSE 4000
USER node
CMD ["node", "dist/frontend/server/server.mjs"]
