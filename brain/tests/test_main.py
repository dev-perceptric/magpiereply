import os
import socket
import subprocess
import sys
import textwrap
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import magpie_brain.main as main
from magpie_brain.engine import ReplyRequest

from parlant_fakes import TurnReact, fake_host, free_port
from test_engine import ScriptedClaude, block

BRAIN_DIR = Path(__file__).resolve().parent.parent
HEADERS = {"Authorization": "Bearer brain-key"}
BODY = {
    "team_id": "team-a",
    "customer": {"id": "9", "email": "maya.chen@example.com", "verified": True},
    "history": [{"role": "customer", "content": "How long do refunds take?"}],
}


@pytest.fixture
def brain_env(monkeypatch):
    monkeypatch.setenv("BRAIN_API_KEY", "brain-key")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "anthropic-key")
    monkeypatch.setenv("VOYAGE_API_KEY", "voyage-key")
    monkeypatch.setenv("STRIPE_MODE", "none")
    monkeypatch.setenv("MASK_PERSONAL_DATA", "off")
    monkeypatch.delenv("ENGINE", raising=False)
    # The reranker loads a model from disk; no test here searches articles.
    monkeypatch.setattr(main, "flashrank_reranker", lambda model, cache: None)


def test_main_uses_magpie_by_default(brain_env, monkeypatch):
    asked: list[ReplyRequest] = []

    async def fake_run_reply(body, knowledge, stripe, claude, model, review_model, mask):
        asked.append(body)
        return {"reply": "from magpie"}

    monkeypatch.setattr(main, "run_reply", fake_run_reply)

    with TestClient(main.create_app()) as client:
        response = client.post("/magpie/reply", json=BODY, headers=HEADERS)

    assert response.status_code == 200
    assert response.json() == {"reply": "from magpie"}
    assert [body.team_id for body in asked] == ["team-a"]


def test_healthz_reports_engine(brain_env):
    with TestClient(main.create_app()) as client:
        assert client.get("/healthz").json() == {"status": "healthy", "engine": "magpie"}


def test_magpie_engine_never_imports_parlant(tmp_path):
    """The default engine doesn't pay for importing Parlant or create its home directory."""
    script = textwrap.dedent(
        """
        import sys
        import magpie_brain.main as main
        main.flashrank_reranker = lambda model, cache: None
        main.create_app()
        loaded = sorted(name for name in sys.modules if name == "parlant" or name.startswith(("parlant.", "magpie_brain.parlant")))
        print(loaded)
        """
    )
    env = {
        **os.environ,
        "DATA_DIR": str(tmp_path),
        "BRAIN_API_KEY": "k",
        "ANTHROPIC_API_KEY": "a",
        "VOYAGE_API_KEY": "v",
        "STRIPE_MODE": "none",
        "MASK_PERSONAL_DATA": "off",
    }
    env.pop("ENGINE", None)
    env.pop("PARLANT_HOME", None)

    result = subprocess.run([sys.executable, "-c", script], cwd=BRAIN_DIR, env=env, capture_output=True, text=True, timeout=120)

    assert result.returncode == 0, result.stderr
    assert result.stdout.strip().splitlines()[-1] == "[]"
    assert not (tmp_path / "parlant").exists()


def test_main_uses_parlant_when_engine_is_parlant(brain_env, monkeypatch):
    import magpie_brain.parlant_engine as parlant_engine

    monkeypatch.setenv("ENGINE", "parlant")
    react = TurnReact(reply=lambda prompt: "Refunds take 5 to 10 business days.\n\nSources: none")
    tool_port = free_port()
    hosts = []

    def start_fake_host(config):
        host = fake_host(tool_port, react=react)
        hosts.append(host)
        return host

    monkeypatch.setattr(parlant_engine, "production_host", start_fake_host)
    claude = ScriptedClaude(
        [[block("tool_use", id="r1", name="report", input={"unsupported": [], "handoff_note": "", "attack": False})]]
    )
    monkeypatch.setattr(main.anthropic, "AsyncAnthropic", lambda: claude)

    with TestClient(main.create_app()) as client:
        [host] = hosts
        assert host.server._finished_setup
        response = client.post("/magpie/reply", json=BODY, headers=HEADERS)

    assert response.status_code == 200
    out = response.json()
    assert out["reply"] == "Refunds take 5 to 10 business days."
    assert out["check"] == {"passed": True, "unsupported": []}
    assert react.prompts
    # The lifespan stopped Parlant: its tool port is free again.
    with socket.socket() as probe:
        assert probe.connect_ex(("127.0.0.1", tool_port)) != 0


def test_ask_and_draft_need_the_key(brain_env):
    client = TestClient(main.create_app())
    ask = {"team_id": "t", "request": "hi", "train": {}}
    draft = {"team_id": "t", "section": "guidance", "train": {}}
    for path, body in (("/magpie/ask", ask), ("/magpie/draft", draft)):
        assert client.post(path, json=body).status_code == 401
        assert client.post(path, json=body, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.post("/magpie/draft", json={**draft, "section": "basics"}, headers=HEADERS).status_code == 422
