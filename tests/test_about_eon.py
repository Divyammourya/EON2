"""EON answers questions about itself from what it knows, not the web."""

from datetime import datetime, timedelta

import pytest

from src.modules.identity.age import EonAge
from src.modules.tools.utility import about_eon, clock
from src.modules.tools.utility.skills import LocalSkills


@pytest.fixture()
def age(tmp_path):
    path = tmp_path / "birth.json"
    born = (datetime.now() - timedelta(days=40)).replace(microsecond=0)
    path.write_text(f'{{"born": "{born.isoformat()}"}}', encoding="utf-8")
    return EonAge(path=path)


@pytest.mark.parametrize(
    "text",
    ["how old are you", "How old are you?", "and how old are you now",
     "eon, when were you made", "what is your age", "when is your birthday",
     "can you tell me how old are you", "how long have you existed"],
)
def test_age_questions_are_answered_from_the_birth_date(text, age):
    reply = about_eon.handle(text, age)

    assert reply is not None
    assert "40 days old" in reply


@pytest.mark.parametrize(
    "text",
    ["how old is the moon", "how old are you people", "when were you last at school",
     "what is the age of the universe"],
)
def test_other_questions_are_left_alone(text, age):
    assert about_eon.handle(text, age) is None


def test_without_a_birth_date_nothing_is_claimed():
    assert about_eon.handle("how old are you", None) is None


def test_local_skills_answer_age_before_the_model(age):
    skills = LocalSkills(eon_age=age)

    assert "40 days old" in skills.answer("how old are you?")


@pytest.mark.parametrize(
    "text",
    ["what is the date today", "and what is the date today", "also what's the date",
     "and what time is it"],
)
def test_a_leading_and_does_not_hide_a_clock_question(text):
    assert clock.is_command(text)
