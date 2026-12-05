# coding_school_api

## Minecraft server

Paper 1.21.4 in Docker (`itzg/minecraft-server`), see `docker-compose.yml`.
Server data lives in `./mc` (not tracked by git).

```sh
docker compose up -d
```

### Plugins

Plugins are listed in `PLUGINS` in `docker-compose.yml` and downloaded on container start.

| Plugin | Version | Source |
|---|---|---|
| LuckPerms (Bukkit) | 5.5.93 | https://luckperms.net/download |
| WorldEdit (Bukkit) | 7.4.6 | https://modrinth.com/plugin/worldedit |

### McIde

Our own plugin (formerly CodingSchoolBridge): the API talks to the world through it over WebSocket,
and it runs each student's commands from their own queue, round robin.
Build it and see its actions, arguments and error codes in [plugin/README.md](plugin/README.md).
`docker-compose.yml` mounts `plugin/build/libs`, so the `mc` container installs the built jars (McIde and
Classroom, a second plugin for the school's rules in the game) on start.

Redis (`redis` service) holds the per-user command queue limit of the API.

## Configuration

Copy `.env.example` to `.env` and fill in `RCON_PASSWORD`, `PLUGIN_TOKEN`, `JWT_SECRET` (at least 32 characters)
and `POSTGRES_PASSWORD`; for running the API, Alembic or `app.cli` outside Docker also `DATABASE_URL`
(no default: it holds the database password). The `db` service is PostgreSQL; the `api` container applies the migrations on start.

## Signing in to the IDE

Users sign in with a login and password at `/login`; the IDE is at `/ide`. Create a user
(the password is asked twice) and change a password later the same way:

```sh
docker compose exec api python -m app.cli create-user --username maks --nick Steve
docker compose exec api python -m app.cli set-password --username maks
uv run python -m app.cli create-user --username maks --nick Steve   # API run locally
```

The login gives a 15-minute access token and keeps the session in an HttpOnly refresh cookie,
so a page reload stays signed in. In Swagger (`/docs`) press Authorize and enter the login and password.
JSON examples of every command are in `app/schemas/command_examples.json` and in Swagger.

## Tests

```sh
uv run pytest                 # API
cd plugin && ./gradlew test   # plugin (JUnit + MockBukkit)
```
