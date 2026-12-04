# Portfolio Drive

A responsive, resume-backed portfolio for Ahad Hashmani with an optional behind-the-car driving view and a conventional HTML portfolio. The entrance offers three choices: drive a short Highlights Route through TxFlood, RoboticsOps, and ScorecastML; free drive; or open the standard portfolio. Project Expressway is an Austin-inspired miniature city with original creek-gauge, warehouse-conveyor, and simulated-scoreboard landmarks. The route has upcoming-turn guidance, a small map, marked parking bays, and a quick jump to the next exhibit. All five districts and every project remain reachable without driving. Built with HTML, CSS, Canvas 2D, WebGL, and vanilla JavaScript modules; no framework or runtime dependency is required.

The driving scene uses a longer perspective view, layered skyline, sprite-cached trees, warm roadside lighting, detailed building facades, soft camera interpolation, and a low-resolution WebGL atmosphere shader over the Canvas 2D map. Buildings, trees, streetlights, signs, and exhibits are depth-sorted together. The original coupe is rendered as a lit low-poly 3D model with steering, headlights, boost lighting, and a grounded contact shadow; a Canvas version is retained when WebGL is unavailable. Optional engine audio is silent until explicitly enabled. The map shader falls back to a CSS glow and respects reduced-motion preferences. Touch screens use a lower canvas pixel ratio to keep the view responsive. The coupe, project landmarks, employer wordmarks, and FIFA trophy are original illustrations.

The driving view has an original Austin-inspired identity and a compact, immersive scene HUD. Golden-hour, midday, blue-hour, and night color grades can be selected independently from chase, close, and wide camera perspectives. The destination panel and interface can be hidden independently; the portfolio and controls remain available on desktop and touch screens.

The interface uses lightweight CSS motion for status, route prompts, card interactions, and portfolio section reveals. Reduced-motion preferences disable those effects.

## Run locally

ES modules require an HTTP server; do not open `index.html` with `file://`.

- **VS Code:** open the folder and run `index.html` with Live Server.
- **Python:** from this folder, run `python3 -m http.server 8000`, then open `http://localhost:8000`.
- **Node:** use any static HTTP server that serves the folder root.

## Controls

- **W / ↑:** accelerate
- **S / ↓:** brake, then reverse
- **A / ←, D / →:** steer
- **Hold Shift while moving:** boost for about 8 seconds from a full charge; charge refills when released
- Boost draws animated, twin-turbine flame trails behind the car.
- **Hold Space + steer:** drift through turns and leave tire smoke
- **V:** cycle between chase, close, and wide camera perspectives
- **E / Enter:** open the nearby destination
- **R:** reset to the plaza
- Drive shortcuts work while the game surface has focus; focused buttons and links retain their normal Enter/Space behavior.
- **Engine audio:** optional; enable it from the scene controls after the page opens.
- Signs, trees, and billboards are non-solid. If the car remains blocked by a building, it is returned to the nearest clear road.
- **Escape:** close the active panel
- On touch screens, use the on-screen pedals, steering, boost, and drift buttons. Boost works independently while moving; hold drift as you steer.
- Follow the Highlights Route arrow and turn cue to park in each marked bay; use **Jump to next exhibit** to skip the drive. The five-district career checkpoint route is also available from career details. Career checkpoint progress is saved in this browser.
- Checkpoints and role billboards award original, stylized car stickers. Checkpoint and sticker progress are saved separately in this browser.

Every district is also available from the map destination list and the top navigation. Select **Portfolio view** to browse without driving.

## Edit the content

Edit [`src/content.js`](./src/content.js). This is the shared source for the destination interactions and the standard portfolio view.

- `experience`, `education`, and `community` contain resume-backed entries.
- `projects` contains the full 20-entry project inventory; status and verification notes are intentionally retained.
- `skillGroups` groups listed skills without unsupported proficiency ratings.
- `profile` contains public links and the introductory copy.

Project details and links are optional. Do not add a demo URL, screenshot, or result unless it exists and is verified. Keep synthetic data, reported metrics, project status, fork status, and contribution limitations clear. The TxFlood water-level switch is an illustrative schematic—not live USGS data or a validated warning threshold.

## Add a project

Add an object to `projects` in `src/content.js` with a unique `id`, `title`, factual `summary`, `status`, `category`, `technologies`, and (when available) a public `link`. Set `featured: true` to include it in the featured grid. The rest of the catalog remains available under **View all project records**. Project content is rendered into both the portfolio cards and the detail dialog from this same object.

## Move a landmark

Edit the matching district in `districts` in `src/content.js`. `x` and `y` are world coordinates. The road map and camera use world coordinates; keep a destination close enough to an access road for the car to reach its interaction radius.

## Tune driving

Change the `DRIVE` configuration at the top of `src/main.js`. It contains world dimensions, acceleration, braking, speed limits, steering, camera easing, interaction thresholds, and boost drain/recharge. Steering eases into turns, drift slip scales with speed, and the camera adds a small speed-sensitive focal shift; the car also gets speed-sensitive body roll and pitch. The WebGL and Canvas renderers both retain a fallback path. The map renderer caps full-scene drawing at 60 FPS, paces the atmosphere pass separately, and reduces canvas resolution only after sustained slow frames; it recovers resolution gradually when performance is stable. `RENDER_DISTANCE` controls the world view range. `CHECKPOINT_ORDER` controls the guided career route; `STICKERS`, `STADIUM`, and `FOUNTAIN` define collectible rewards and major landmarks. The world renderer and vehicle loop are in the same module to keep this small static release easy to run.

## Assets and deployment

The map, billboards, employer wordmarks, NRG Stadium, fountain, trophy, stickers, project landmarks, and [`social-preview.svg`](./social-preview.svg) are original drawings; employer wordmarks are portfolio identifiers, not official logo reproductions. No external project screenshots are bundled. Fonts are loaded from Google Fonts with system fallbacks. Deploy the project root to any static host that supports ES modules and serves `index.html` as the entry page. Keep all links relative to this root.

## Source and privacy notes

Portfolio facts were transcribed from the supplied master resume/reference, updated October 19, 2026. Historical repository review notes in that source were not rerun for this site. Labels call out prototype, synthetic, coursework, fork, unverified-result, and contribution-review status where applicable. See [`docs/content-checklist.md`](./docs/content-checklist.md) before publication.

The resume source includes a personal phone number and email. Neither is exposed in this website until the owner confirms those contact fields are intended to be public. A public resume download is likewise omitted until an approved public copy is provided. LinkedIn and GitHub links are included.

## Validation and known limitations

Verified in Chromium at 1440×900 and 390×844: keyboard and touch driving, focused Enter/Space controls, keyboard-only project browsing, dialog focus/scroll restoration, project links through Back/Forward/reload, the TxFlood scenario switch, reduced motion, WebGL failure fallback, and contact access without driving. The standard and driving views were captured at both viewport sizes. On the root route, 180 animation-frame intervals averaged 16.67 ms (p95 17.3 ms) at 1440×900 and 16.67 ms (p95 16.9 ms) at 390×844. Before the changes, the same route measured 16.65 ms (p95 17.4 ms) and 16.61 ms (p95 17.4 ms), respectively. These are browser frame intervals, not a formal render-time benchmark. Firefox, Safari, physical mobile devices, and assistive technology were not tested. The world is illustrative and uses simple obstacle collisions; all professional content remains available without driving.
