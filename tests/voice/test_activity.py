"""EON reports when it is listening, so the face can show it."""

from unittest.mock import MagicMock

from src.modules.voice.config import VoiceServiceConfig
from src.modules.voice.service import VoiceService


def test_listening_is_reported_and_cleared_when_nothing_is_said():
    service = VoiceService(MagicMock(), MagicMock(), MagicMock(), VoiceServiceConfig())
    service._record_utterance = lambda **_: None
    seen = []
    service.set_activity_listener(seen.append)

    assert service.listen_until_silence("session") is None
    assert seen == ["listening", "idle"]
