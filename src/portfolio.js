import { education, experience, profile, projects } from "./content.js";
import { projectArt } from "./exhibits.js";

function node(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = text;
  return el;
}

export function currentRoles(openRole, visit) {
  const list = document.querySelector("#currentRoles");
  for (const job of experience.filter((item) => item.dates.endsWith("Present"))) {
    const button = node("button", "current-row");
    const title = job.id === "maxel-lab" ? "Maxel Lab · UPenn" : job.organization;
    const icon = node("span", "current-icon", job.mark);
    icon.style.color = job.brandColor;
    icon.setAttribute("aria-hidden", "true");
    const copy = node("span", "");
    copy.append(node("strong", "", title), node("span", "", job.role));
    button.append(icon, copy, node("span", "row-arrow", "↗"));
    button.addEventListener("click", () => openRole(job.id));
    list.append(button);
  }
  const school = node("button", "current-row");
  const copy = node("span", "");
  const degree = education.find((item) => item.id === "ut-ms");
  copy.append(node("strong", "", "UT Austin"), node("span", "", degree.credential));
  const icon = node("span", "current-icon ut-mark", "UT");
  icon.setAttribute("aria-hidden", "true");
  school.append(icon, copy, node("span", "row-arrow", "↓"));
  school.addEventListener("click", () => visit("education"));
  list.append(school);
}

function cardFor(project, open) {
  const card = node("button", "project-card");
  card.dataset.project = project.id;
  card.type = "button";
  card.setAttribute("aria-label", `Read about ${project.title}`);
  card.setAttribute("aria-haspopup", "dialog");
  card.addEventListener("click", () => open(project.id));
  const top = node("span", "project-topline");
  top.append(
    node("span", "project-category", project.category),
    node("span", "project-link-mark", "↗"),
  );
  const art = projectArt(project.id);
  if (art) card.append(art);
  card.append(
    top,
    node("strong", "project-name", project.title),
    node("span", "project-description", project.summary),
  );
  const tools = node("span", "tag-row");
  project.technologies.slice(0, 4).forEach((name) => tools.append(node("span", "tag", name)));
  card.append(
    tools,
    node("span", "project-status", project.demo ? "Live demo available" : project.status),
  );
  return card;
}

const filters = {
  Featured: (p) => p.featured,
  All: () => true,
  "Live demos": (p) => p.demo,
  Python: (p) => p.technologies.includes("Python"),
  Research: (p) => p.observations || p.id === "football-value",
};

export function projectIndex(open) {
  const list = document.querySelector("#projectList");
  const controls = document.querySelector("#projectFilters");
  const input = document.querySelector("#projectQuery");
  const count = document.querySelector("#projectCount");
  const compact = document.querySelector("#compactFilter");
  const featuredFirst = [...projects].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
  const index = featuredFirst.map((p) => ({
    p,
    terms: [
      p.title,
      p.category,
      p.summary,
      p.status,
      ...p.technologies,
      ...Object.values(p.story ?? {}),
    ]
      .join(" ")
      .toLowerCase(),
  }));
  let active = "Featured";
  function render() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const scope = terms.length && active === "Featured" ? "All" : active;
    const records = index.filter(
      ({ p, terms: text }) => filters[scope](p) && terms.every((term) => text.includes(term)),
    );
    for (const button of controls.children)
      button.setAttribute("aria-pressed", String(button.textContent === scope));
    compact.value = scope;
    count.textContent = `${records.length} of ${projects.length}`;
    document.querySelector("#projectsTitle").textContent =
      scope === "Featured" ? "Selected work" : "Project archive";
    list.replaceChildren(...records.map(({ p }) => cardFor(p, open)));
    if (!records.length)
      list.append(
        node("p", "no-projects", "No projects match. Try a tool like Python, R or React."),
      );
    const more = node(
      "button",
      "project-card-more",
      scope === "Featured"
        ? `Browse all ${projects.length} projects ↓`
        : terms.length
          ? "Clear search and filters"
          : "Show selected projects ↑",
    );
    more.addEventListener("click", () => {
      input.value = "";
      active = scope === "Featured" ? "All" : "Featured";
      render();
      const focus = compact.offsetWidth ? compact : controls.querySelector('[aria-pressed="true"]');
      focus.focus({ preventScroll: true });
      document.querySelector("#projects").scrollIntoView({ block: "start" });
    });
    list.append(more);
  }
  function setScope(name) {
    active = name;
    if (name === "Featured") input.value = "";
    render();
  }
  compact.addEventListener("change", () => setScope(compact.value));
  for (const name of Object.keys(filters)) {
    const button = node("button", "", name);
    button.addEventListener("click", () => setScope(name));
    compact.add(new Option(name, name));
    controls.append(button);
  }
  input.addEventListener("input", render);
  render();
}

// This print-only profile uses the public entries, independent of the current project filter.
export function prepareProfile() {
  const paper = document.querySelector("#printSummary");
  const link = (label, url) => {
    const a = node("a", "", label);
    a.href = url;
    return a;
  };
  const heading = (text) => paper.append(node("h2", "", text));
  const contact = node("p", "");
  contact.append(
    profile.location,
    "   ·   ",
    link("linkedin.com/in/ahadhashmani", profile.linkedin),
    "   ·   ",
    link("github.com/AhadHashmani", profile.github),
  );
  paper.append(node("h1", "", profile.name), node("strong", "", profile.headline), contact);
  heading("Experience");
  for (const job of experience) {
    const title = node("div", "paper-title");
    title.append(node("strong", "", job.organization), node("span", "", job.dates));
    paper.append(title, node("div", "paper-role", job.role), node("p", "", job.summary));
  }
  heading("Education");
  for (const item of education) {
    const line = node("div", "paper-title");
    line.append(
      node("strong", "", item.credential + " · " + item.institution),
      node("span", "", item.dates),
    );
    paper.append(line);
  }
  heading("Selected projects");
  for (const id of ["grid-f1-racing", "football-value", "tx-flood"]) {
    const p = projects.find((item) => item.id === id);
    const row = node("p", "");
    row.append(link(p.title, p.demo || p.link), " — ", p.summary);
    paper.append(row);
  }
  heading("Tools");
  const tools = new Set(experience.flatMap((job) => job.tools));
  paper.append(node("p", "", [...tools].join(" · ")));
  document.querySelector("#printProfile").addEventListener("click", () => window.print());
}
