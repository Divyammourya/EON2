"""What EON can actually do, and how to say so.

The problem this solves
-----------------------
Nothing told the brain what the rest of EON can do. So when asked to
look at the screen it answered *"I'm sorry, but I can't directly
interact with your screen"* — two minutes after clicking the File menu.
A false denial, produced by a model that had no reason to believe
otherwise.

The fix is a short, authoritative list in the system prompt: these are
the tools, these are the ones switched off, and never claim you cannot
do something that is on the list.

Why it is built from settings
-----------------------------
A capability list that ignores configuration is worse than none: it
would promise vision on a machine where vision is disabled, and the
user would get a confident refusal after being told it was possible.
So the registry is assembled per run from ``config/settings.json``, and
the disabled entries go in their own section that the prompt may
mention honestly.

Design notes:
    - ``Capability`` is unchanged from the original stub: a name and a
      description, nothing else. Anything more (examples, synonyms,
      arguments) belongs in the description text, so the shape stays
      small and the prompt stays readable.
    - Names are stable, snake_case identifiers, not English sentences.
      They are what the prompt lists, and what a future tool router can
      match against without re-parsing prose.
    - ``describe`` returns plain text, not a dict, because the only
      consumer is the system prompt. Keeping it as text means the
      registry has no opinion about how the prompt is assembled.

Requires: Python 3.12+ (no extra packages)
"""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

#: Where the settings live, relative to the project root.
SETTINGS_PATH = Path("config/settings.json")


@dataclass(slots=True)
class Capability:
    name: str
    description: str


@dataclass(slots=True)
class CapabilityRegistry:
    """The capabilities available this run, and the ones switched off.

    Attributes:
        available: What EON can do right now, given the configuration.
        unavailable: What exists but is disabled, so the prompt can say
            "that's switched off, here's the setting" instead of either
            pretending or denying it exists at all.
    """

    available: tuple[Capability, ...] = ()
    unavailable: tuple[Capability, ...] = ()

    def names(self) -> tuple[str, ...]:
        """The names of everything currently available."""
        return tuple(capability.name for capability in self.available)

    def has(self, name: str) -> bool:
        """Whether a named capability is available this run."""
        return any(capability.name == name for capability in self.available)

    def describe(self) -> str:
        """Renders the registry as a system-prompt block.

        The wording of the opening paragraph is deliberate: without an
        explicit "never deny what is on this list", a small model still
        falls back to its chatbot habits and refuses.
        """
        lines = [
            "What you can actually do on this machine.",
            "",
            "This list is authoritative. If something is on it, you can do",
            "it — never answer that you are unable to, and never describe",
            "yourself as a text-only assistant. If something is not on it,",
            "do not claim you can.",
            "",
        ]

        for capability in self.available:
            lines.append(f"- {capability.name}: {capability.description}")

        if self.unavailable:
            lines.extend(
                [
                    "",
                    "Switched off in config/settings.json. If asked for one",
                    "of these, say it is switched off and name the setting —",
                    "do not claim you can do it:",
                    "",
                ]
            )

            for capability in self.unavailable:
                lines.append(f"- {capability.name}: {capability.description}")

        return "\n".join(lines)


#: ``(setting key, capability, description)`` — one row per capability
#: that is gated by a boolean in ``config/settings.json``.
#:
#: The descriptions say what the capability is *for* and give the
#: phrasing that triggers it, because a small model matches on words.
_GATED: tuple[tuple[str, str, str], ...] = (
    (
        "automation_enabled",
        "ui_click",
        "Click a control in the active window by its visible name — "
        "\"click File\", \"click the Save button\", \"click main.py\".",
    ),
    (
        "automation_enabled",
        "ui_list_elements",
        "List the controls in the active window with their names, so you "
        "can find out what something is really called before clicking it.",
    ),
    (
        "automation_enabled",
        "ui_type",
        "Type text into the focused field of the active window.",
    ),
    (
        "automation_enabled",
        "open_application",
        "Open an installed application by name.",
    ),
    (
        "calendar_enabled",
        "calendar",
        "Read the user's Google Calendar and add events to it.",
    ),
    (
        "email_enabled",
        "email",
        "Read and send email through the user's Gmail account.",
    ),
    (
        "messaging_enabled",
        "messaging",
        "Send a message through the configured provider (Telegram or Slack).",
    ),
    (
        "music_enabled",
        "music",
        "Play music from the user's Music and Downloads folders.",
    ),
    (
        "memory_enabled",
        "memory",
        "Remember facts about the user across sessions, and recall them "
        "when they are relevant.",
    ),
    (
        "web_grounding_enabled",
        "web_lookup",
        "Look a question up on the web before answering it, so the answer "
        "is grounded in a source rather than recalled from training.",
    ),
    (
        "skills_enabled",
        "local_skills",
        "Arithmetic, unit conversion, and the user's saved lists — "
        "answered locally, without a model call.",
    ),
    (
        "coding_enabled",
        "coding_workspace",
        "Open a project, create and edit files inside it, and read them "
        "back. Running a command always asks the user first.",
    ),
    (
        "vision_enabled",
        "screen_vision",
        "Look at the screen as an image and describe what is on it.",
    ),
)


#: Capabilities that are not gated by a setting — either always on, or
#: part of how EON runs rather than something it chooses to do.
_ALWAYS: tuple[Capability, ...] = (
    Capability(
        name="weather",
        description=(
            "Current weather, temperature, humidity and air quality for "
            "the user's location, plus today's date and time."
        ),
    ),
    Capability(
        name="reminders",
        description=(
            "Schedule a spoken reminder — \"remind me in 20 minutes to "
            "stretch\"."
        ),
    ),
    Capability(
        name="phone_access",
        description=(
            "The user can reach you from their phone on the same Wi-Fi: "
            "text, voice in, and speech back. Only while this machine is "
            "running."
        ),
    ),
    Capability(
        name="hologram",
        description=(
            "A desktop overlay that shows when you are speaking or "
            "thinking."
        ),
    ),
)


def load_settings(path: str | Path = SETTINGS_PATH) -> dict[str, Any]:
    """Reads ``config/settings.json``, or returns ``{}`` if unreadable.

    A convenience for callers that do not already hold the loaded
    configuration — ``ContextBuilder`` being the one that matters. It
    reads the file rather than the loaded config service because the
    builder is constructed before anything hands it a config object,
    and adding a parameter there would mean editing the bootstrap for
    one prompt section.

    Failing to read it is deliberately not an error: the registry then
    reports everything as switched off, which makes EON cautious about
    its abilities rather than confidently wrong. That is the right way
    to fail.
    """
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def build_capabilities(settings: Mapping[str, Any]) -> CapabilityRegistry:
    """Assembles the registry for this run from ``config/settings.json``.

    A setting that is missing is treated as off, matching how the rest
    of the bootstrap behaves: silence in the config means "not
    configured", never "assume yes".

    Args:
        settings: The loaded configuration mapping.

    Returns:
        The registry, with disabled capabilities kept separately so the
        prompt can mention them honestly.
    """
    available: list[Capability] = []
    unavailable: list[Capability] = []

    for setting_key, name, description in _GATED:
        capability = Capability(name=name, description=description)

        if settings.get(setting_key, False):
            available.append(capability)
        else:
            unavailable.append(
                Capability(
                    name=name,
                    description=f"{description} (enable {setting_key})",
                )
            )

    # Always-on capabilities go first: they are the least surprising
    # things to be told about, and a small model weights early lines
    # more heavily than later ones.
    return CapabilityRegistry(
        available=tuple(_ALWAYS) + tuple(available),
        unavailable=tuple(unavailable),
    )