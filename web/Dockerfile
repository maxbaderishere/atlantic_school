# The React front end as a service of its own (docker-compose.yml, service web): built here,
# served by Caddy, so rebuilding the API image does not rebuild the front end and back.
FROM node:24-slim AS build
WORKDIR /web
# Dependencies first: this layer is rebuilt only when package.json or package-lock.json change
COPY package.json package-lock.json ./
RUN npm ci
COPY . ./
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
EXPOSE 80
