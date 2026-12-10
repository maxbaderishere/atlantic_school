# The React front end (web/): built here, only its dist/ goes into the image
FROM node:24-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM python:3.14-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

WORKDIR /app

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

# Dependencies first: this layer is rebuilt only when pyproject.toml or uv.lock change
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY main.py alembic.ini ./
COPY app ./app
COPY src ./src
COPY migrations ./migrations

# The IDE pages, and the browser-side Python: the server builds mc.zip, mcide.zip and the
# mc manifest from pylib/ when it starts (app/modules/execution/assets)
COPY static ./static
COPY pylib ./pylib
COPY --from=web /web/dist ./web/dist

ENV PATH="/app/.venv/bin:$PATH"

EXPOSE 8000

# Bring the database schema up to date, then serve. Behind caddy the client address and
# https come in X-Forwarded-*; trusting any sender is safe while docker-compose.yml publishes
# port 8000 on localhost only
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
