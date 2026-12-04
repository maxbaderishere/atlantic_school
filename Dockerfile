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

# The IDE page and the student module it loads; mc/ sits at the root of the archive
COPY static ./static
COPY pylib ./pylib
RUN python -m zipfile -c static/mc.zip pylib/mc
# Jedi's side of the IDE hints, for the language worker
RUN python -m zipfile -c static/mcide.zip pylib/mcide_hints.py pylib/mcide_check.py

ENV PATH="/app/.venv/bin:$PATH"

EXPOSE 8000

# Bring the database schema up to date, then serve
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn main:app --host 0.0.0.0 --port 8000"]
