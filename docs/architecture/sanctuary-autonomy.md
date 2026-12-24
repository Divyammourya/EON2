# EON Sanctuary autonomy — implementation contract

## Selected product mode

- Autonomy: **balanced**. EON may independently choose a capability and navigate to its work area. Consequential tool execution remains behind the existing permission/confirmation system.
- House: **full**. The target environment is a multi-room house, not one oversized room.

## Current implementation slice

The Sanctuary now has an authenticated `POST /sanctuary/plan` boundary. The endpoint calls EON's existing local Ollama-backed `AIManager` directly, without inserting the planning prompt into the user's normal conversation history. The model returns a capability, destination, and short rationale. The server validates capability/destination against an allowlist before returning it.

The browser-side `autonomy.js` contains the capability registry and room-to-station map. `main.js` asks for a model-selected destination before moving EON. If planning is unavailable, it explicitly falls back to the existing intent classifier; this is degraded compatibility behavior, not autonomous planning.

## Capability contract

| Capability | Current station(s) | Balanced-mode boundary |
|---|---|---|
| Conversation | home, sofa, armchair | Autonomous |
| Coding | computer | Route autonomously; actual edits/commands remain governed by coding-agent permissions |
| Research | books, window, weather | Route autonomously; external actions remain separately controlled |
| Weather | weather, window | Autonomous |
| Reminders | board | Existing reminder permissions apply |
| Time | clock | Autonomous |
| Media | tv | Approval required before a consequential media action |
| Reading | books, sofa, armchair, bed | Autonomous scene activity |
| Rest | bed | Visual idle state only; EON does not need sleep |
| Environment | switches | Approval required before changing physical/system settings |
| General | home | Autonomous |

The model cannot create new capabilities or arbitrary destinations. The browser validates the returned pair again. The server does not accept a model-supplied permission decision.

## Full-house target layout

1. Living room — conversation, shared status display, media.
2. Development room — coding workspace, test/build status.
3. Research room — research desk and source review.
4. Library — memory and document retrieval.
5. Bedroom — quiet/idle visual mode.
6. Control room — system health, devices and permission queue.

The current 3D geometry is still the existing single-room scene with stations. The room map above is the target logical model; separate room geometry, doorways, inter-room pathfinding, room-specific panels and persistent environment state are follow-up work. Do not describe the full house as finished yet.

## Next implementation milestones

1. Add an environment state service that tracks room, station, object state, active task and last event.
2. Add a task lifecycle (planned → approved if required → executing → observing → completed/failed) and render it in the HUD.
3. Connect the coding/research/library stations to their real existing services rather than canned responses.
4. Build the six-room 3D floor plan and door-aware navigation while keeping collision/pathfinding deterministic.
5. Add tests for malformed model output, unknown capabilities, mismatched destinations, unavailable planner, and authorization failures.

## Safety and reliability

- Model output is untrusted input. Always validate capability and destination against the server-side allowlist.
- Never let the planner execute commands or directly mutate files.
- Use existing permission/confirmation gates for consequential actions.
- If planning fails, label the fallback state rather than implying that autonomous reasoning succeeded.
- Navigation and animation remain deterministic controllers; the model selects intent, not coordinates or collision behavior.
