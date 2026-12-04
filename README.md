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

### McIde

Our own plugin (formerly CodingSchoolBridge): the API talks to the world through it over WebSocket,
and it runs each student's commands from their own queue, round robin.
Build it and see its actions, arguments and error codes in [plugin/README.md](plugin/README.md).
`docker-compose.yml` mounts `plugin/build/libs`, so the `mc` container installs the built jar on start.

Redis (`redis` service) holds the per-user command queue limit of the API.

## Configuration

Copy `.env.example` to `.env` and fill in `RCON_PASSWORD`, `PLUGIN_TOKEN` and `JWT_SECRET`.

## Signing in to the IDE

`/api/execute` needs an access token (JWT) that names the user and their Minecraft nick.
Issue one and open the printed link:

```sh
uv run python -m app.cli token --user-id 1 --nick Steve
docker compose exec api python -m app.cli token --user-id 1 --nick Steve   # inside Docker
```

## Tests

```sh
uv run pytest                 # API
cd plugin && ./gradlew test   # plugin (JUnit + MockBukkit)
```
