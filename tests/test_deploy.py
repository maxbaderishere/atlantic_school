"""deploy/deploy.sh: what happens to the school's server when a commit reaches main.

The script runs for real on a clone of a small repository; only ``docker`` is a stand-in
that writes down its calls and fails where a test asks it to.
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).parent.parent / "deploy" / "deploy.sh"

pytestmark = [
    pytest.mark.skipif(
        sys.platform == "win32" or not shutil.which("flock"), reason="the script is for the Linux server"
    ),
    pytest.mark.xfail(strict=True, reason="auto deploy"),
]

DOCKER = """#!/bin/bash
echo "$*" >>"$FAKE_DOCKER/calls"
if [[ -n ${FAIL_ON:-} && "$*" == $FAIL_ON && ! -e $FAKE_DOCKER/failed ]]; then
    touch "$FAKE_DOCKER/failed"
    exit 1
fi
# A new version that starts but does not answer: the site works again after the second start
if [[ -n ${SILENT:-} && "$*" == *wget* && $(grep -c "compose up" "$FAKE_DOCKER/calls") -lt 2 ]]; then
    exit 1
fi
case "$*" in
    "inspect -f {{.Config.Image}} "*) echo "school-${!#}" ;;
    *inspect*) echo "sha256:one" ;;
    *pg_dump*) echo "dump" ;;
esac
"""


class Server:
    """The server's clone of the school with the repository it is updated from."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.origin = root / "origin"
        self.dir = root / "server"
        self.fake = root / "fake"
        (self.fake / "bin").mkdir(parents=True)
        docker = self.fake / "bin" / "docker"
        docker.write_text(DOCKER, encoding="utf-8")
        docker.chmod(0o755)

        self.origin.mkdir()
        self.git(self.origin, "init", "-q", "-b", "main")
        self.first = self.push({"app.py": "1", "Caddyfile": "school", "plugin/Main.java": "1"})
        self.git(root, "clone", "-q", str(self.origin), str(self.dir))

    def git(self, where: Path, *args: str) -> str:
        identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"]
        run = subprocess.run(["git", *identity, *args], cwd=where, check=True, capture_output=True, text=True)
        return run.stdout.strip()

    def push(self, files: dict[str, str], branch: str = "main") -> str:
        """Commit files to a branch of the repository and return the commit."""
        if branch != "main":
            self.git(self.origin, "switch", "-q", "-c", branch)
        for name, text in files.items():
            path = self.origin / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
        self.git(self.origin, "add", ".")
        self.git(self.origin, "commit", "-q", "-m", "change")
        commit = self.git(self.origin, "rev-parse", "HEAD")
        self.git(self.origin, "switch", "-q", "main")
        return commit

    def deploy(
        self, request: str, fail_on: str = "", silent: bool = False
    ) -> subprocess.CompletedProcess[str]:
        """Ask for a deploy the way GitHub Actions does: the request is the SSH command."""
        env = os.environ | {
            "PATH": f"{self.fake / 'bin'}:{os.environ['PATH']}",
            "FAKE_DOCKER": str(self.fake),
            "FAIL_ON": fail_on,
            "SILENT": "yes" if silent else "",
            "SSH_ORIGINAL_COMMAND": request,
            "SCHOOL_DIR": str(self.dir),
            "SCHOOL_BACKUPS": str(self.root / "backups"),
            "SCHOOL_LOG": str(self.root / "deploy.log"),
            "SCHOOL_LOCK": str(self.root / "deploy.lock"),
            "SCHOOL_WAIT_SECONDS": "1",
        }
        return subprocess.run(
            ["bash", str(SCRIPT)], env=env, capture_output=True, text=True, timeout=60, check=False
        )

    @property
    def head(self) -> str:
        return self.git(self.dir, "rev-parse", "HEAD")

    @property
    def calls(self) -> list[str]:
        calls = self.fake / "calls"
        return calls.read_text(encoding="utf-8").splitlines() if calls.exists() else []

    @property
    def backups(self) -> list[Path]:
        return sorted((self.root / "backups").glob("*.dump"))


@pytest.fixture
def server(tmp_path: Path) -> Server:
    assert SCRIPT.exists()
    return Server(tmp_path)


def test_a_commit_of_main_reaches_the_site(server: Server):
    """Maxim pushes to main: the server gets that commit, a backup and the migrations come first."""
    commit = server.push({"app.py": "2"})

    result = server.deploy(commit)

    assert result.returncode == 0, result.stdout + result.stderr
    assert server.head == commit
    assert [backup.read_text() for backup in server.backups] == ["dump\n"]
    steps = [
        next(i for i, call in enumerate(server.calls) if text in call)
        for text in ("compose build", "pg_dump", "alembic upgrade head", "compose up")
    ]
    assert steps == sorted(steps)


def test_children_in_minecraft_are_not_kicked_out(server: Server):
    """A deploy during a lesson touches only the site: not the game, the database or the proxy."""
    server.deploy(server.push({"app.py": "2"}))

    started = [call for call in server.calls if "compose up" in call or "restart" in call]
    assert started == ["compose up -d --no-build --no-deps api web"]


def test_a_change_of_the_plugin_asks_to_update_minecraft_by_hand(server: Server):
    """The plugin needs a restart of the game, so Maxim sees a warning in GitHub and picks the time."""
    result = server.deploy(server.push({"plugin/Main.java": "2"}))

    assert result.returncode == 0
    assert "::warning::" in result.stdout


def test_an_ordinary_change_gives_no_warning(server: Server):
    assert "::warning::" not in server.deploy(server.push({"app.py": "2"})).stdout


def test_edits_made_on_the_server_survive(server: Server):
    """The proxy's Caddyfile on the server has sites that the repository does not know about."""
    (server.dir / "Caddyfile").write_text("school and books", encoding="utf-8")

    assert server.deploy(server.push({"app.py": "2"})).returncode == 0
    assert server.deploy(server.push({"app.py": "3"}), fail_on="compose build*").returncode != 0

    assert (server.dir / "Caddyfile").read_text(encoding="utf-8") == "school and books"


def test_a_commit_that_would_overwrite_a_server_edit_is_refused(server: Server):
    (server.dir / "Caddyfile").write_text("school and books", encoding="utf-8")

    result = server.deploy(server.push({"Caddyfile": "new"}))

    assert result.returncode != 0
    assert server.head == server.first
    assert (server.dir / "Caddyfile").read_text(encoding="utf-8") == "school and books"
    assert not any("compose" in call for call in server.calls)


@pytest.mark.parametrize("step", ["compose build*", "*pg_dump*", "*alembic*"])
def test_a_failure_before_the_start_leaves_the_site_as_it_was(server: Server, step: str):
    result = server.deploy(server.push({"app.py": "2"}), fail_on=step)

    assert result.returncode != 0
    assert server.head == server.first
    assert not any("compose up" in call for call in server.calls)


@pytest.mark.parametrize("broken", [{"fail_on": "compose up*"}, {"silent": True}])
def test_the_previous_version_comes_back_when_the_new_one_does_not_work(server: Server, broken: dict):
    """The new version does not start or does not answer: children get the site that worked before."""
    result = server.deploy(server.push({"app.py": "2"}), **broken)

    assert result.returncode != 0
    assert "the previous one is back" in result.stdout
    assert server.head == server.first
    assert len([call for call in server.calls if "compose up" in call]) == 2


def test_a_slow_start_is_not_a_failure(server: Server):
    """The API needs a few seconds to start: the first unanswered request does not undo the deploy."""
    commit = server.push({"app.py": "2"})

    assert server.deploy(commit, fail_on="*wget*mc-api*").returncode == 0
    assert server.head == commit


@pytest.mark.parametrize("request_", ["", "main", "bash -i", "0" * 39, "$(reboot)"])
def test_the_key_runs_nothing_but_a_deploy(server: Server, request_: str):
    """Whoever steals the key from GitHub cannot run a command of their own on the server."""
    assert server.deploy(request_).returncode != 0
    assert server.calls == []


def test_a_commit_outside_main_is_refused(server: Server):
    assert server.deploy(server.push({"app.py": "evil"}, branch="other")).returncode != 0
    assert server.head == server.first
    assert server.calls == []


def test_an_older_commit_does_not_roll_the_site_back(server: Server):
    """Two pushes in a row: the slower run of the first one comes last and changes nothing."""
    newer = server.push({"app.py": "2"})
    server.deploy(newer)

    assert server.deploy(server.first).returncode == 0
    assert server.head == newer


def test_details_stay_on_the_server(server: Server):
    """The log of GitHub Actions is public: it shows the steps, not the output of the commands."""
    result = server.deploy(server.push({"app.py": "2"}), fail_on="compose build*")

    assert str(server.root) not in result.stdout.replace(str(server.root / "deploy.log"), "")
    assert (server.root / "deploy.log").stat().st_mode & 0o077 == 0
