"""Model-agnostic report layer: role-typed interview selection, one repair round,
no output-token limit and bounded retries of transient provider failures."""

import asyncio
import json
import logging
from contextlib import asynccontextmanager

import pytest
from tests.test_report_responses_protocol import text_settings

from app.services import interview_text as text
from app.services.report_output import citation_choices, output_schema

INTERVIEW_SOURCES = [
    {
        "id": "transcript:answer:0",
        "kind": "transcript",
        "role": "candidate",
        "text": "I checked the query plan. I did not record latency.",
    },
    {
        "id": "transcript:question:0",
        "kind": "transcript",
        "role": "interviewer",
        "text": "What did you observe?",
    },
    {
        "id": "transcript:unknown:0",
        "kind": "transcript",
        "role": "unknown",
        "text": "Somebody said something.",
    },
    {
        "id": "application:one:job_description:0",
        "kind": "requirement",
        "text": "Diagnose production incidents using measurements.",
    },
]


def keys(source_id):
    choices = citation_choices(INTERVIEW_SOURCES, "INTERVIEW")
    return [k for k, v in choices.items() if v["source_id"] == source_id]


def selection(*, answer=None, question=None, citations=None):
    answer = keys("transcript:answer:0")[0] if answer is None else answer
    return {
        "findings": [
            {
                "subject": "candidate",
                "observation": "The answer names a check but no measurement.",
                "interpretation": "A measurement shows how the incident was diagnosed.",
                "action": "Practice stating what you measured and the result.",
                "limitations": "Latency was not recorded.",
                "citations": [] if citations is None else citations,
                "requirement_choice": keys("application:one:job_description:0")[0],
                "coaching": {
                    "version": 1,
                    "kind": "interview",
                    "title": "Name the measurement",
                    "question": question,
                    "answer_choice": answer,
                    "better_answer": "I checked the query plan.",
                },
            }
        ],
        "limitations": [],
    }


def chat(section, finish_reason="stop"):
    content = section if isinstance(section, str) else json.dumps(section)
    return json.dumps(
        {"choices": [{"finish_reason": finish_reason, "message": {"content": content}}]}
    ).encode()


@asynccontextmanager
async def provider(*responses):
    """Serve the given (status, body) pairs in order and record each request."""
    calls, queue = [], list(responses)

    async def handle(reader, writer):
        try:
            headers = await reader.readuntil(b"\r\n\r\n")
            length = int(
                next(
                    line.split(b":", 1)[1]
                    for line in headers.split(b"\r\n")
                    if line.lower().startswith(b"content-length:")
                )
            )
            calls.append(json.loads(await reader.readexactly(length)))
            status, body = queue.pop(0)
            writer.write(
                f"HTTP/1.1 {status} X\r\nContent-Type: application/json\r\n"
                f"Content-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode()
                + body
            )
            await writer.drain()
        finally:
            writer.close()

    server = await asyncio.start_server(handle, "127.0.0.1", 0)
    try:
        yield f"http://127.0.0.1:{server.sockets[0].getsockname()[1]}/v1", calls
    finally:
        server.close()
        await server.wait_closed()


async def analyze(endpoint, sources=INTERVIEW_SOURCES, scope="INTERVIEW"):
    return await text.analyze_section(
        text_settings(endpoint, "chat_completions"), sources, [], scope
    )


# --- A: role-typed evidence selection for INTERVIEW ---


def test_interview_schema_narrows_choices_by_role():
    choices = citation_choices(INTERVIEW_SOURCES, "INTERVIEW")
    schema = output_schema("INTERVIEW", choices, sources=INTERVIEW_SOURCES)
    finding = schema["$defs"]["InterviewOutputFinding"]["properties"]
    coaching = schema["$defs"]["InterviewCoaching"]["properties"]
    candidate, interviewer = keys("transcript:answer:0"), keys("transcript:question:0")
    requirement = keys("application:one:job_description:0")
    assert coaching["answer_choice"]["enum"] == candidate
    assert coaching["question"]["anyOf"][0]["enum"] == interviewer
    assert "answer_citation" not in coaching
    assert finding["requirement_choice"]["enum"] == requirement
    general = finding["citations"]["items"]["enum"]
    assert set(candidate + requirement) <= set(general)
    assert not set(general) & set(interviewer + keys("transcript:unknown:0"))
    assert "Citation" not in schema["$defs"]


def test_interview_schema_allows_no_findings_without_candidate_speech():
    sources = [s for s in INTERVIEW_SOURCES if s.get("role") != "candidate"]
    schema = output_schema(
        "INTERVIEW", citation_choices(sources, "INTERVIEW"), sources=sources
    )
    assert schema["properties"]["findings"]["maxItems"] == 0


async def test_interview_selection_inserts_original_text_and_identity():
    question = keys("transcript:question:0")[0]
    async with provider((200, chat(selection(question=question)))) as (
        endpoint,
        calls,
    ):
        result = await analyze(endpoint)
    finding = result["findings"][0]
    assert finding["citations"] == [
        {
            "source_id": "application:one:job_description:0",
            "quote": "Diagnose production incidents using measurements.",
        },
        {
            "source_id": "transcript:answer:0",
            "quote": "I checked the query plan. I did not record latency.",
        },
    ]
    assert finding["coaching"]["answer_citation"] == 1
    assert finding["coaching"]["question"] == {
        "source_id": "transcript:question:0",
        "quote": "What did you observe?",
    }
    shown = json.loads(calls[0]["messages"][1]["content"])["citation_choices"]
    assert shown[str(question)]["role"] == "interviewer"
    assert "answer_choice" in calls[0]["messages"][0]["content"]


@pytest.mark.parametrize(
    "change,rule",
    [
        # The interviewer passage joins the evidence and fails that check first.
        ("answer", "reference.candidate_evidence"),
        ("question", "coaching.question_reference"),
        ("citation", "reference.candidate_evidence"),
    ],
)
def test_wrong_role_choice_is_rejected(change, rule):
    choices = citation_choices(INTERVIEW_SOURCES, "INTERVIEW")
    interviewer = keys("transcript:question:0")[0]
    candidate = keys("transcript:answer:0")[0]
    section = {
        "answer": selection(answer=interviewer),
        "question": selection(question=candidate),
        "citation": selection(citations=[interviewer]),
    }[change]
    with pytest.raises(text.SectionValidationError) as error:
        text._validate_provider_section(
            section, choices, INTERVIEW_SOURCES, "INTERVIEW"
        )
    assert error.value.rule.value == rule


def test_stored_older_interview_shape_still_reads():
    stored = {
        "findings": [
            {
                "subject": "candidate",
                "observation": "o",
                "interpretation": "i",
                "action": "a",
                "limitations": "l",
                "citations": [
                    {"source_id": s["id"], "quote": s["text"]}
                    for s in (INTERVIEW_SOURCES[0], INTERVIEW_SOURCES[3])
                ],
                "coaching": {
                    "version": 1,
                    "kind": "interview",
                    "title": "t",
                    "answer_citation": 0,
                    "better_answer": "b",
                },
            }
        ],
        "limitations": [],
    }
    assert text.validate_section(stored, INTERVIEW_SOURCES)["findings"]


# --- B: one validation-guided repair round ---


@pytest.fixture
def events():
    captured = []

    class Capture(logging.Handler):
        def emit(self, record):
            captured.append(record.getMessage())

    handler = Capture()
    text._validation_logger.addHandler(handler)
    try:
        yield captured
    finally:
        text._validation_logger.removeHandler(handler)


async def test_one_repair_round_succeeds(events):
    wrong = selection(question=keys("transcript:answer:0")[0])
    async with provider((200, chat(wrong)), (200, chat(selection()))) as (
        endpoint,
        calls,
    ):
        result = await analyze(endpoint)
    assert result["findings"][0]["coaching"]["answer_citation"] == 1
    assert len(calls) == 2
    repair = calls[1]["messages"]
    assert repair[:2] == calls[0]["messages"]
    assert repair[2] == {"role": "assistant", "content": json.dumps(wrong)}
    assert "finding 1: coaching.question_reference" in repair[3]["content"]
    assert repair[3]["role"] == "user"
    logged = [e for e in events if e.startswith("report_validation_repair")]
    assert len(logged) == 1
    assert json.loads(logged[0].split(" ", 1)[1]) == {
        "rule": "coaching.question_reference",
        "attempt": 2,
        "scope": "INTERVIEW",
    }


async def test_schema_repair_names_the_path():
    broken = selection()
    del broken["findings"][0]["observation"]
    async with provider((200, chat(broken)), (200, chat(selection()))) as (
        endpoint,
        calls,
    ):
        assert (await analyze(endpoint))["findings"]
    assert (
        "findings.0.observation: schema.missing" in calls[1]["messages"][3]["content"]
    )


async def test_second_failure_fails_as_before_and_no_second_repair():
    wrong = chat(selection(answer=keys("transcript:question:0")[0]))
    async with provider((200, wrong), (200, wrong), (200, wrong)) as (
        endpoint,
        calls,
    ):
        with pytest.raises(text.ReportFailure) as error:
            await analyze(endpoint)
    assert error.value.category == "report_grounding"
    assert len(calls) == 2


async def test_unreadable_json_twice_stays_response_invalid():
    async with provider((200, chat("not json")), (200, chat("still not"))) as (
        endpoint,
        calls,
    ):
        with pytest.raises(text.ReportFailure) as error:
            await analyze(endpoint)
    assert error.value.category == "provider_response_invalid"
    assert len(calls) == 2


async def test_responses_repair_sends_conversation():
    from tests.test_report_responses_protocol import (
        application_output,
        application_sources,
        proxylike_payload,
    )

    sources = application_sources()
    wrong = json.loads(proxylike_payload(sources))
    wrong["output"][1]["content"][0]["text"] = "not json"
    async with provider(
        (200, json.dumps(wrong).encode()), (200, proxylike_payload(sources))
    ) as (endpoint, calls):
        result = await text.analyze_section(
            text_settings(endpoint), sources, [], "APPLICATION"
        )
    assert result["findings"] and application_output
    assert isinstance(calls[0]["input"], str)
    assert [m["role"] for m in calls[1]["input"]] == ["user", "assistant", "user"]
    assert calls[1]["input"][1]["content"] == "not json"


# --- C: no output-token limit ---


@pytest.mark.parametrize("scope", ["INTERVIEW", "PIPELINE"])
async def test_no_output_token_limit_is_sent(scope):
    empty = {"findings": [], "limitations": []}
    async with provider((200, chat(empty))) as (endpoint, calls):
        await analyze(endpoint, scope=scope)
    assert "max_tokens" not in calls[0]
    assert "max_output_tokens" not in calls[0]


async def test_length_stop_reports_output_limit_category():
    async with provider((200, chat("{", finish_reason="length"))) as (
        endpoint,
        calls,
    ):
        with pytest.raises(text.ReportFailure) as error:
            await analyze(endpoint)
    assert error.value.category == "provider_output_limit"
    assert "larger output limit" in error.value.safe_message
    assert len(calls) == 1


# --- D: bounded retry of transient provider failures ---


@pytest.mark.parametrize("status", [429, 502, 503])
async def test_transient_status_is_retried_then_succeeds(status):
    empty = chat({"findings": [], "limitations": []})
    async with provider((status, b"{}"), (status, b"{}"), (200, empty)) as (
        endpoint,
        calls,
    ):
        assert await analyze(endpoint) == {"findings": [], "limitations": []}
    assert len(calls) == 3


async def test_transient_status_stops_after_two_retries():
    async with provider(*[(503, b"{}")] * 4) as (endpoint, calls):
        with pytest.raises(text.ReportFailure) as error:
            await analyze(endpoint)
    assert error.value.category == "provider_unavailable"
    assert len(calls) == 3


async def test_client_error_is_not_retried():
    async with provider((400, b"{}"), (200, b"{}")) as (endpoint, calls):
        with pytest.raises(text.ReportFailure) as error:
            await analyze(endpoint)
    assert error.value.category == "provider_request"
    assert len(calls) == 1


async def test_connection_failure_is_retried(monkeypatch):
    attempts = []
    real = text._openai_transport

    def flaky(settings, endpoint):
        attempts.append(endpoint)
        if len(attempts) < 3:
            raise text.httpx.ConnectError("refused")
        return real(settings, endpoint)

    monkeypatch.setattr(text, "_openai_transport", flaky)
    async with provider((200, chat({"findings": [], "limitations": []}))) as (
        endpoint,
        calls,
    ):
        assert (await analyze(endpoint))["findings"] == []
    assert len(attempts) == 3 and len(calls) == 1


async def test_timeout_is_retried(monkeypatch):
    attempts = []
    real = text._openai_transport

    def slow(settings, endpoint):
        attempts.append(endpoint)
        if len(attempts) == 1:
            raise text.httpx.ConnectTimeout("slow")
        return real(settings, endpoint)

    monkeypatch.setattr(text, "_openai_transport", slow)
    async with provider((200, chat({"findings": [], "limitations": []}))) as (
        endpoint,
        _,
    ):
        assert (await analyze(endpoint))["findings"] == []
    assert len(attempts) == 2
