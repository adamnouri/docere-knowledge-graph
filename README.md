# Docere Knowledge Graph

An open-source, interactive **3D educational knowledge graph** built with **React**, **TypeScript**, **Three.js**, **React Three Fiber**, and **Tailwind CSS** to visualize computer science curriculum prerequisites, student mastery states, and teacher-reviewable instructional interventions.

**Live Demo:** https://adamnouri.github.io/docere-knowledge-graph/

> [!IMPORTANT]
> **Synthetic Data & Non-Affiliation Notice**
> - **100% Synthetic Data:** All classrooms, curriculum concepts, student profiles, mastery scores, and learning memories bundled in this repository are completely fictional and generated solely for demonstration and academic study. No real student records or PII are included.
> - **IP Isolation & Non-Affiliation:** This project is an independent open-source academic demonstration and contains **no** proprietary Docere platform code, private backend services, or institutional data.

---

## Installation

### Prerequisites

- **Node.js** `22` or `24`
- **npm** (included with Node.js)
- No API keys, database, or private backend required

### Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/adamnouri/docere-knowledge-graph.git
cd docere-knowledge-graph

# 2. Install dependencies from the lockfile
npm ci

# 3. Start the local development server
npm run dev
```

Open the local URL printed by Vite (by default `http://localhost:5173`).

### Production Preview (Optional)

```bash
npm run build
npm run preview
```

---

## How to Use

### 1. Navigate the 3D Viewport

- **Orbit:** Left-click and drag anywhere on the canvas.
- **Zoom:** Scroll up/down (mouse wheel or trackpad pinch).
- **Pan:** Right-click (or two-finger drag) and move.
- **Select & Focus:** Click any 3D concept sphere to smoothly focus the camera and open its details in the right-hand inspector sidebar.
- **Projection Modes:** Use the top-left viewport controls to switch between **Perspective** (3D depth), **Orthographic** (parallel projection), and **2D Accessible** (keyboard-navigable SVG fallback with `Tab` / `Enter` / `Space`).
- **Reset Framing:** Click **Reset View** at any time to restore the default camera angle.

### 2. Switch Visualization Modes

Use the mode tabs in the top-right header:

| Mode | What It Shows | How to Interact |
| --- | --- | --- |
| **Curriculum** | Concept domains and prerequisite-to-dependent DAG structure (`sourceId -> targetId`) | Click any concept to highlight its direct vs. indirect prerequisites and dependents. Toggle **Focus Dependencies** to isolate its connected subgraph. |
| **Mastery** | Estimated comprehension colored by **Mastered** (green), **Developing** (amber), **Needs Attention** (red), or **Unknown** (gray for missing/null evidence, never `0%`) | Switch between **Classroom** and individual students in the top bar, or open **Thresholds** in the viewport overlay to customize `greenMin` (default `80%`) and `amberMin` (default `60%`). |
| **Intervention** | Concepts below `amberMin` and their upstream prerequisite bottleneck paths | Select a classroom or struggling student, click a highlighted target concept, and review the ranked prerequisite bottlenecks, synthetic learning memories, and hypothesis-framed **Suggested Instructional Intervention** in the sidebar. |

### 3. Inspect Concepts & Supporting Evidence

- Click any prerequisite or dependent pill in the right-hand **Concept Inspector** to jump directly to that concept.
- Click **Focus dependencies** / **Show full curriculum** inside the sidebar to isolate or restore the full graph.
- Review **Supporting Learning Memories** (synthetic student questions, misconceptions, and assessments) alongside mastery estimates.

---

## Verification & Development Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Run strict TypeScript typechecking (`tsc -b --noEmit`) |
| `npm run lint` | Run ESLint across TypeScript/TSX sources |
| `npm run test` | Run Vitest + React Testing Library unit & integration tests |
| `npm run build` | Typecheck and build the static production bundle (`dist/`) |
| `npm run test:e2e` | Run Playwright Chromium WebGL & 2D fallback end-to-end tests |

> **First-time E2E setup:** Install Playwright's Chromium binary once before running `npm run test:e2e`:
> ```bash
> npx playwright install --with-deps chromium
> ```
> To regenerate the mode screenshots in `docs/screenshots/`, run `CAPTURE_SCREENSHOTS=1 npm run test:e2e`.

---

## Computer Graphics Principles

This application demonstrates real-time 3D computer graphics concepts implemented with Three.js and React Three Fiber (detailed further in [docs/graphics-pipeline.md](docs/graphics-pipeline.md)):

1. **3D Transformations (Model / World / View):** Shared base geometries live in local model space, translate to deterministic DAG `Vec3` coordinates (`T`) and scale by node radius (`S`) in world space, and transform into camera space via the interactive `OrbitControls` view matrix (`V`).
2. **Perspective & Orthographic Projection:** Users can switch live between `PerspectiveCamera` (natural depth foreshortening across 3D domain layers) and `OrthographicCamera` (parallel projection eliminating foreshortening for structural comparison).
3. **Ambient, Hemisphere & Directional Lighting:** A three-light rig combines uniform ambient fill, sky-to-ground hemisphere shading for spherical depth cues, and directional key lighting over a dark slate academic backdrop, paired with semantic emissive highlights.
4. **Raycasting & Pointer Picking:** Mouse hover and click coordinates in normalized device coordinates (NDC) are unprojected through the active camera into world-space rays via React Three Fiber pointer events (`onClick`, `onPointerOver`, `onPointerOut`) to select and inspect 3D concept spheres.
5. **Smooth Camera Interpolation:** On concept selection or camera reset, the `useFrame` loop interpolates both camera position and `OrbitControls` target smoothly toward the target `Vec3` using frame-rate-independent damping, yielding gracefully to manual user input.
6. **Geometry & Material Reuse:** Node spheres, edge shafts, and arrowhead cones reuse pooled `THREE.BufferGeometry` instances and shared materials/color utilities rather than allocating new GPU buffers per entity, with explicit disposal on cleanup.
7. **Instanced Rendering (`THREE.InstancedMesh`):** Repeating visual elements such as ambient node halos and anchor discs are batched into instanced draw calls via `setMatrixAt` and `setColorAt`, keeping frame rendering responsive as graph size grows.

---

## Graph Algorithms & Educational Data Contract

All shared contracts are defined in [`src/types/`](src/types/index.ts) (see [docs/architecture.md](docs/architecture.md) for the complete system design and `GraphDataProvider` adapter interface):

- **Strict Directed Acyclic Graph (DAG) Semantics & Validation:** Every `ConceptEdge` points strictly from `sourceId` (prerequisite) to `targetId` (dependent). `GraphValidationResult` validates structural and record integrity across 11 issue codes (`PREREQUISITE_CYCLE`, `SELF_LOOP_EDGE`, `DUPLICATE_EDGE`, `DUPLICATE_ID`, `MISSING_CONCEPT_DOMAIN`, `MISSING_EDGE_SOURCE`, `MISSING_EDGE_TARGET`, `INVALID_MASTERY_SCORE`, `MISSING_STUDENT_REF`, `MISSING_CONCEPT_REF`, `MISSING_CLASSROOM_REF`).
- **Prerequisite & Dependent Traversal:** Selecting any concept separates upstream **direct** vs. **indirect** prerequisites and downstream **direct** vs. **indirect** dependents so educators can trace both root foundations and downstream curriculum impact.
- **Missing-Data Semantics (`null` ≠ `0`):** When a student has no `MasteryRecord` for a concept—or when `masteryScore` is `null`—the system classifies the concept as `'unknown'` (`Insufficient data`), never coercing missing assessment evidence to `0%`.
- **Bottleneck Ranking as Teacher-Reviewable Hypotheses:** In Intervention mode, upstream prerequisites for low-mastery concepts are ranked (`RankedBottleneck`) by mastery deficit, traversal depth, and downstream affected count. Every `Intervention` presents a `hypothesisNote` and `suggestedAction` explicitly framed for educator review rather than automated causal diagnosis.

---

## Screenshots

- **Curriculum Mode:** `docs/screenshots/curriculum-mode.png` — Domain-colored 3D DAG with prerequisite/dependent selection highlights.
- **Mastery Mode:** `docs/screenshots/mastery-mode.png` — Threshold-driven Green/Amber/Red mastery coloring with Gray (`unknown`) missing-data preservation.
- **Intervention Mode:** `docs/screenshots/intervention-mode.png` — Highlighted low-mastery targets, upstream prerequisite bottleneck paths, and teacher-reviewable hypothesis sidebar.

---

## Deployment

- **GitHub Pages (Automated):** Pushing to `main` automatically runs verification (`typecheck`, `lint`, `test`, `build`) and deploys `dist/` to GitHub Pages via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
- **Any Static Host:** `vite.config.ts` uses `base: './'`, so `npm run build` produces a self-contained static `dist/` folder deployable at any root domain or subpath.

---

## Documentation & Contributing

- [System Architecture & Extensibility](docs/architecture.md)
- [3D Graphics & Rendering Pipeline](docs/graphics-pipeline.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [CI Workflow](.github/workflows/ci.yml)

---

## License

This project is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 Adam Nouri.
