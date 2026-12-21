"""Profile lists reach the AI (and its quotes) as plain text, not a Python list literal."""

from types import SimpleNamespace

from app.services import job_analyses


def test_project_technologies_read_as_plain_text():
    record = SimpleNamespace(
        requirements_revision=1,
        requirements_must_have=[],
        requirements_nice_to_have=[],
        confirmed_requirements=[],
        source_text="",
    )
    profile = SimpleNamespace(
        revision=1,
        permission_revision=1,
        ai_permissions={},
        projects=[
            {
                "id": "6f1c2b8e-1d2a-4c3b-9e4f-5a6b7c8d9e0f",
                "name": "Supplier catalogue importer",
                "technologies": ["Python", "PostgreSQL", "pytest"],
            }
        ],
        desired_positions=["Backend developer", "Python developer"],
    )
    data, _ = job_analyses.comparison_inputs(record, profile)
    texts = [entry["text"] for entry in data["profile"]]
    assert any("Python, PostgreSQL, pytest" in text for text in texts)
    assert "Backend developer, Python developer" in texts
    assert not any("['" in text for text in texts)
