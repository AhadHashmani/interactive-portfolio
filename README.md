# Portfolio Drive

Explore Ahad Hashmani’s work in data science, analytics and engineering through a short drive or a conventional portfolio. The opening screen links directly to four projects. **View portfolio** opens the résumé, research, project archive and contact links without requiring a drive.

![Portfolio Drive with an original GRID car and a sunset over Austin](public/social-preview.jpg)

## Run

Use Node.js 24 LTS and npm. The source uses Vite to resolve modules and bundle the WebAssembly resources. In VS Code, open the folder and run the **Portfolio Drive** task after installing dependencies.

```sh
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:8028/). To test the production output, run the following commands.

```sh
npx playwright install chromium
npm test
npm run build
npm run preview
```

Playwright builds into a temporary directory, starts a loopback server on port 8029 and runs Chromium against the bundled app. Stop a manually running preview before starting the tests. The VS Code Playwright extension discovers the same suite in `tests/`. Deploy the contents of `dist/` to a static host that serves WebAssembly with the correct MIME type. The relative build base supports subdirectory deployments.

## Explore

**Start tour** points the car down Project Expressway. Drive straight to the orange parking bay and slow down beside the cyan Formula car. Press **E** or select **Explore** to open the GRID project, play the [live demo](https://ahadhashmani.github.io/grid-f1-racing/) or read the [source](https://github.com/AhadHashmani/grid-f1-racing). Continue to TxFlood, RoboticsOps and ScorecastML. **Jump to stop** parks at the current stop. **Free drive** starts facing Experience Highway and the stadium.

| Control | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A / D or ← / → | Steer |
| Shift | Boost while charge remains |
| Space and steering | Drift |
| V | Cycle chase, close and wide cameras |
| E or Enter | Open a nearby stop |
| R | Reset to the plaza |
| Escape | Close details |

On touchscreens use the pedals, steering, boost and drift buttons. Use **Map** for direct district access. Select the AH mark to return to the launch screen. Engine audio is opt-in. Checkpoint and sticker progress stay in the current browser.

## Implementation

- [Content](src/content.js) holds five roles, two degrees, 23 project records, skills, activities and coordinates. Project links use `#project/<id>`. Keep source qualifications, fork status and synthetic-data limitations visible. No private contact fields or résumé files are bundled.
- [Driving and navigation](src/main.js) share a 60 Hz fixed-step simulation between the Three.js scene and the older Canvas fallback. Physics coordinates use decimetres. Steering response, coasting, drift, boost and camera easing are tunable in that module.
- [City renderer](src/city.js) sets up the vehicle, environment lighting, cameras, wheel animation, contact shadow and optional collision effects. [Districts](src/districts.js) batches repeated geometry and builds façades, roads, signs, trees, stadium and exhibits. [Sunset](src/sunset.js) draws the opening skyline on resize.
- [GRID modules](src/grid/) adapt the original car and collision effects from Ahad’s racing project. Jolt simulates debris and Effekseer draws impact flashes. They load on entering the 3D drive and are skipped for reduced motion. The player uses the fixed-step arcade controller. Motion animates launch text and project details.
- Canvas fallback preserves the driving route on browsers without WebGL 2. It uses simpler artwork and a coupe. Signs, trees and exhibits are non-solid. The environment is illustrative and the buildings use simple collision volumes.

## Sources

See [research and design decisions](docs/research.md), [asset credits](docs/asset-licenses.md) and the [content checklist](docs/content-checklist.md). The project results shown are reported by their respective repositories. The portfolio test suite does not retrain the models or reproduce those studies.
