"""Tests for when EON's persona permits humour."""

import pytest

from src.modules.identity.persona import (
    PERSONA_PROMPT,
    permits_wit,
    persona_prompt,
)


def turn_note(message: str) -> str:
    return persona_prompt(message).removeprefix(PERSONA_PROMPT)


@pytest.mark.parametrize(
    "message",
    [
        "I deleted the wrong folder",
        "Should I rewrite the whole project in Rust this weekend?",
        "tell me a joke",
    ],
)
def test_mistakes_risks_and_banter_permit_a_dry_remark(message):
    assert "dry remark is added" in turn_note(message)


@pytest.mark.parametrize(
    "message",
    [
        "The app crashed, fix it",
        "I accidentally deleted it and now the build fails",
        "mic kaam nahi kar raha",
    ],
)
def test_troubleshooting_is_serious_even_after_a_mistake(message):
    assert "No humour" in turn_note(message)


def test_opinion_questions_skip_the_web_but_factual_ones_do_not():
    assert permits_wit("Should I deploy to production on a Friday evening?")
    assert not permits_wit("Who is the president of France?")


def test_an_ordinary_question_is_answered_plainly():
    assert "No jokes" in turn_note("What time is it in London?")
