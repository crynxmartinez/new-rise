# Farm dispatch

## Play separately from the main farm

From the New Rise folder, run the preview with its own port and SQLite directory. Use the same browser profile and address to return to this save. Keep the server running while playing.

```powershell
$env:NEW_RISE_PORT = "5384"
$env:NEW_RISE_DATA = Join-Path $env:LOCALAPPDATA "New Rise Dispatch Preview"
npm start
```

- [Fresh farm](http://127.0.0.1:5384/) starts with the level 1 barn.
- [Tour farm](http://127.0.0.1:5384/?tour) starts with a developed farm and six workers. Open Quests → Farm tools → Automation. Follow a worker or edit their schedule.

The old code is at commit `8703779`. The local archive `before-dispatch-8703779.zip` contains the tracked source at that revision. Player data stays in its own store. The dispatcher uses the existing save format and rebuilds its tile and route indexes in memory. No migration or farm reset is required.

## What runs where

- One dispatch pass runs before worker movement. Manual work, paid timers, full loads and scheduled areas keep their existing constraints. Eligible workers closest to their primary area get first pick. The dispatcher checks queued tiles and animal identities, active seed and gold commitments, clearing targets and the gold floor. It charges for work when the hand reaches the site.
- A manual harvest waits until growth completes. Other independent jobs can pass it. A blocked route retries after 15 seconds or a layout change. A routine releases unreachable work and avoids repeatedly selecting the same failed targets.
- A module worker builds connected walking areas and shortest paths back to the barn from a 10,000-byte mask assembled in slices. Changes to structures, gates, obstacles, the mailbox, farm boundaries and regrowth invalidate the map. Bounded A* handles individual destinations and serves as a fallback while the map is unavailable. Every step checks live walkability. Animal movement, spending and saves still use the main simulation.
- Background play uses the existing bounded updates. Closing the game freezes farm time.

## Reproduce the checks

Run `npm test` for logic and save compatibility and `npm run test:online` for the local hosted build. With the preview running, run the following from a second PowerShell window. Both benchmarks use headless Opera GX with synthetic farms and skip rendering.

```powershell
$env:NEW_RISE_TEST_URL = "http://127.0.0.1:5384/"
npm run test:dispatch
```

### Observed samples

Ten farmers shared a 100 × 100 field for 2,400 updates of 50 ms each. The fenced case surrounds some of the closest crops. The baseline used the same fixture on `8703779`, before adding the route map checks and throughput assertions. Each column is one run. Browser scheduling and worker startup affect the results.

| Measurement | Open before | Open after | Fenced before | Fenced after |
| --- | ---: | ---: | ---: | ---: |
| Harvested | 370 | 377 | 46 | 296 |
| Delivered | 341 | 334 | 46 | 245 |
| Failed attempts | 0 | 0 | 132 | 2 |
| Duplicate harvests or claims | 0 | 0 | 0 | 0 |
| 99th percentile update, ms | 0.5 | 0.6 | 1.1 | 0.6 |
| Total time in worker updates, ms | 220 | 238 | 1139 | 230 |

The separate 7,368-order test ran 1,900 updates. All ten workers walked concurrently and finished their first jobs, and the visitor reached the farm in both versions. All workers started within 24 updates in both runs. The 99th percentile rose from 0.6 to 1.0 ms and the peak fell from 11.8 to 10.2 ms. These are simulation timings. They do not predict frame rates or long-session performance on other computers.

## Farm management

Press **M** or click **Manage** beneath Quests. You can still scroll to zoom and drag to pan. Hold **Shift** to pan while drawing. Press **Escape** to leave. The panel and its overlays start closed on reload.

- **Map** shows worker destinations and paths, irrigation, crop readiness, access to the barn, animal yards, production, markets, construction, foot traffic, zones and priorities. Hover or tap a tile to inspect it. Foot traffic counts worker visits while the panel is open. It resets on exit.
- **Zones** unlock at barn level 4. Draw or select an area to see requirements, staffing and shortcuts. A circle marks a recommendation. Existing fields, gardens, woodlots, quarries, pastures and orchards keep their routines. Dairy and poultry zones target cows and chickens in enclosed homes. Production, market, residential and delivery districts report on facilities. Their buildings retain their own automation.
- **Team** shows current tasks, targets, cargo, waiting reasons and retry times. Use **Find** to follow a worker. Deploying a worker to a different primary zone replaces their previous zone schedule. Choose **Tasks & queue** for the existing schedule controls. A day shift runs from 05:30 to 19:30 in farm time. Night shifts cover the other hours. Automatic preserves the existing sleep behavior. Direct orders take precedence.
- **Priority** paints persistent work rules inside your farm boundary. Draw inside a compatible work zone. Critical can borrow available qualified workers from other areas. High comes before normal work, low comes last, and suspended excludes tiles from routine work. Normal clears a mark. Direct orders, paid work, active tool strokes and deliveries stay protected. Use **Undo paint** or **Ctrl+Z** to undo the last paint operation in the current management session.
- **Rules** controls plowing and planting, watering order, seed and wheat reserves, rancher feeding and planned breeding, feed stations, farmer help, road preference and the gold reserve. Each field can override planting. A higher local wheat reserve still applies. Breeding needs a target at the animal home.

Run `node tests/manager.mjs` with the preview test URL set as above for the Opera GX management checks. The test uses an isolated browser profile and the tour farm. The dispatch benchmark also exercises a 100 × 100 priority grid with nested low, high, critical and suspended areas. Its first measured run completed 274 harvests and 270 deliveries with zero failed attempts or duplicate harvests. No worker selected work in the suspended area.
