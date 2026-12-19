# System Architecture

Docere Knowledge Graph is an open-source, client-side TypeScript + React + Three.js application for exploring computer science curriculum prerequisite graphs, mastery states, and teacher-reviewable instructional interventions.

All bundled data is **100% synthetic** (`isSynthetic: true`) and contains no private Docere platform code, production APIs, or real student records.

---

## High-Level Data Flow

The architecture follows a strict unidirectional pipeline in which domain algorithms, mode projections, state management, the 3D WebGL renderer, and the dashboard UI communicate solely through typed contracts in [`src/types/`](../src/types/index.ts).

```mermaid
flowchart LR
    Data["src/data/\nGraphDataProvider\n(Synthetic Dataset)"] --> Alg["src/algorithms/\nValidation, DAG Traversal,\nMastery, Interventions, Layout"]
    Alg --> Modes["src/modes/\nSceneGraphViewModel &\nLegend Builders"]
    State["src/state/ + src/hooks/\nReducer & UseKnowledgeGraphStateResult"] --> Modes
    Modes --> UI["src/pages/ + src/components/\nTeacherDashboard (Typed Props)"]
    Modes --> Scene["src/scene/ + src/graphics/\nKnowledgeGraphCanvas (3D + 2D Fallback)"]
```

### Architectural Invariants

1. **Single source of truth for contracts:** All domain entities, validation types, view models, and component prop interfaces reside in `src/types/graph.ts`, `src/types/viewmodel.ts`, and `src/types/contracts.ts`.
2. **Directed prerequisite semantics:** Every `ConceptEdge` uses `sourceId` as the **prerequisite** concept and `targetId` as the **dependent** concept (`sourceId -> targetId`).
3. **Strict missing-data semantics:** Absent `MasteryRecord` entries and records with `masteryScore: null` map to `MasteryStatus = 'unknown'`. Missing assessment evidence is **never** coerced to `0`.
4. **Hypothesis-framed interventions:** `Intervention` and `RankedBottleneck` structures surface `suggestedAction` and `hypothesisNote` fields as teacher-reviewable hypotheses supported by synthetic evidence—never automated causal claims.
5. **Thin rendering and UI layers:**
   - The 3D renderer (`src/scene/`, `src/graphics/`) consumes `SceneGraphViewModel`, `NodeVisualState`, and `EdgeVisualState` without duplicating mastery or intervention business logic.
   - The dashboard UI (`src/components/`, `src/pages/`) consumes `TeacherDashboardProps` and dispatches typed callbacks without importing Three.js internals.

---

## Module Ownership Boundaries

As defined in [`AGENTS.md`](../AGENTS.md), the codebase is partitioned into isolated modules with clear responsibilities:

| Directory | Responsibility | Key Interfaces / Exports |
| --- | --- | --- |
| `src/types/` | Canonical TypeScript contracts and view models | `GraphDataset`, `GraphDataProvider`, `SceneGraphViewModel`, `KnowledgeGraphCanvasProps`, `TeacherDashboardProps`, `UseKnowledgeGraphStateResult` |
| `src/data/` | Bundled synthetic CS curriculum dataset and provider adapter | `GraphDataProvider` implementation (`isSynthetic: true`) |
| `src/algorithms/` | Pure graph algorithms, validation, mastery math, bottleneck ranking, 3D layout | `GraphValidationResult`, `Intervention`, `RankedBottleneck`, `Vec3` |
| `src/modes/` | Visual encoding for Curriculum, Mastery, and Intervention modes | `SceneGraphViewModel`, `NodeVisualState`, `EdgeVisualState`, `LegendItem` |
| `src/state/` | Pure reducer managing mode, scope, selection, thresholds, projection, focus | State actions & `DEFAULT_MASTERY_THRESHOLDS` |
| `src/hooks/` | React hook binding `GraphDataProvider` + algorithms + modes + state | `UseKnowledgeGraphStateResult` |
| `src/graphics/` | Pooled Three.js geometries, materials, color helpers, WebGL/projection utils | Geometry pool, disposal helpers, WebGL check, label visibility math |
| `src/scene/` | React Three Fiber canvas, nodes, directional edges, labels, camera rig, 2D fallback | `KnowledgeGraphCanvas` (`KnowledgeGraphCanvasProps`) |
| `src/components/`, `src/pages/`, `src/styles/` | Dark academic UI, controls, inspector sidebar, Tailwind v4 tokens | `TeacherDashboard` (`TeacherDashboardProps`) |
| `src/App.tsx`, `src/main.tsx` | Application shell wiring hook state to dashboard and viewport | Root composition |
| `tests/`, `e2e/` | Vitest + React Testing Library suites and Playwright E2E specs | Unit, integration, WebGL rendering & screenshot checks |
| `docs/`, `.github/` | Architecture, graphics pipeline docs, CI/CD workflows | `ci.yml`, `architecture.md`, `graphics-pipeline.md` |

---

## Shared TypeScript Contracts

### 1. Educational Graph Domain (`src/types/graph.ts`)

- **Curriculum Structure:** `Classroom`, `CurriculumDomain` (with `order` and semantic `color`), `ConceptNode` (with optional `difficultyTier`), and `ConceptEdge` (`relationshipType: 'prerequisite' | 'reinforces'`).
- **Evidence & Mastery:** `Student`, `MasteryRecord` (`masteryScore: number | null`, `evidenceCount`, `lastUpdated`), and `LearningMemory` (`memoryType: 'question' | 'misconception' | 'assessment' | 'observation'`).
- **Intervention Hypotheses:** `Intervention` aggregates `affectedStudentIds`, `prerequisiteIds`, `supportingEvidenceIds`, `suggestedAction`, `hypothesisNote`, and `rankedPrerequisites: RankedBottleneck[]`.
- **Integrity Validation:** `GraphValidationResult` returns `valid: boolean` and `issues: GraphValidationIssue[]` covering 11 explicit error/warning codes:
  - Structural graph integrity: `MISSING_CONCEPT_DOMAIN`, `MISSING_EDGE_SOURCE`, `MISSING_EDGE_TARGET`, `SELF_LOOP_EDGE`, `DUPLICATE_EDGE`, `PREREQUISITE_CYCLE`, `DUPLICATE_ID`
  - Record integrity: `INVALID_MASTERY_SCORE`, `MISSING_STUDENT_REF`, `MISSING_CONCEPT_REF`, `MISSING_CLASSROOM_REF`

### 2. Scene View Model (`src/types/viewmodel.ts`)

The mode builder projects raw domain data into a render-ready `SceneGraphViewModel`:

- **Modes & Projection:** `VisualizationMode` (`'curriculum' | 'mastery' | 'intervention'`), `CameraProjectionMode` (`'perspective' | 'orthographic' | 'accessible2d'`).
- **Mastery Thresholds:** `MasteryThresholdConfig` defaults to `DEFAULT_MASTERY_THRESHOLDS = { greenMin: 80, amberMin: 60 }`, classifying scores into `'mastered' | 'developing' | 'needs-attention' | 'unknown'`.
- **Node & Edge Visual States:**
  - `NodeVisualState` supplies precomputed `position: Vec3`, `radius`, `color`, `emissiveColor`, `opacity`, `highlighted`, `dimmed`, `role: NodeRelationRole`, `masteryScore`, `masteryStatus`, `evidenceCount`, and `hasMissingData`.
  - `EdgeVisualState` supplies `sourcePos`, `targetPos`, `color`, `opacity`, `thickness`, `highlightKind: EdgeHighlightKind`, and `animated`.
- **Inspection & Summary:** `GraphSummaryMetrics` tracks `overallMastery: number | null`, `assessedConceptCount`, `totalConceptCount`, `conceptsRequiringAttention`, `unknownDataCount`, and `scopeLabel`. `ConceptInspectionDetail` pre-joins direct/indirect prerequisites, direct/indirect dependents, supporting learning memories with student names, and the active `Intervention`.

### 3. Component & Hook Boundaries (`src/types/contracts.ts`)

- `UseKnowledgeGraphStateResult` exposes reactive state (`viewModel`, `dataset`, `validation`, `classrooms`, `studentsInClassroom`, `mode`, `classroomId`, `studentId`, `selectedConceptId`, `thresholds`, `focusOnly`, `projectionMode`, `resetNonce`) and setters/triggers.
- `TeacherDashboardProps` decouples dashboard layout from viewport implementation via `renderViewport: () => ReactNode`.
- `KnowledgeGraphCanvasProps` decouples the 3D/2D viewport from the sidebar and state management.

---

## Extensibility: Implementing a Custom `GraphDataProvider`

All dataset access flows through the `GraphDataProvider` interface in [`src/types/graph.ts`](../src/types/graph.ts):

```ts
export interface GraphDataProvider {
  readonly sourceLabel: string;
  readonly isSynthetic: boolean;
  getDataset(): Promise<GraphDataset>;
  getDatasetSync(): GraphDataset;
}
```

To connect a future read-only API, LMS export, or local JSON fixture without touching algorithms, modes, or the 3D renderer:

1. **Create an adapter** implementing `GraphDataProvider`:
   - `sourceLabel`: Human-readable badge shown in the UI (e.g., `"Synthetic CS Curriculum Demo"` or `"Local Curriculum JSON"`).
   - `isSynthetic`: Set to `false` only in private deployments that carry real institutional records; keep `true` for all open-source demos and fixtures.
   - `getDataset()`: Asynchronous loader returning a normalized `GraphDataset`.
   - `getDatasetSync()`: Synchronous fallback snapshot (for example, an initial empty or cached `GraphDataset` while `getDataset()` resolves).
2. **Validate before rendering:** Pass the returned `GraphDataset` through the validation pipeline so cycles (`PREREQUISITE_CYCLE`), dangling references, or out-of-range scores surface in `validationIssues` rather than crashing the 3D scene.
3. **Preserve missing-data contracts:** When an external LMS or assessment API lacks evidence for a student-concept pair, emit `masteryScore: null` (or omit the `MasteryRecord`) instead of synthesizing `0`.
4. **Enforce privacy boundaries:** Never commit real student identifiers, credentials, or API tokens to this repository. Keep any private institutional adapter out of public branches and strip PII before visualization.

### Example Adapter Skeleton

```ts
import type { GraphDataProvider, GraphDataset } from '../types';

export class RemoteGraphDataProvider implements GraphDataProvider {
  readonly sourceLabel = 'External Curriculum Adapter';
  readonly isSynthetic = false;
  private cached: GraphDataset;

  constructor(
    private readonly endpointUrl: string,
    initialSnapshot: GraphDataset,
  ) {
    this.cached = initialSnapshot;
  }

  getDatasetSync(): GraphDataset {
    return this.cached;
  }

  async getDataset(): Promise<GraphDataset> {
    const response = await fetch(this.endpointUrl, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch graph dataset: ${response.status}`);
    }
    const dataset = (await response.json()) as GraphDataset;
    this.cached = dataset;
    return dataset;
  }
}
```

---

## Build & Deployment Notes

- **Vite Bundle Splitting:** [`vite.config.ts`](../vite.config.ts) splits `three` and `@react-three/*` into a dedicated `three` Rollup chunk so application UI updates remain decoupled from the WebGL vendor bundle.
- **Static Hosting / GitHub Pages:** The production bundle (`npm run build` -> `dist/`) is purely static. In [`.github/workflows/ci.yml`](../.github/workflows/ci.yml), GitHub Pages deployment is intentionally **disabled / commented out** behind manual `workflow_dispatch` so the repository never auto-deploys without explicit owner approval. If deploying to a repository subpath (`https://<user>.github.io/<repo>/`), configure Vite's `base` option accordingly.
