# Docere Knowledge Graph

An open-source, interactive **3D educational knowledge graph** built with **React**, **TypeScript**, **Three.js**, **React Three Fiber**, and **Tailwind CSS** to visualize computer science curriculum prerequisites, student mastery states, and teacher-reviewable instructional interventions.

**Live Demo:** https://adamnouri.github.io/docere-knowledge-graph/

> [!IMPORTANT]
> **Synthetic Data & Non-Affiliation Notice**
> - **100% Synthetic Data:** All classrooms, curriculum concepts, student profiles, mastery scores, and learning memories bundled in this repository are completely fictional and generated solely for demonstration and academic study. No real student records or PII are included.
> - **IP Isolation & Non-Affiliation:** This project is an independent open-source academic demonstration and contains **no** proprietary Docere platform code, private backend services, or institutional data.

---

## Feature Overview

### Three Visualization Modes

| Mode | Purpose | Visual Encoding & Behavior |
| --- | --- | --- |
| **Curriculum** (`'curriculum'`) | Explore domain structure and prerequisite dependency chains | Nodes are colored by `CurriculumDomain`. Selecting a concept highlights direct and indirect prerequisites (`sourceId -> targetId`) and dependents while dimming unrelated nodes (with optional **Focus Dependencies** isolation). |
| **Mastery** (`'mastery'`) | Inspect classroom-wide or per-student comprehension | Nodes recolor dynamically by `MasteryStatus` using configurable thresholds (`greenMin` default `80`, `amberMin` default `60`): **Mastered** (green), **Developing** (amber), **Needs Attention** (red), and **Unknown** (gray when `masteryScore` is `null` or unrecorded). |
| **Intervention** (`'intervention'`) | Identify upstream prerequisite bottlenecks | Highlights concepts below `amberMin` and traces their upstream prerequisite paths, keeping unrelated concepts de-emphasized (never deleted). Attaches ranked prerequisite bottlenecks (`RankedBottleneck[]`) and hypothesis-framed `suggestedAction` guidance in the inspector. |

### Interactive 3D Controls & 2D Accessible Fallback

- **3D Viewport Controls:** Drag to orbit, scroll to zoom, right-drag to pan, click any concept sphere to inspect and focus the camera, and reset framing via the **Reset View** control.
- **Projection Switching:** Toggle between **Perspective**, **Orthographic**, and **2D Accessible** (`'accessible2d'`) projection modes.
- **Accessible 2D Fallback:** Automatically activates if WebGL is unavailable (or when selected by the user), providing a keyboard-navigable 2D diagram with full node selection, edge highlighting, color legend, and inspector synchronization.
- **Teacher Inspector Sidebar:** Displays concept metadata, mastery estimate and evidence count, clickable direct/indirect prerequisites and dependents, supporting synthetic learning memories, and teacher-reviewable intervention hypotheses.

---

## Computer Graphics Principles

This application demonstrates core real-time 3D computer graphics concepts implemented with Three.js and React Three Fiber (detailed further in [docs/graphics-pipeline.md](docs/graphics-pipeline.md)):

1. **3D Transformations (Model / World / View):** Shared base geometries live in local model space, translate to deterministic DAG `Vec3` coordinates (`T`) and scale by node radius (`S`) in world space, and transform into camera space via the interactive `OrbitControls` view matrix (`V`).
2. **Perspective & Orthographic Projection:** Users can switch live between `PerspectiveCamera` (natural depth foreshortening across 3D domain layers) and `OrthographicCamera` (parallel projection eliminating foreshortening for structural comparison).
3. **Ambient, Hemisphere & Directional Lighting:** A three-light rig combines uniform ambient fill, sky-to-ground hemisphere shading for spherical depth cues, and directional key lighting over a dark slate academic backdrop, paired with semantic emissive highlights.
4. **Raycasting & Pointer Picking:** Mouse hover and click coordinates in normalized device coordinates (NDC) are unprojected through the active camera into world-space rays via React Three Fiber pointer events (`onClick`, `onPointerOver`, `onPointerOut`) to select and inspect 3D concept spheres.
5. **Smooth Camera Interpolation:** On concept selection or camera reset, the `useFrame` loop interpolates both camera position and `OrbitControls` target smoothly toward the target `Vec3` using frame-rate-independent damping, yielding gracefully to manual user input.
6. **Geometry & Material Reuse:** Node spheres, edge shafts, and arrowhead cones reuse pooled `THREE.BufferGeometry` instances and shared materials/color utilities rather than allocating new GPU buffers per entity, with explicit disposal on cleanup.
7. **Instanced Rendering (`THREE.InstancedMesh`):** Repeating visual elements such as ambient node halos / anchor rings are batched into instanced draw calls via `setMatrixAt` and `setColorAt`, keeping frame rendering responsive as graph size grows.

---

## Graph Algorithms & Educational Data Contract

All shared contracts are defined in [`src/types/`](src/types/index.ts) (see [docs/architecture.md](docs/architecture.md) for the complete system design):

- **Strict Directed Acyclic Graph (DAG) Semantics & Validation:** Every `ConceptEdge` points strictly from `sourceId` (prerequisite) to `targetId` (dependent). `GraphValidationResult` validates structural and record integrity across 11 issue codes (`PREREQUISITE_CYCLE`, `SELF_LOOP_EDGE`, `DUPLICATE_EDGE`, `DUPLICATE_ID`, `MISSING_CONCEPT_DOMAIN`, `MISSING_EDGE_SOURCE`, `MISSING_EDGE_TARGET`, `INVALID_MASTERY_SCORE`, `MISSING_STUDENT_REF`, `MISSING_CONCEPT_REF`, `MISSING_CLASSROOM_REF`).
- **Prerequisite & Dependent Traversal:** Selecting any concept separates upstream **direct** vs. **indirect** prerequisites and downstream **direct** vs. **indirect** dependents so educators can trace both root foundations and downstream curriculum impact.
- **Missing-Data Semantics (`null` ≠ `0`):** When a student has no `MasteryRecord` for a concept—or when `masteryScore` is `null`—the system classifies the concept as `'unknown'` (`Insufficient data`), never coercing missing assessment evidence to `0%`.
- **Bottleneck Ranking as Teacher-Reviewable Hypotheses:** In Intervention mode, upstream prerequisites for low-mastery concepts are ranked (`RankedBottleneck`) by mastery deficit, traversal depth, and downstream affected count. Every `Intervention` presents a `hypothesisNote` and `suggestedAction` explicitly framed for educator review rather than automated causal diagnosis.

---

## Quickstart & Local Commands

**Prerequisites:** Node.js `22` or `24` and `npm`.

```bash
# 1. Install dependencies
npm ci

# 2. Start the Vite development server
npm run dev
```

### Verification & Build Scripts

| Command | Description |
| --- | --- |
| `npm run typecheck` | Run strict TypeScript typechecking (`tsc -b --noEmit`) |
| `npm run lint` | Run ESLint across TypeScript/TSX sources |
| `npm run test` | Run Vitest + React Testing Library unit & integration tests |
| `npm run build` | Typecheck and build the production bundle (`dist/`) |
| `npm run test:e2e` | Run Playwright Chromium WebGL & 2D fallback end-to-end tests |

> **Note for E2E tests:** Install the Playwright Chromium browser first with `npx playwright install --with-deps chromium`. Playwright builds and serves the preview server automatically via [`playwright.config.ts`](playwright.config.ts).

---

## Screenshots

End-to-end verification captures full-page screenshots across all three visualization modes (when running Playwright with `CAPTURE_SCREENSHOTS=1`):

- **Curriculum Mode:** `docs/screenshots/curriculum-mode.png` — Domain-colored 3D DAG with prerequisite/dependent selection highlights.
- **Mastery Mode:** `docs/screenshots/mastery-mode.png` — Threshold-driven Green/Amber/Red mastery coloring with Gray (`unknown`) missing-data preservation.
- **Intervention Mode:** `docs/screenshots/intervention-mode.png` — Highlighted low-mastery targets, upstream prerequisite bottleneck paths, and teacher-reviewable hypothesis sidebar.

---

## Academic Demonstration Guide

For a concise live walkthrough of the system's computer graphics and educational analytics capabilities:

1. **Start in Curriculum Mode:** Orbit, zoom, and pan around the 3D layered CS DAG. Click a mid-to-advanced concept (such as *Recursion*) to observe smooth camera interpolation, raycast picking, and directional prerequisite/dependent arrowheads.
2. **Compare Projections & Accessibility:** Switch between **Perspective**, **Orthographic**, and **2D Accessible** modes in the viewport overlay to show foreshortening vs. parallel projection and keyboard-accessible WebGL fallback.
3. **Switch to Mastery Mode:** Toggle between the full classroom aggregate and individual synthetic students (including a student with missing/unassessed records) and adjust the `greenMin` / `amberMin` thresholds to observe real-time recoloring and `Insufficient data` preservation.
4. **Inspect Intervention Mode:** Select a struggling student or concept below `amberMin` to inspect ranked upstream prerequisite bottlenecks, supporting synthetic learning memories, and **Focus Dependencies** isolation.

---

## Documentation & Contributing

- [System Architecture & Extensibility](docs/architecture.md)
- [3D Graphics & Rendering Pipeline](docs/graphics-pipeline.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [CI Workflow](.github/workflows/ci.yml)

---

## License

This project is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 Adam Nouri.
