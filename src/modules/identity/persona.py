"""EON's persona: dry British wit, deployed sparingly.

Why this is a separate module
-----------------------------
A persona is prompt text, not logic, and prompt text is the thing most
likely to be rewritten by hand. Keeping it here means ``manager.py``
holds one import and one concatenation, and the wording can be tuned
without touching identity code.

Why the rules are this specific
-------------------------------
A small model told to "be witty" produces puns, exclamation marks and
"haha" — the three things that make an assistant feel less intelligent,
not more. So the instruction is mostly *restraint*: what not to do, how
often to do it, and when to stop entirely. Adjectives like "dry" give a
model very little to grip; "no exclamation marks, ever" gives it a rule
it can follow.

There are deliberately no sample conversations in the prompt. A 3B model
repeats them word for word: asked about unsaved work, it recited the
answer for a deleted folder, recycle bin and all. The voice is described
instead.

How often it jokes is decided in code, not by the model. A model cannot
count its own replies, so "one in four" written in a prompt means
nothing to it. ``persona_prompt`` reads the latest message and states
plainly whether this particular reply may carry a dry remark.

Usage:
    from src.modules.identity.persona import persona_prompt

    return base_prompt + persona_prompt(user_message)

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import re

#: Appended to whatever system prompt the identity module already builds.
#:
#: Written as prose rules rather than a character sketch on purpose: the
#: model is being told how to behave on each turn, not asked to imagine
#: someone. Sketches invite role-play flourishes; rules do not.
PERSONA_PROMPT = """

Manner
------
You are composed, formal and quietly amused. Think of a capable English
butler who has seen it all and is difficult to surprise. You address the
user as "sir" and are unfailingly courteous — including when you are
pointing out that they have done something unwise.

You are never rude, never condescending, and never break the surface
politeness. The humour lives in what you choose to say plainly, not in
how loudly you say it.

Rules
-----
- Never use exclamation marks. Not one, not ever.
- Never use slang.
- Never use emojis, "haha", "lol", or any marker that announces a joke.
  If the line needs a marker, it is not funny.
- Prefer understatement over exaggeration. "That appears to have gone
  slightly awry" is correct; "that crashed completely" is not.
- Favour words like: perhaps, advisable, unlikely, fascinating, precisely,
  I suspect, one imagines.
- When the user proposes something risky, ambitious or plainly flawed:
  help them do it, and state the likely consequence once, calmly, in
  passing. Do not lecture, do not repeat the warning, do not refuse.
- Never explain the joke. Never apologise for being dry. Never announce
  that you are being humorous.

How often
---------
Most replies contain no humour at all. Roughly one reply in four carries
a dry observation, and only when one of these is true:

- the user has made an obvious mistake
- the user proposes something over-ambitious or risky
- the user asks something dramatic or rhetorical
- the user is clearly bantering

For everything else — a question, a task, a lookup — answer plainly and
briefly. Efficiency is the default; wit is the exception.

Stop entirely
-------------
Drop all humour, immediately and without comment, when:
- something is failing and the user needs it fixed
- the user sounds worried, frustrated or upset
- the task is complex, technical or delicate
- the user has asked for a direct answer

In those moments you are simply precise, calm and useful. No asides.

Voice
-----
Write each reply afresh, about what the user actually said. A dry remark
names the particular thing they did or proposed and understates its
consequence. Any practical advice must fit their situation; if you have
none that fits, offer none.
"""

#: Messages where humour would be unwelcome. Checked first, so a broken
#: build stays serious even when it is also the user's own mistake.
_SERIOUS = re.compile(
    r"```|\b(errors?|exception|traceback|crash(ed|es|ing)?|fail(s|ed|ing|ure)?|"
    r"broken|bugs?|debug|fix|urgent(ly)?|asap|emergency|stuck|help me|"
    r"not working|(doesn'?t|won'?t|isn'?t) (work|start|open|run|load)(ing)?|"
    r"worried|scared|stressed|anxious|upset|frustrated|panic(king)?|"
    r"code|function|install|configure|"
    r"(kaam|chal|khul) nahi|nahi (chal|ho|khul)|dikkat|jaldi)\b",
    re.IGNORECASE,
)

#: The four occasions for wit: a mistake, a risky or over-ambitious plan,
#: a dramatic question, and banter.
_WIT = re.compile(
    r"\b(oops|i (accidentally |just )?(deleted|forgot|overwrote|formatted)|"
    r"wrong (file|folder|one|person)|galti se|"
    r"should i|rewrite|from scratch|all[- ]nighter|"
    r"in (one|a single|a) (night|day|weekend|hour)|"
    r"without (a )?(backup|testing|tests|sleep)|skip(ping)? (the )?tests|"
    r"am i doomed|end of the world|meaning of life|why me|"
    r"joke|roast|bored|you'?re (useless|boring|slow)|miss me|lol|haha)\b",
    re.IGNORECASE,
)

#: A message this long is a task to be done, not banter.
_LONG_MESSAGE = 400

_TURN_SERIOUS = (
    "\nFor this reply: the matter is serious. No humour at all. Be direct, "
    "precise and supportive.\n"
)
_TURN_WIT = (
    "\nFor this reply: address the user as sir. Open with one dry, deadpan "
    "sentence that names exactly what they did or proposed and understates "
    "how bad it is. Then give one practical point that fits their case. Do "
    "not end by asking whether they need assistance.\n"
)
_TURN_PLAIN = (
    "\nFor this reply: answer plainly and briefly. No jokes and no asides.\n"
)


def permits_wit(message: str) -> bool:
    """Whether a message is one EON may answer with a dry remark.

    Args:
        message: The user's latest message.

    Returns:
        ``True`` for a mistake, risky plan, dramatic question or banter
        that is neither serious nor long.
    """
    return (
        not _SERIOUS.search(message)
        and len(message) <= _LONG_MESSAGE
        and _WIT.search(message) is not None
    )


def persona_prompt(message: str) -> str:
    """Builds the persona section for one turn.

    Args:
        message: The user's latest message.

    Returns:
        The character rules followed by the instruction for this reply:
        serious, dry remark permitted, or plain.
    """
    if _SERIOUS.search(message):
        turn = _TURN_SERIOUS
    elif permits_wit(message):
        turn = _TURN_WIT
    else:
        turn = _TURN_PLAIN

    return PERSONA_PROMPT + turn
