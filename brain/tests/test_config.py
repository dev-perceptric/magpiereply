import pytest

from magpie_brain.config import load_config

REQUIRED = {"BRAIN_API_KEY": "k", "ANTHROPIC_API_KEY": "a", "VOYAGE_API_KEY": "v"}


def test_load_config_engine_defaults_to_magpie():
    assert load_config(dict(REQUIRED)).engine == "magpie"


def test_load_config_reads_parlant_engine():
    assert load_config({**REQUIRED, "ENGINE": "parlant"}).engine == "parlant"


def test_load_config_rejects_unknown_engine():
    with pytest.raises(RuntimeError, match="ENGINE must be magpie or parlant"):
        load_config({**REQUIRED, "ENGINE": "rasa"})


def test_load_config_reads_parlant_tool_port():
    assert load_config(dict(REQUIRED)).parlant_tool_port == 8818
    assert load_config({**REQUIRED, "PARLANT_TOOL_PORT": "9911"}).parlant_tool_port == 9911
