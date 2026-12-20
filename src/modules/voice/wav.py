"""WAV decoding for speaker playback.

The speaker is opened at EON's working rate (16 kHz, mono, 16-bit) and
plays raw frames, so any WAV it is handed must first be turned into
exactly that. Text-to-speech engines do not produce 16 kHz: the Windows
voice and Piper models normally write 22.05 kHz. Dropping the WAV
header without honouring that rate makes speech play slow and deep.
"""

from __future__ import annotations

import array
import io
import sys
import wave

from src.modules.voice.stream_settings import resample_pcm16

_BYTES_PER_SAMPLE = 2


def _to_mono(frames: bytes, channels: int) -> bytes:
    """Averages interleaved 16-bit channels down to one channel."""
    if channels <= 1:
        return frames

    samples = array.array("h")
    samples.frombytes(frames[: len(frames) - (len(frames) % (2 * channels))])
    if sys.byteorder == "big":
        samples.byteswap()

    mono = array.array(
        "h",
        (
            sum(samples[index : index + channels]) // channels
            for index in range(0, len(samples), channels)
        ),
    )
    if sys.byteorder == "big":
        mono.byteswap()
    return mono.tobytes()


def wav_to_playback_pcm(wav_bytes: bytes, target_rate_hz: int) -> bytes:
    """Converts WAV bytes into raw mono 16-bit PCM at the speaker's rate.

    Args:
        wav_bytes: A complete WAV file, as produced by a speech engine.
        target_rate_hz: The sample rate the speaker plays at.

    Returns:
        Raw little-endian 16-bit mono PCM at ``target_rate_hz``. Audio
        that is not 16-bit is returned as its raw frames, unchanged.

    Raises:
        wave.Error: If ``wav_bytes`` is not a readable WAV file.
    """
    with wave.open(io.BytesIO(wav_bytes), "rb") as wav_file:
        frames = wav_file.readframes(wav_file.getnframes())
        channels = wav_file.getnchannels()
        sample_width = wav_file.getsampwidth()
        source_rate_hz = wav_file.getframerate()

    if sample_width != _BYTES_PER_SAMPLE:
        return frames

    mono = _to_mono(frames, channels)
    return resample_pcm16(mono, source_rate_hz, target_rate_hz)
