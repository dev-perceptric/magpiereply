import importlib.metadata


def test_parlant_imports_offline():
    import parlant.sdk as p

    assert p.Server
    assert p.tool
    assert p.ToolResult
    assert p.MATCH_ALWAYS is not None
    assert importlib.metadata.version("parlant") == "4.0.9"
