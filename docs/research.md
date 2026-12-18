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

[UT Austin’s Tower history](https://tower.utexas.edu/history/) informed the campus silhouette, clock faces and limestone palette. The street layout compresses Austin and Houston landmarks into a fictional driving loop. The TxFlood shoreline, gauge and scenarios are illustrative. The GRID garage uses the portfolio car throughout the installation, followed by the owner’s recorded demonstration.

## Project evidence

- [GRID](https://github.com/AhadHashmani/grid-f1-racing) describes the 21 wall sensors, seven other inputs, frozen qualifying weights and replay procedure. The [live build](https://ahadhashmani.github.io/grid-f1-racing/) responded with the GRID page. The portfolio uses the owner’s local source for the vehicle and effects.
- [Football player market value](https://github.com/AhadHashmani/football-market-value-team-context) reports an XGBoost evaluation on 1,538 players in the held-out 2023 season. The error and coverage figures refer to that snapshot. A valuation difference cannot establish mispricing.
- [FuelLog](https://github.com/AhadHashmani/fuellog) documents the weekly planner, muscle map and nutrition log. The demo link follows the repository’s Pages URL.
- [The Shape of a Shared Mistake](https://github.com/AhadHashmani/the-shape-of-a-shared-mistake) reports 30 runs across six levels of correlated error. Its alignment and transport measures distinguish instantaneous agreement from persistent movement. The project discloses AI assistance.

## Runtime references

[Three.js](https://github.com/mrdoob/three.js) provides WebGL rendering and instancing. [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) provides rigid-body dynamics for fragments. [Effekseer for WebGL](https://github.com/effekseer/EffekseerForWebGL) plays a short ring on hard collisions. [Motion](https://github.com/motiondivision/motion) handles staggered text and dialog transitions. Each optional effect can fail independently of navigation.
