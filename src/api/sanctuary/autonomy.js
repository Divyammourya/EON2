// Model-directed Sanctuary planning. The model selects a registered capability and
// destination; this module validates the response and exposes safe environment state.
export const SANCTUARY_ROOMS = Object.freeze({
  living_room: { stations: ["home", "sofa", "armchair", "tv"] },
  development_room: { stations: ["computer"] },
  research_room: { stations: ["window", "weather"] },
  library: { stations: ["books"] },
  bedroom: { stations: ["bed"] },
  control_area: { stations: ["board", "clock", "switches"] },
});
export const CAPABILITIES = Object.freeze({
  conversation: { destinations: ["home", "sofa", "armchair"] },
  coding: { destinations: ["computer"], approval: "required" },
  research: { destinations: ["books", "window", "weather"] },
  weather: { destinations: ["weather", "window"] },
  reminders: { destinations: ["board"] },
  time: { destinations: ["clock"] },
  media: { destinations: ["tv"], approval: "required" },
  reading: { destinations: ["books", "sofa", "armchair", "bed"] },
  rest: { destinations: ["bed"] },
  environment: { destinations: ["switches"], approval: "required" },
  general: { destinations: ["home"] },
});
export async function requestSanctuaryPlan(goal, passcode) {
  const response = await fetch("/sanctuary/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-EON-Passcode": passcode() },
    body: JSON.stringify({ goal }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Planning service unavailable.");
  const capability = CAPABILITIES[payload.capability];
  if (!capability || !capability.destinations.includes(payload.destination)) {
    throw new Error("EON returned an unsupported Sanctuary plan.");
  }
  return {
    capability: payload.capability,
    destination: payload.destination,
    rationale: String(payload.rationale || "").slice(0, 240),
    approval: capability.approval || "not_required",
  };
}
