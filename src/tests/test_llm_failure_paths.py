"""
LLM failure paths: a bad or missing model reply must never become an automated
decision. Runs against the real pipeline with only the LLM transport faked.
"""
import json
import socket
from unittest.mock import MagicMock, patch

import pytest

from pipeline import ClaimsAdjudicationPipeline
from semantic_agent import SemanticExecutionAgent, SemanticAdjudicationPayload
from test_hardening import create_base_test_context

AUTO_DECISIONS = {"APPROVED", "PARTIALLY_APPROVED", "REJECTED"}


def _adjudicate_with_llm(monkeypatch, llm):
    monkeypatch.setattr(SemanticExecutionAgent, "_call_llm", llm)
    pipeline = ClaimsAdjudicationPipeline(llm_provider="local")
    return pipeline.adjudicate_claim(create_base_test_context())


def _assert_routed_to_review(decision, zero_payable=True):
    assert decision.claim_decision not in AUTO_DECISIONS, decision.claim_decision
    assert decision.manual_review_required is True
    if zero_payable:
        assert decision.total_payable == 0.0


def test_baseline_clean_claim_is_auto_approved(monkeypatch):
    """Control: the same claim with a healthy LLM is decided automatically."""
    from mock_llm import mock_llm_response
    decision = _adjudicate_with_llm(
        monkeypatch, lambda self, s, u, m: mock_llm_response(u, m)
    )
    assert decision.claim_decision == "APPROVED"
    assert decision.manual_review_required is False


@pytest.mark.parametrize("garbage", [
    "this is not json at all",
    "",
    '{"evaluation_status": "PASSED", "reasoning_trace": "cut off mid-str',
    # Valid JSON, wrong shape / out-of-range values
    json.dumps({"evaluation_status": "MAYBE", "reasoning_trace": "x", "confidence_score": 0.99}),
    json.dumps({"evaluation_status": "PASSED", "reasoning_trace": "x", "confidence_score": 7}),
    json.dumps({"verdict": "PASSED"}),
])
def test_malformed_llm_reply_routes_to_manual_review(monkeypatch, garbage):
    decision = _adjudicate_with_llm(monkeypatch, lambda self, s, u, m: garbage)
    _assert_routed_to_review(decision)


@pytest.mark.parametrize("exc", [
    socket.timeout("timed out"),
    TimeoutError("read timeout"),
    RuntimeError("Cannot connect to local LLM at 127.0.0.1:8080"),
])
def test_llm_timeout_or_outage_routes_to_manual_review(monkeypatch, exc):
    def boom(self, s, u, m):
        raise exc
    decision = _adjudicate_with_llm(monkeypatch, boom)
    _assert_routed_to_review(decision)


def test_low_confidence_reply_is_not_auto_decided(monkeypatch):
    low = json.dumps({"evaluation_status": "PASSED", "reasoning_trace": "unsure", "confidence_score": 0.4})
    decision = _adjudicate_with_llm(monkeypatch, lambda self, s, u, m: low)
    # Lands in a review queue; the computed amount is only a tentative figure.
    _assert_routed_to_review(decision, zero_payable=False)


def test_malformed_batch_reply_falls_back_to_per_rule_calls(monkeypatch):
    """A garbage batch reply must not poison the cache; per-rule calls still run."""
    from mock_llm import mock_llm_response
    seen = []

    def llm(self, system_prompt, user_prompt, response_model):
        seen.append(response_model.__name__)
        if response_model.__name__ == "SemanticBatchPayload":
            return "not json"
        return mock_llm_response(user_prompt, response_model)

    decision = _adjudicate_with_llm(monkeypatch, llm)
    assert seen[0] == "SemanticBatchPayload"
    assert seen.count("SemanticAdjudicationPayload") >= 2
    assert decision.claim_decision == "APPROVED"


def _local_agent():
    agent = SemanticExecutionAgent(llm_provider="local", reasoning_on=True)
    agent.use_legacy_completion = False
    return agent


def test_http_connect_timeout_raises_clear_error():
    agent = _local_agent()
    conn = MagicMock()
    conn.connect.side_effect = socket.timeout("connect timed out")
    with patch("semantic_agent.http.client.HTTPConnection", return_value=conn):
        with pytest.raises(RuntimeError, match="Cannot connect to local LLM"):
            agent._http_post("127.0.0.1", 8080, False, "/v1/chat/completions", {})
    conn.close.assert_called()


def test_http_read_timeout_propagates_and_closes_connection():
    agent = _local_agent()
    conn = MagicMock()
    conn.getresponse.side_effect = socket.timeout("read timed out")
    with patch("semantic_agent.http.client.HTTPConnection", return_value=conn):
        with pytest.raises(socket.timeout):
            agent._http_post("127.0.0.1", 8080, False, "/v1/chat/completions", {})
    conn.sock.settimeout.assert_called_with(agent.read_timeout_s)
    conn.close.assert_called()


def test_http_error_status_raises():
    agent = _local_agent()
    conn = MagicMock()
    conn.getresponse.return_value = MagicMock(status=503, read=MagicMock(return_value=b"busy"))
    with patch("semantic_agent.http.client.HTTPConnection", return_value=conn):
        with pytest.raises(ValueError, match="HTTP 503"):
            agent._http_post("127.0.0.1", 8080, False, "/v1/chat/completions", {})


def test_execute_semantic_rule_marks_unparseable_reply_for_review(monkeypatch):
    monkeypatch.setattr(SemanticExecutionAgent, "_call_llm", lambda self, s, u, m: "<<garbage>>")
    agent = SemanticExecutionAgent(llm_provider="local", reasoning_on=True)
    res = agent.execute_semantic_rule("R3_EXCL_X", "Claim details: x", "exclusion")
    assert res.requires_manual_review is True
    assert res.passed is False
    assert res.confidence == 0.0
