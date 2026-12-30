# Portfolio Drive

Explore Ahad Hashmani’s work in data science, analytics and engineering through a ten-stop drive or a conventional portfolio. The opening screen links directly to four projects. **View portfolio** opens the current roles, research, project archive and contact links without requiring a drive.

For recruiting, share the site URL with `#portfolio` appended. The profile and direct project links skip the 3D bundle until a visitor opens the drive. Search across projects by tool or topic, copy a project link, or choose **Print profile** to print or save a one-page overview. It uses the public portfolio content and keeps personal contact details private.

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

**Start tour** begins on Experience Highway, 55 metres east of Maxel Lab at Penn. Drive straight and brake at the bay, or choose **Jump to stop**. Explore AI research at Maxel Lab and product analytics at Togetherwork before heading west to GRID.

At GRID, drive through the checkered entrance or choose **Jump to entrance** and drive the final 28 metres. The pit box opens the GRID showcase with a video, four screenshots, the [playable app](https://ahadhashmani.github.io/grid-f1-racing/) and the [source](https://github.com/AhadHashmani/grid-f1-racing).

Close the project to watch the crew fit the booster. Drive out the far end and follow the mint chevrons onto Lake Shore Drive. Visit TxFlood, RoboticsOps and ScorecastML, then UT Austin on University Lane. The final stops are FIFA World Cup 26, FoodScope AI and Axiom Finance. The last panel includes LinkedIn and GitHub links.

**Map** lists 17 stops on seven roads covering 4.3 km. Choose **Set route** and select a pin for turn-by-turn guidance from the current location. The route updates if you miss a turn. **Fast travel** takes you to a parking space, or to the entrance at GRID. **Free drive** starts facing Experience Highway.

| Control | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A / D or ← / → | Steer |
| Shift | Boost after visiting the GRID garage |
| Space and steering | Drift |
| V | Cycle chase, close and wide cameras |
| E or Enter | Open a nearby stop |
| R | Restart the current tour leg, or reset to the plaza in free drive |
| Escape | Close details |

On touchscreens, hold **B** to boost. Boost recharges when released and stays unlocked until reload. Opening GRID from the archive leaves boost locked. Reduced motion and the Canvas fallback skip the installation animation. The upgrade is still granted only after closing the project in the pit lane. Select the AH mark to return to the launch screen. Select **Audio** to enable driving sounds. Checkpoint and sticker progress stay in the current browser.

## Rendering

The WebGL drive uses tile-based instancing, procedural surface maps, directional shadows, animated clouds and a reflecting lake. Try **Golden**, **Day**, **Blue** and **Night** from the driving toolbar. On WebGL 2 devices with floating-point color buffers, a quarter-resolution pass combines bloom with shadow-based volumetric lighting before color grading. Devices without that extension retain textured water, shadows and direct scene rendering. The static launch illustration and the Canvas fallback use a separate drawing path.

## Implementation

- [Content](src/content.js) holds five roles, UT Austin education, LaunchCode coursework, 23 project records, skills and activities. Project links use `#project/<id>`. Keep source qualifications, fork status and synthetic-data limitations visible. No private contact fields or résumé files are bundled.
- [Road network](src/network.js) defines the curves, parking locations, water and collision layout shared by the renderer and [interactive map](src/atlas.js). [Landmarks](src/landmarks.js) builds the lake, pier, campus, stadium details and dunk sculpture.
- [Garage](src/garage.js) choreographs the car and mechanic. [Exhibits](src/exhibits.js) and [stop styles](stops.css) customize the project panels. The GRID video and screenshot resources load on demand.
- [Navigation](src/navigation.js) routes along shared road junctions and caches shortest paths by destination. [Route markers](src/route-markers.js) draw the next portion of that route.
- [Driving and navigation](src/main.js) share a 60 Hz fixed-step simulation between the Three.js scene and the older Canvas fallback. Physics coordinates use decimetres. Steering response, coasting, drift, boost and camera easing are tunable in that module.
- [City renderer](src/city.js) sets up the vehicle, environment lighting, cameras, wheel animation, contact shadow and optional collision effects. [Districts](src/districts.js) batches repeated geometry and builds façades, roads, signs, trees, stadium and exhibits. [Sunset](src/sunset.js) draws the opening skyline on resize.
- [GRID modules](src/grid/) adapt the original car and collision effects from Ahad’s racing project. Jolt simulates debris and Effekseer draws impact flashes. They load on entering the 3D drive and are skipped for reduced motion. The player uses the fixed-step arcade controller. Motion animates launch text and project details.
- Canvas fallback preserves the driving route on browsers without WebGL 2. It uses simpler artwork and a coupe. Signs, trees and exhibits are non-solid. The environment is illustrative and the buildings use simple collision volumes.

## Sources

See [research and design decisions](docs/research.md), [asset credits](docs/asset-licenses.md) and the [content checklist](docs/content-checklist.md). The project results shown are reported by their respective repositories. The portfolio test suite does not retrain the models or reproduce those studies.

## Lighting and audio

Select **Night** while driving to see the moving headlight, streetlamps, individual offices and illuminated campus windows. [Surface materials](src/surfaces.js) generate local, repeatable color, roughness and normal maps for the road, stone, rubber and carbon weave.

[Driving audio](src/drive-audio.js) uses the Web Audio API after opt-in. The engine, road noise and tire slip follow the simulation. The default impact, garage, installation, unlock and boost effects are synthesized locally. No third-party audio is bundled.

For optional licensed Higgsfield audio exports, add individual files to `src/audio/higgsfield/` with the names `impact`, `garage`, `install`, `unlock` or `boost` and a lowercase `.wav`, `.mp3` or `.ogg` extension. Use one file per effect. Vite includes them on the next build. Missing or undecodable files keep the synthesized effect.
