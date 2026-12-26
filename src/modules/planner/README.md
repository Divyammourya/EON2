# modules / planner

Turns an intent into a `Plan`: a goal, ordered steps and their status. A `MultiStepSplitter` breaks compound requests ("open X and then Y") into separate goals.

**Status:** Basic

**Where it fits:** After Intent, before Reasoning.

## Files

| File | What it is | Public names |
|---|---|---|
| `decomposer.py` | Goal Decomposer | `GoalDecomposer` |
| `manager.py` | Planner Manager | `PlannerManager` |
| `models.py` | Planner models | `StepStatus`, `Goal`, `Step`, `Plan` |
| `multi_step.py` | Multi-Step Goal Splitter | `MultiStepSplitter` |
| `planner.py` | Planner | `Planner` |

## Extending

New plan shapes go in `decomposer.py`; keep models in `models.py`.

Follow the project rules in `CLAUDE.md`: extend rather than rewrite, keep classes small and single-purpose, and update `docs/` when the architecture changes.
