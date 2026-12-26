# modules / brain

Decides how to answer. `Brain.think` tries local skills first, then asks the decision engine, builds the prompt context (identity, memories, history, web grounding), calls the model and optionally verifies the answer.

**Status:** Stable

**Where it fits:** The centre of the request pipeline, after Context and before Intent/Planner.

## Files

| File | What it is | Public names |
|---|---|---|
| `context.py` | Context Builder | `ContextBuilder`, `current_datetime_note` |
| `decision.py` | Decision Engine | `DecisionEngine` |
| `exceptions.py` | Brain exceptions | `BrainError`, `DecisionError`, `ContextBuildError`, `VerificationError` |
| `manager.py` | Brain Manager | `Brain` |
| `models.py` | Brain data models | `DecisionType`, `BrainDecision` |
| `verification.py` | Checking a claim against the evidence it was drawn from | `Verdict`, `Verifier`, `hedged` |

## Extending

New decision types go in `models.py` and `decision.py`. Stage-specific failures have types in `exceptions.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
