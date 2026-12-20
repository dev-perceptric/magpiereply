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


def test_drafting_models_default_and_are_priced():
    config = load_config(dict(REQUIRED))
    assert config.builder_model == "claude-sonnet-5-5"
    assert config.ask_model == "claude-haiku-5-5"
    assert load_config({**REQUIRED, "ASK_MODEL": "claude-sonnet-5-5"}).ask_model == "claude-sonnet-5-5"


def test_unpriced_builder_model_stops_start():
    with pytest.raises(RuntimeError, match="BUILDER_MODEL must be a model in PRICES"):
        load_config({**REQUIRED, "BUILDER_MODEL": "claude-mystery"})
    with pytest.raises(RuntimeError, match="ASK_MODEL must be a model in PRICES"):
        load_config({**REQUIRED, "ASK_MODEL": "claude-mystery"})
