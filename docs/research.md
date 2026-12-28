# Research and design decisions

## Drivable portfolios

| Reference | Relevant pattern | Application here |
| --- | --- | --- |
| [Bruno Simon’s 2019 portfolio](https://github.com/brunosimon/folio-2019) and [2025 portfolio](https://github.com/brunosimon/folio-2025) | A vehicle connects spaces devoted to the creator’s work. | GRID’s original car doubles as the opening visual and the vehicle. Each tour stop opens a real project record. |
| [Avishake Adhikary’s 3D career sandbox](https://github.com/AvishakeAdhikary/3D-Portfolio) | A procedural city separates landmarks, props and interaction markers. | The city renderer builds instances of common structures and uses the same content IDs as the HTML archive. |
| [GHORI CITY](https://github.com/AHMEDALIGHORI/GHORI-CITY) | A cinematic introduction establishes the city before exploration. | An Austin skyline frames the car. Visitors can choose a project immediately or drive. Reduced motion removes the entrance sequence. |
| [City Tour](https://github.com/jstrait/city-tour) | Procedural urban geometry creates variety across a large scene. | Deterministic towers, façade textures and street furniture vary the skyline without a large model download. |

These projects informed design decisions. Their code and assets are not bundled.

## Campus and landmarks

[UT Austin’s Tower history](https://tower.utexas.edu/history/) informed the campus silhouette, clock faces and limestone palette. The street layout compresses Austin and Houston landmarks into a fictional driving loop. The TxFlood shoreline and water-level scenarios are illustrative. The GRID garage uses the portfolio car throughout the installation, after the owner’s recorded demonstration.

## Project evidence

- [GRID](https://github.com/AhadHashmani/grid-f1-racing) describes the 21 wall sensors, seven other inputs, frozen qualifying weights and replay procedure. The [live build](https://ahadhashmani.github.io/grid-f1-racing/) responded with the GRID page. The portfolio uses the owner’s local source for the vehicle and effects.
- [Football player market value](https://github.com/AhadHashmani/football-market-value-team-context) reports an XGBoost evaluation on 1,538 players in the held-out 2023 season. The error and coverage figures refer to that snapshot. A valuation difference cannot establish mispricing.
- [FuelLog](https://github.com/AhadHashmani/fuellog) documents the weekly planner, muscle map and nutrition log. The demo link follows the repository’s Pages URL.
- [The Shape of a Shared Mistake](https://github.com/AhadHashmani/the-shape-of-a-shared-mistake) reports 30 runs across six levels of correlated error. Its alignment and transport measures distinguish instantaneous agreement from persistent movement. The project discloses AI assistance.

## Runtime references

[Three.js](https://github.com/mrdoob/three.js) provides WebGL rendering and instancing. [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) provides rigid-body dynamics for fragments. [Effekseer for WebGL](https://github.com/effekseer/EffekseerForWebGL) plays a short ring on hard collisions. [Motion](https://github.com/motiondivision/motion) handles staggered text and dialog transitions. Each optional effect can fail independently of navigation.

## Rendering references

- [Three.js Water](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/objects/Water.js) supplies the mirror camera, clip plane and reflection texture. The lake combines this installed add-on with a local normal map, shoreline shading, a distance-based reflection refresh rate and moving boats.
- [Three.js InstancedMesh](https://github.com/mrdoob/three.js/blob/dev/src/objects/InstancedMesh.js) batches facade panels, trees and shoreline rocks. City batches are grouped by map tile so the camera can cull them.
- [Three.js UnrealBloomPass](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/UnrealBloomPass.js) and [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) provided references for thresholding and combining light effects. This project implements a small HDR pass with mip-level sampling in [optics.js](../src/optics.js).
- [three-good-godrays](https://github.com/Ameobea/three-good-godrays) provided a reference for integrating light along view rays. The local pass samples the sun shadow map up to the scene depth and packs scattering into the alpha channel of the bloom target. No additional renderer or third-party effect package is installed.
- [Surface maps](../src/surfaces.js) are generated from seeded periodic noise. The material set includes base color, normals and roughness for asphalt, pavement and grass.

## Project previews

- [TxFlood terminal output, 21 November 2026](https://github.com/AhadHashmani/tx-flood/blob/204c25e99399dedf4abf82e346abc58230626f56/README.md#example-terminal-output) supplies the six gauge readings, scores, 24-hour z-scores and fallback labels. The interactive panel redraws the archived output with the configured thresholds from the same README. Three readings are synthetic, the rainfall field was missing, and the long-term anomaly baseline is synthetic.
- [RoboticsOps sample fleet](https://github.com/AhadHashmani/RoboticsOps/blob/95c678f9e71f81f0a1bed44407a34ec8f5e765cd/README.md#whats-real) supplies the four FastAPI vehicle states and battery levels. The portfolio renders these values locally. The capstone and NVIDIA Developer Program descriptions come from Ahad.
