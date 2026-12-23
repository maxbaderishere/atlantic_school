"""Operator scenarios for the installed Atlantic School command."""

import importlib
import subprocess
from unittest.mock import AsyncMock, Mock

import pytest


@pytest.mark.xfail(strict=True, reason="Atlantic School CLI")
def test_school_help():
    result = subprocess.run(["atlantic-school", "--help"], capture_output=True, text=True)
    assert result.returncode == 0
    for command in ("doctor", "dev", "lessons", "create-user", "set-role", "sync-whitelist"):
        assert command in result.stdout


@pytest.mark.xfail(strict=True, reason="Atlantic School CLI")
def test_dev_runs_local_api(monkeypatch):
    cli = importlib.import_module("atlantic_school_cli.cli")
    run = Mock(return_value=subprocess.CompletedProcess([], 0))
    monkeypatch.setattr(subprocess, "run", run)
    assert cli.main(["dev", "--port", "8123"]) == 0
    args = run.call_args.args[0]
    assert args[1:] == ["-m", "uvicorn", "main:app", "--reload", "--port", "8123"]


@pytest.mark.xfail(strict=True, reason="Atlantic School CLI")
def test_validation_reports_failure_from_either_suite(monkeypatch):
    cli = importlib.import_module("atlantic_school_cli.cli")
    run = Mock(side_effect=[subprocess.CompletedProcess([], code) for code in (1, 0, 0, 1)])
    monkeypatch.setattr(subprocess, "run", run)
    for _ in range(2):
        assert cli.main(["lessons", "validate"]) != 0
    assert "tests/test_python_lessons.py" in run.call_args_list[0].args[0]
    assert "tests/lessons" in run.call_args_list[1].args[0]


@pytest.mark.xfail(strict=True, reason="Atlantic School CLI")
def test_doctor_reports_all_services_without_leaking_secrets(monkeypatch, capsys):
    cli = importlib.import_module("atlantic_school_cli.cli")
    doctor = importlib.import_module("atlantic_school_cli.doctor")
    monkeypatch.setattr(doctor, "database", AsyncMock(side_effect=OSError("private-value")))
    monkeypatch.setattr(doctor, "redis", AsyncMock())
    monkeypatch.setattr(doctor, "minecraft", AsyncMock())
    assert cli.main(["doctor"]) == 1
    out, err = capsys.readouterr()
    assert "private-value" not in out + err
    assert "Database: FAIL" in out
    assert "Redis: OK" in out
    assert "Minecraft (McIde): OK" in out
    monkeypatch.setattr(doctor, "database", AsyncMock())
    assert cli.main(["doctor"]) == 0
