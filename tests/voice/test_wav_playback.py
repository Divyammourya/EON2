"""Speech must play at its real speed, whatever rate the engine used."""

from __future__ import annotations

import array
import io
import math
import wave

from src.modules.voice.wav import wav_to_playback_pcm


def _wav(rate: int, channels: int = 1, seconds: float = 1.0) -> bytes:
    count = int(rate * seconds)
    samples = array.array("h")
    for index in range(count):
        value = int(8000 * math.sin(2 * math.pi * 220 * index / rate))
        samples.extend([value] * channels)
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(channels)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(samples.tobytes())
    return buffer.getvalue()


def _seconds(pcm: bytes, rate: int) -> float:
    return len(pcm) / 2 / rate


def test_22khz_speech_keeps_its_duration_at_16khz() -> None:
    pcm = wav_to_playback_pcm(_wav(22_050), 16_000)

    assert abs(_seconds(pcm, 16_000) - 1.0) < 0.01


def test_matching_rate_is_untouched() -> None:
    wav = _wav(16_000)

    pcm = wav_to_playback_pcm(wav, 16_000)

    assert len(pcm) == 16_000 * 2


def test_stereo_is_mixed_down_to_mono() -> None:
    pcm = wav_to_playback_pcm(_wav(16_000, channels=2), 16_000)

    assert abs(_seconds(pcm, 16_000) - 1.0) < 0.01


def test_48khz_is_brought_down_without_changing_length() -> None:
    pcm = wav_to_playback_pcm(_wav(48_000), 16_000)

    assert abs(_seconds(pcm, 16_000) - 1.0) < 0.01
