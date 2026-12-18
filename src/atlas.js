import { lake, lanes, world } from "./network.js";

const project = (p) => [8 + (p.x / world.width) * 104, 7 + (p.y / world.height) * 64];
const projectPath = (line) =>
  "M" +
  line
    .map((p) =>
      project(p)
        .map((n) => n.toFixed(2))
        .join(","),
    )
    .join("L");

function shape(svg, name, attributes) {
  const node = document.createElementNS(svg.namespaceURI, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  svg.append(node);
  return node;
}

export function setupAtlas(highlights, stops, visit) {
  const mini = document.querySelector("#routeMiniMap svg");
  const atlas = document.querySelector("#atlas");
  const svg = atlas.querySelector("svg");
  const [cx, cy] = project(lake);
  for (const map of [mini, svg]) {
    const water = shape(map, "ellipse", {
      cx,
      cy,
      rx: (lake.rx / world.width) * 104,
      ry: (lake.ry / world.height) * 64,
      fill: "#266783",
    });
    map.prepend(water);
  }
  const routes = lanes.map((lane) => projectPath(lane.line));
  for (const path of mini.querySelectorAll("path")) path.setAttribute("d", routes.join(""));
  lanes.forEach((lane, i) =>
    shape(svg, "path", {
      d: routes[i],
      stroke: lane.color,
      fill: "none",
      "stroke-linecap": "round",
      "stroke-width": 1.4,
    }),
  );
  mini.querySelectorAll(".mini-stop").forEach((dot, i) => {
    const [x, y] = project(highlights[i]);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.setAttribute("r", 2.45);
  });
  shape(svg, "circle", {
    id: "atlasCar",
    r: 2.1,
    fill: "white",
    stroke: "#141e2d",
    "stroke-width": 0.7,
  });
  const list = document.querySelector("#places");
  document.querySelector("#stopCount").textContent = stops.length + " STOPS";
  stops.forEach((stop, i) => {
    const number = String(i + 1).padStart(2, "0");
    const row = document.createElement("button");
    const pin = document.createElement("button");
    row.type = pin.type = "button";
    row.dataset.stop = stop.id;
    pin.className = "atlas-pin";
    pin.tabIndex = -1;
    pin.textContent = number;
    pin.title = stop.shortTitle;
    pin.setAttribute("aria-label", "Park at " + stop.shortTitle);
    const [x, y] = project(stop);
    pin.style.left = (x / 120) * 100 + "%";
    pin.style.top = (y / 78) * 100 + "%";
    const color = lanes.find((l) => l.id === stop.roadId).color;
    pin.style.background = color;
    row.style.setProperty("--route", color);
    for (const [cls, label] of [
      ["legend-index", number],
      ["", stop.shortTitle],
      ["legend-arrow", "→"],
    ]) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = label;
      row.append(span);
    }
    const go = () => visit(stop);
    row.onclick = pin.onclick = go;
    row.onpointerenter = row.onfocus = () => pin.classList.add("active");
    row.onpointerleave = row.onblur = () => pin.classList.remove("active");
    list.append(row);
    atlas.append(pin);
  });
}

export function positionOnMap(car) {
  const [x, y] = project(car);
  for (const id of ["miniMapCar", "atlasCar"]) {
    const marker = document.getElementById(id);
    if (marker) {
      marker.setAttribute("cx", x);
      marker.setAttribute("cy", y);
    }
  }
}
