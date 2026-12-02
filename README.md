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
