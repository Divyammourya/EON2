"""The Sanctuary's path-finder must reach every station without crossing furniture.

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
import { OBSTACLES, STATIONS, WALK_BOUNDS } from "%(layout)s";

const walker = new Walker({ bounds: WALK_BOUNDS, obstacles: OBSTACLES });
const inside = (x, z) => OBSTACLES.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
const failures = [];
const names = Object.keys(STATIONS);
for (const from of names) {
  for (const to of names) {
    const [sx, sz] = STATIONS[from].at;
    const [gx, gz] = STATIONS[to].at;
    const path = walker.plan(sx, sz, gx, gz);
    let x = sx, z = sz;
    for (const [px, pz] of path) {
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        if (inside(x + (px - x) * t, z + (pz - z) * t)) failures.push(`${from}->${to} crosses furniture`);
      }
      x = px; z = pz;
    }
    if (Math.hypot(x - gx, z - gz) > 0.01) failures.push(`${from}->${to} stops short`);
  }
}
console.log(JSON.stringify({ stations: names.length, failures }));
"""


@pytest.mark.skipif(shutil.which("node") is None, reason="Node is not installed")
def test_every_station_is_reachable_from_every_other_without_crossing_furniture():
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
    assert report["stations"] >= 10
    assert report["failures"] == []
