# modules / voice

EON's voice: microphone and speaker abstractions, speech recognition and synthesis providers (including Piper), wake-word listening, endpointing, barge-in, speaker identification and the session manager that ties them together.

**Status:** Growing

**Where it fits:** Runs alongside the text pipeline: speech in becomes a message, the reply goes out as speech.

## Files

| File | What it is | Public names |
|---|---|---|
| `audio.py` | Audio backend abstraction for the EON Voice module | `AudioBackend` |
| `bargein.py` | Voice barge-in: let the user interrupt EON just by starting to talk | `BargeInDetector`, `BargeInListener` |
| `bootstrap.py` | Voice module bootstrap | `register` |
| `config.py` | Voice Configuration | `VoiceServiceConfig` |
| `conversation.py` | Conversation-mode helpers for the EON Voice module | `is_exit_phrase` |
| `endpointing.py` | Endpointing: decide when a spoken utterance has finished | `EndpointDecision`, `UtteranceEndpoint` |
| `events.py` | Voice Events | `VoiceEvent`, `VoiceSessionStarted`, `VoiceSessionStopped`, `SpeechRecognitionStarted` |
| `exceptions.py` | Voice Exceptions | `VoiceError`, `VoiceInitializationError`, `VoiceProviderError`, `SpeechRecognitionError` |
| `manager.py` | Central coordinator for the EON Voice module | `VoiceManager` |
| `microphone.py` | Microphone device abstraction for the EON Voice module | `MicrophoneDeviceInfo`, `Microphone` |
| `models.py` | Data models for the Voice subsystem | `VoiceState`, `VoiceProviderType`, `VoiceConfig`, `VoiceSession` |
| `module.py` | Voice Module | `VoiceModule` |
| `providers/` | sub-package | — |
| `service.py` | Voice Service | `VoiceService` |
| `session.py` | Voice Session Manager for EON | `VoiceSessionManager` |
| `speaker.py` | Speaker device abstraction for the EON Voice module | `SpeakerDeviceInfo`, `Speaker` |
| `speaker_id.py` | Lightweight speaker (voice) identification for the EON Voice module | `SpeakerIdentifier` |
| `stream_settings.py` | Choosing audio-stream settings a device will actually accept | `choose_stream_settings`, `resolve_device_index`, `ensure_stream_started` |
| `wakeword.py` | Wake-word listener for the EON Voice module | `WakeWordListener` |
| `wav.py` | WAV decoding for speaker playback | `wav_to_playback_pcm` |

## Extending

Add a provider under `providers/` that implements the abstractions in `microphone.py`, `speaker.py` and `audio.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
