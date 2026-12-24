"""The Sanctuary's path-finder must reach every station on every floor without crossing furniture.

The walker is plain JavaScript, so this test runs it with Node and is skipped
where Node is not installed.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest

SANCTUARY = Path(__file__).resolve().parents[1] / "src" / "api" / "sanctuary"

SCRIPT = """
import { Walker } from "%(walker)s";
import { FLOORS, LIFT, OBSTACLES_BY_FLOOR, STAIRS, STATIONS, WALK_BOUNDS, stationFloor } from "%(layout)s";

const walker = new Walker({ bounds: WALK_BOUNDS, floors: OBSTACLES_BY_FLOOR });
const failures = [];
const inside = (floor, x, z) =>
  OBSTACLES_BY_FLOOR[floor].some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

// every floor: its stations, the stair landings and the lift's front spot
const spots = Array.from({ length: FLOORS }, () => []);
for (const [name, station] of Object.entries(STATIONS)) spots[stationFloor(name)].push([name, station.at]);
for (let k = 0; k < FLOORS; k++) spots[k].push(["lift", LIFT.front]);
STAIRS.flights.forEach((flight, k) => {
  spots[k].push([`flight${k}-entry`, flight.entry]);
  spots[k + 1].push([`flight${k}-exit`, flight.exit]);
});

let count = 0;
for (let floor = 0; floor < FLOORS; floor++) {
  walker.useFloor(floor);
  for (const [from, a] of spots[floor]) {
    if (inside(floor, ...a)) failures.push(`floor ${floor}: ${from} is inside furniture`);
    for (const [to, b] of spots[floor]) {
      count += 1;
      const path = walker.plan(a[0], a[1], b[0], b[1]);
      let x = a[0], z = a[1];
      for (const [px, pz] of path) {
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          if (inside(floor, x + (px - x) * t, z + (pz - z) * t)) failures.push(`floor ${floor}: ${from}->${to} crosses furniture`);
        }
        x = px; z = pz;
      }
      if (Math.hypot(x - b[0], z - b[1]) > 0.01) failures.push(`floor ${floor}: ${from}->${to} stops short`);
    }
  }
}
console.log(JSON.stringify({ stations: Object.keys(STATIONS).length, routes: count, failures: [...new Set(failures)] }));
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="Node is not installed")
def test_every_spot_on_each_floor_is_reachable_without_crossing_furniture():
    script = SCRIPT % {
        "walker": (SANCTUARY / "walker.js").as_uri(),
        "layout": (SANCTUARY / "layout.js").as_uri(),
    }
    result = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        capture_output=True, text=True, timeout=60, check=False,
    )

    assert result.returncode == 0, result.stderr
    report = json.loads(result.stdout)
    assert report["stations"] >= 25
    assert report["routes"] > 100
    assert report["failures"] == []
