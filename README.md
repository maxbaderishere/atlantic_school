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

### CodingSchoolBridge

Our own plugin: the API talks to the world through it over WebSocket.
Build it and see its actions, arguments and error codes in [plugin/README.md](plugin/README.md).
`docker-compose.yml` mounts `plugin/build/libs`, so the `mc` container installs the built jar on start.

## Configuration

Copy `.env.example` to `.env` and fill in `RCON_PASSWORD` and `PLUGIN_TOKEN`.
