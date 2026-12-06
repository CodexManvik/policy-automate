"""
Measures how many LLM calls one bill line item costs with and without batched
exclusion prescreening (SemanticExecutionAgent.prescreen_exclusions).

Everything runs against the deterministic mock responder (src/mock_llm.py)
wrapped in a counter. These are call counts on the mock, not latency or token
measurements on a real model.
"""
from pydantic import BaseModel

from mock_llm import mock_llm_response
from pipeline import ClaimsAdjudicationPipeline
from semantic_agent import SemanticExecutionAgent, SemanticBatchPayload
from test_hardening import create_base_test_context


class CountingLLM:
    """Stands in for SemanticExecutionAgent._call_llm and records each call."""

    def __init__(self):
        self.calls = []  # response_model names, in call order

    def __call__(self, agent, system_prompt: str, user_prompt: str, response_model: type[BaseModel]) -> str:
        self.calls.append(response_model.__name__)
        return mock_llm_response(user_prompt, response_model)

    @property
    def batch_calls(self) -> int:
        return self.calls.count(SemanticBatchPayload.__name__)

    @property
    def per_rule_calls(self) -> int:
        return self.calls.count("SemanticAdjudicationPayload")


def _run(monkeypatch, batched: bool) -> CountingLLM:
    counter = CountingLLM()
    # Replaces the conftest stub (same mock responder) with a counting one.
    monkeypatch.setattr(SemanticExecutionAgent, "_call_llm", 
        lambda agent, system_prompt, user_prompt, response_model: counter(agent, system_prompt, user_prompt, response_model))
    if not batched:
        # Disable the prescreen so every exclusion rule makes its own call.
        monkeypatch.setattr(SemanticExecutionAgent, "prescreen_exclusions", lambda self, *a, **k: 0)
    pipeline = ClaimsAdjudicationPipeline(llm_provider="local")
    context = create_base_test_context()
    assert len(context.line_items) == 1
    decision = pipeline.adjudicate_claim(context)
    assert decision.claim_decision == "APPROVED"
    return counter


def test_batched_prescreen_makes_fewer_llm_calls_than_per_rule(monkeypatch):
    batched = _run(monkeypatch, batched=True)
    unbatched = _run(monkeypatch, batched=False)

    # Same claim, same decision path, but exclusions are judged in one call.
    assert batched.batch_calls == 1
    assert unbatched.batch_calls == 0
    assert unbatched.per_rule_calls >= 2, "need a multi-rule line item for the comparison"
    assert len(batched.calls) < len(unbatched.calls)
    # Measured on the mock for this fixture claim (one line item).
    assert (len(unbatched.calls), len(batched.calls)) == (11, 1)

    print(
        f"\nLLM calls for one line item (mock): per-rule={len(unbatched.calls)} "
        f"{sorted(set(unbatched.calls))}, batched={len(batched.calls)} "
        f"(batch={batched.batch_calls}, per-rule={batched.per_rule_calls})"
    )
