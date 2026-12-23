# Atlantic School

**English** · [Русский](README.ru.md) · [Português](README.pt-br.md)

A coding school inside Minecraft: the website, the API and the server plugins. Students write code in the
browser, in Python or with blocks, and that code builds and changes the world of a real Paper server while
they are playing on it.

School website: <https://atlantic-school.com.br/>. Signing up there takes an invite code.

```python
x, y, z = mc.get_player_pos()
for i in range(10):
    mc.place(x + i, y, z, "gold_block")
mc.message("Done!")
```

## What's inside

**For students**

- **McConstructor** (`/next/blocks`): a block language built on Blockly for younger students. Blocks turn
  into the same Python and take the same path; the student never sees the Python.
- **Python IDE** (`/next/ide`): the Monaco editor, Python running right in the browser (Pyodide in a worker),
  hints and error checks before the program runs (Jedi), a Stop button, projects with several files.
- **Lessons** in McConstructor: a side panel with theory, tasks, hints and progress.
- **Gallery** (`/next/gallery`): a student sends in a project, an admin checks it, and then everyone can see it.
- **A plot of their own** in the Minecraft world: both code and hand building happen there, and friends can be
  invited to build together (`/plot`).
- **Personal account** (`/next/account`) with a profile and an avatar.

**For the school**

- **Landing page for parents** (`/`): about the course, with trial lesson sign-up through WhatsApp.
- **Teacher panel** (`/next/teacher`): the schedule and groups; admins also get people and the gallery review.
- **Teacher commands in the game**: `/lesson start` and `/lesson end` for a lesson from the schedule, `/build`
  to allow or forbid building by hand.

The website is in Portuguese (the default) and Russian.

**Under the hood**

- **The `atlantic_school` package** (`mc` in the student's code): blocks, entities, effects, the player.
  Functions are synchronous, errors are easy to understand (`mc.errors`), hints are in Russian and Portuguese.
- **FastAPI backend**: sign-in with a username and password (JWT + refresh cookie), roles, projects, the
  schedule, the gallery, plots, and a command queue for each user in Redis.
- **Paper plugins** (`plugin/`): McIde runs the students' commands in turn (round robin, with a block budget
  per tick), Core keeps the school world and the plots, Classroom holds the school rules in the game.

## The path of a command

```
IDE: Pyodide worker ──sync XHR + Bearer JWT──▶ POST /api/execute ──▶ token check ──▶ queue slot (Redis)
  ──▶ CommandDispatcher ──▶ WorldService / PlayerService (player = nickname from the token)
  ──▶ McClient (WebSocket) ──▶ McIde: the student's queue ──▶ TaskScheduler ──▶ world
```

More: the IDE in [docs/architecture.md](docs/architecture.md), the plugins in [plugin/README.md](plugin/README.md)
(both in Russian).

## Stack

| Part | Technologies |
|---|---|
| Backend | Python 3.14, FastAPI, Pydantic v2, SQLAlchemy (async) + Alembic, PostgreSQL, Redis, PyJWT, Argon2id; dependencies managed with `uv` |
| Plugins | Java 21, Paper API 1.21.4, Gradle, JUnit 5 + MockBukkit |
| Website and IDE | `web/`: Vite, React 19, TypeScript, Astryx, Pyodide, Monaco, Blockly 13, FullCalendar, Vitest |
| Server | Docker Compose: Paper (`itzg/minecraft-server`, LuckPerms, FastAsyncWorldEdit), api, web (front end and site entry), redis, db, caddy (HTTPS); playit and ngrok for testing without a public IP |

## Quick start

You need Docker, JDK 21 (or Docker to build the plugins) and, to work outside Docker, `uv` and Node 22+.

1. **Settings.** Copy `.env.example` to `.env` and fill in `RCON_PASSWORD`, `PLUGIN_TOKEN`, `JWT_SECRET`
   (at least 32 characters) and `POSTGRES_PASSWORD`. `.env.example` itself explains how to generate the
   secrets. The limits for students (queue size, blocks per request and so on) are there too.

2. **Plugins.** Build the jars; `docker-compose.yml` mounts `plugin/build/libs` into the server:

   ```sh
   cd plugin && ./gradlew build
   ```

3. **Launch.** The Minecraft server, API, front end, Redis and PostgreSQL; `api` applies the migrations itself:

   ```sh
   docker compose up -d
   ```

   The front end (`web`) and the backend (`api`) are separate images: `docker compose up -d --build web`
   rebuilds only the front end, `--build api` only the backend.

4. **User.** The command asks for the password twice:

   ```sh
   docker compose exec api python -m app.cli create-user --username maks --nick Steve
   docker compose exec api python -m app.cli set-role --username maks --role admin   # the first admin
   docker compose exec api python -m app.cli sync-whitelist   # let the new nickname into Minecraft
   ```

   Students can also sign up themselves at `/next/login#register`. With `REGISTRATION_INVITE_REQUIRED=true`
   in `.env` that takes a single-use code: `docker compose exec api python -m app.cli create-invite --count 5`.
   An admin appoints teachers on the website, on the People tab of the teacher panel.

5. Open <http://localhost:8080/next/> (the `web` service), sign in and choose Python or blocks. In Minecraft
   Java Edition **1.21.4**, join `localhost:25565` with the same nickname: the first time a student joins,
   they get a plot, and code does not run without one. The landing page is at <http://localhost:8080/>.

Swagger: <http://localhost:8000/docs> (Authorize → username and password). JSON examples of every command are
in `app/modules/execution/schemas/command_examples.json`.

### API outside Docker

The Minecraft server, Redis and the database stay in Docker; the API runs locally with auto-reload.
`.env` must set `DATABASE_URL`, which has no default.

```sh
uv sync
uv run alembic upgrade head
uv run atlantic-school dev
```

Use `uv run atlantic-school doctor` to check the database, Redis and McIde. After installing the frontend dependencies, run `uv run atlantic-school lessons validate` to check lesson files and solutions. See `uv run atlantic-school --help` for account commands.

### Front end

```sh
cd web && npm install
npm run dev        # http://localhost:5173/next/, uses the API on :8000
```

### On a server

HTTPS is required: without it the browser does not provide `SharedArrayBuffer`, which Stop and `wait()` rely on.

```sh
docker compose --profile proxy up -d --build   # + caddy; DOMAIN and COOKIE_SECURE=true in .env
```

Players join Minecraft by the server's address, so you need a DNS record and port 25565 open. Only nicknames
from the database can join (whitelist). Step by step: [docs/deploy.md](docs/deploy.md) (in Russian).

## Tests and formatting

```sh
uv run pytest                       # API (in-memory SQLite and fakeredis instead of the real services)
npm --prefix web test               # React and the McConstructor blocks; test:update in web/ updates snapshots
cd plugin && ./gradlew test         # plugins (JUnit + MockBukkit)

uvx ruff format . && uvx ruff check --fix .   # Python: formatting and linting
cd web && npm run format && npm run lint      # front end: Prettier and ESLint
```

## Structure

```
main.py          the FastAPI application
app/             API: core (shared), infrastructure (plugin client), modules (a package per area)
pylib/           the student package atlantic_school and the IDE hints (the server builds mc.zip from it)
web/             landing page, React application, lessons (src/lessons) and tests (Vitest)
plugin/          Paper plugins: api, core, mcide, classroom
migrations/      Alembic migrations
tests/           API tests (pytest)
docs/            plans, architecture, deployment, audits
scripts/         backups of the database and the world
assets/          the Minecraft server icon
mc/              Minecraft server data in Docker, not in git
```

## Documentation

The documents are in Russian.

| Document | About |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | the development plan and the status of each stage |
| [docs/architecture.md](docs/architecture.md) | how the IDE works: workers, the protocol, Stop |
| [plugin/README.md](plugin/README.md) | the plugins: building, actions, arguments, error codes |
| [docs/deploy.md](docs/deploy.md) | deployment with HTTPS |
| [docs/adding-a-block.md](docs/adding-a-block.md) | how to add a block to McConstructor |
| [docs/writing-lessons.md](docs/writing-lessons.md) | how to write a lesson |
| [docs/constructor-course.md](docs/constructor-course.md) | the McConstructor course: a session plan for teachers |
| [docs/testers.md](docs/testers.md) | closed testing: instructions and a checklist |
| [docs/orchestration.md](docs/orchestration.md) | how larger work is planned and done with agents |
| [CLAUDE.md](CLAUDE.md) | project conventions: new commands, errors, limits, projects |
