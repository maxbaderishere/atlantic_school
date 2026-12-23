# Atlantic School

[English](README.md) · [Русский](README.ru.md) · **Português**

Uma escola de programação dentro do Minecraft: o site, a API e os plugins do servidor. O aluno escreve código no
navegador, em Python ou com blocos, e esse código constrói e transforma o mundo de um servidor Paper de verdade
enquanto ele joga.

Site da escola: <https://atlantic-school.com.br/>. O cadastro lá exige um código de convite.

```python
x, y, z = mc.get_player_pos()
for i in range(10):
    mc.place(x + i, y, z, "gold_block")
mc.message("Pronto!")
```

## O que tem aqui

**Para o aluno**

- **McConstructor** (`/next/blocks`): linguagem de blocos baseada em Blockly para os alunos mais novos. Os blocos
  viram o mesmo Python e seguem o mesmo caminho; o aluno não vê o Python.
- **IDE de Python** (`/next/ide`): editor Monaco, Python rodando direto no navegador (Pyodide em um worker),
  sugestões e verificação de erros antes de executar (Jedi), botão de parar, projetos com vários arquivos.
- **Aulas** no McConstructor: painel lateral com teoria, tarefas, dicas e progresso.
- **Galeria** (`/next/gallery`): o aluno envia um projeto, um administrador avalia e depois todos podem ver.
- **Terreno próprio** no mundo do Minecraft: é nele que o aluno constrói, por código ou à mão, e dá para convidar
  amigos para construir junto (`/plot`).
- **Conta pessoal** (`/next/account`) com perfil e avatar.

**Para a escola**

- **Página para os pais** (`/`): sobre o curso, com agendamento de aula experimental pelo WhatsApp.
- **Painel do professor** (`/next/teacher`): agenda e grupos; o administrador também vê as pessoas e a avaliação
  da galeria.
- **Comandos do professor no jogo**: `/lesson start` e `/lesson end` para uma aula da agenda, `/build` para
  permitir ou proibir a construção à mão.

O site está em português (padrão) e russo.

**Por dentro**

- **Pacote `atlantic_school`** (`mc` no código do aluno): blocos, criaturas, efeitos, jogador. As funções são
  síncronas, os erros são fáceis de entender (`mc.errors`) e as sugestões estão em russo e português.
- **API em FastAPI**: login com usuário e senha (JWT + cookie de refresh), papéis, projetos, agenda, galeria,
  terrenos e uma fila de comandos por usuário no Redis.
- **Plugins Paper** (`plugin/`): o McIde executa os comandos dos alunos em rodízio (round robin, com limite de
  blocos por tick), o Core cuida do mundo da escola e dos terrenos, e o Classroom, das regras da escola no jogo.

## O caminho de um comando

```
IDE: worker do Pyodide ──XHR síncrono + Bearer JWT──▶ POST /api/execute ──▶ verificação do token ──▶ vaga na fila (Redis)
  ──▶ CommandDispatcher ──▶ WorldService / PlayerService (jogador = nick do token)
  ──▶ McClient (WebSocket) ──▶ McIde: fila do aluno ──▶ TaskScheduler ──▶ mundo
```

Mais detalhes: a IDE em [docs/architecture.md](docs/architecture.md) e os plugins em
[plugin/README.md](plugin/README.md) (ambos em russo).

## Tecnologias

| Parte | Tecnologias |
|---|---|
| Backend | Python 3.14, FastAPI, Pydantic v2, SQLAlchemy (async) + Alembic, PostgreSQL, Redis, PyJWT, Argon2id; dependências com `uv` |
| Plugins | Java 21, Paper API 1.21.4, Gradle, JUnit 5 + MockBukkit |
| Site e IDE | `web/`: Vite, React 19, TypeScript, Astryx, Pyodide, Monaco, Blockly 13, FullCalendar, Vitest |
| Servidor | Docker Compose: Paper (`itzg/minecraft-server`, LuckPerms, FastAsyncWorldEdit), api, web (frontend e entrada do site), redis, db, caddy (HTTPS); playit e ngrok para testes sem IP público |

## Como começar

É preciso ter Docker, JDK 21 (ou Docker para compilar os plugins) e, para trabalhar fora do Docker, `uv` e Node 22+.

1. **Configuração.** Copie `.env.example` para `.env` e preencha `RCON_PASSWORD`, `PLUGIN_TOKEN`, `JWT_SECRET`
   (no mínimo 32 caracteres) e `POSTGRES_PASSWORD`. O próprio `.env.example` explica como gerar os segredos.
   Os limites dos alunos (tamanho da fila, blocos por requisição etc.) também ficam lá.

2. **Plugins.** Compile os jars; o `docker-compose.yml` monta `plugin/build/libs` no servidor:

   ```sh
   cd plugin && ./gradlew build
   ```

3. **Execução.** Servidor de Minecraft, API, frontend, Redis e PostgreSQL; o `api` aplica as migrações sozinho:

   ```sh
   docker compose up -d
   ```

   O frontend (`web`) e o backend (`api`) são imagens separadas: `docker compose up -d --build web` recompila só
   o frontend, e `--build api`, só o backend.

4. **Usuário.** O comando pede a senha duas vezes:

   ```sh
   docker compose exec api python -m app.cli create-user --username maks --nick Steve
   docker compose exec api python -m app.cli set-role --username maks --role admin   # primeiro administrador
   docker compose exec api python -m app.cli sync-whitelist   # libera o novo nick no Minecraft
   ```

   O aluno também pode se cadastrar em `/next/login#register`. Com `REGISTRATION_INVITE_REQUIRED=true` no `.env`,
   é preciso um código de uso único: `docker compose exec api python -m app.cli create-invite --count 5`.
   Os professores são definidos pelo administrador no site: «Painel do professor» → «Pessoas».

5. Abra <http://localhost:8080/next/> (serviço `web`), entre e escolha Python ou blocos. No Minecraft Java Edition
   **1.21.4**, entre em `localhost:25565` com o mesmo nick: na primeira entrada o aluno recebe um terreno, e sem
   ele o código não roda. A página para os pais fica em <http://localhost:8080/>.

Swagger: <http://localhost:8000/docs> (Authorize → usuário e senha). Exemplos em JSON de todos os comandos estão em
`app/modules/execution/schemas/command_examples.json`.

### API fora do Docker

O servidor de Minecraft, o Redis e o banco continuam no Docker; a API roda localmente com recarga automática.
O `.env` precisa de `DATABASE_URL`, que não tem valor padrão.

```sh
uv sync
uv run alembic upgrade head
uv run atlantic-school dev
```

Use `uv run atlantic-school doctor` para verificar a conexão com o banco de dados, o Redis e o McIde. Depois de instalar as dependências do frontend, execute `uv run atlantic-school lessons validate` para verificar os arquivos das aulas e as soluções. Consulte `uv run atlantic-school --help` para ver os comandos de gerenciamento de contas.

### Frontend

```sh
cd web && npm install
npm run dev        # http://localhost:5173/next/, usa a API em :8000
```

### No servidor

HTTPS é obrigatório: sem ele o navegador não libera `SharedArrayBuffer`, do qual dependem o botão de parar e o `wait()`.

```sh
docker compose --profile proxy up -d --build   # + caddy; DOMAIN e COOKIE_SECURE=true no .env
```

Os jogadores entram no Minecraft pelo endereço do servidor: é preciso um registro DNS e a porta 25565 aberta.
Só entram os nicks que estão no banco (whitelist). Passo a passo: [docs/deploy.md](docs/deploy.md) (em russo).

## Testes e formatação

```sh
uv run pytest                       # API (SQLite em memória e fakeredis no lugar dos serviços reais)
npm --prefix web test               # React e blocos do McConstructor; test:update em web/ atualiza os snapshots
cd plugin && ./gradlew test         # plugins (JUnit + MockBukkit)

uvx ruff format . && uvx ruff check --fix .   # Python: formatação e linter
cd web && npm run format && npm run lint      # frontend: Prettier e ESLint
```

## Estrutura

```
main.py          aplicação FastAPI
app/             API: core (comum), infrastructure (cliente do plugin), modules (um pacote por área)
pylib/           pacote do aluno atlantic_school e sugestões da IDE (o servidor gera o mc.zip a partir dele)
web/             página para os pais, aplicação React, aulas (src/lessons) e testes (Vitest)
plugin/          plugins Paper: api, core, mcide, classroom
migrations/      migrações do Alembic
tests/           testes da API (pytest)
docs/            planos, arquitetura, implantação, auditorias
scripts/         backups do banco e do mundo
assets/          ícone do servidor de Minecraft
mc/              dados do servidor de Minecraft no Docker, fora do git
```

## Documentação

Os documentos estão em russo.

| Documento | Assunto |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | plano de desenvolvimento e situação de cada etapa |
| [docs/architecture.md](docs/architecture.md) | como a IDE funciona: workers, protocolo, parada do programa |
| [plugin/README.md](plugin/README.md) | plugins: compilação, ações, argumentos, códigos de erro |
| [docs/deploy.md](docs/deploy.md) | implantação com HTTPS |
| [docs/adding-a-block.md](docs/adding-a-block.md) | como adicionar um bloco ao McConstructor |
| [docs/writing-lessons.md](docs/writing-lessons.md) | como escrever uma aula |
| [docs/constructor-course.md](docs/constructor-course.md) | curso do McConstructor: plano dos encontros para o professor |
| [docs/testers.md](docs/testers.md) | teste fechado: instruções e checklist |
| [docs/orchestration.md](docs/orchestration.md) | como o trabalho maior é planejado e feito com agentes |
| [CLAUDE.md](CLAUDE.md) | convenções do projeto: novos comandos, erros, limites, projetos |
