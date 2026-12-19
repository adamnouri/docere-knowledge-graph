# Contributing to Docere Knowledge Graph

Thank you for your interest in contributing to **Docere Knowledge Graph**, an open-source 3D educational knowledge graph visualizer licensed under the [MIT License](LICENSE).

---

## 1. Synthetic-Data-Only & IP Isolation Policy

Before opening a pull request, please ensure your contribution follows these strict project rules:

- **Synthetic data only:** All datasets, fixtures, student names, mastery scores, and learning memories in this repository must be **100% synthetic/fictional**. Never commit real student records, institutional exports, grades, or personally identifiable information (PII).
- **Non-affiliation & IP isolation:** This repository is an independent open-source academic demonstration. Do not submit proprietary Docere code, private backend APIs, internal credentials, or confidential educational platform assets.
- **Missing-data integrity:** Absent or unassessed mastery records (`null` or omitted `MasteryRecord`) must stay classified as `'unknown'` and never be coerced to `0`.
- **Hypothesis-framed interventions:** Any instructional intervention or bottleneck ranking output must be framed as a teacher-reviewable hypothesis grounded in synthetic evidence—never an automated causal claim.

---

## 2. Module Boundaries & Branch / Worktree Conventions

This repository uses clean module ownership boundaries (documented in [`AGENTS.md`](AGENTS.md)) so features can be developed and tested in parallel without merge conflicts:

| Area | Directories |
| --- | --- |
| Shared Contracts | `src/types/` |
| Data & Graph Algorithms | `src/data/`, `src/algorithms/` |
| Modes, Reducer & State Hook | `src/modes/`, `src/state/`, `src/hooks/` |
| 3D Renderer & Graphics Utils | `src/scene/`, `src/graphics/` |
| Teacher Dashboard UI | `src/components/`, `src/pages/`, `src/styles/` |
| Unit, Integration & E2E Tests | `tests/`, `e2e/` |
| Documentation & CI/CD | `docs/`, `.github/`, `README.md`, `CONTRIBUTING.md` |

### Branch & Worktree Naming

- Feature branches target `main` using `feat/<topic>` (for example, `feat/threejs-knowledge-graph`).
- Parallel worktrees follow `wt/<module>` (for example, `wt/docs`, `wt/algorithms`, `wt/renderer`, `wt/modes`, `wt/dashboard`, `wt/verifier`) and keep changes strictly inside their owned directories.
- Changes to shared contracts in `src/types/` should be coordinated carefully across all dependent modules before updating downstream implementations.

---

## 3. Local Development Setup

**Prerequisites:** Node.js `22` or `24` and `npm`.

```bash
npm ci
npm run dev
```

To install Playwright browsers for local E2E testing:

```bash
npx playwright install --with-deps chromium
```

---

## 4. Code Quality, TypeScript & Verification Requirements

TypeScript compilation ([`tsconfig.app.json`](tsconfig.app.json)) enforces strict checking, including:

- `strict: true`
- `noUnusedLocals: true`
- `noUnusedParameters: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`

Every pull request targeting `main` or `feat/*` runs the GitHub Actions CI pipeline ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) and must pass all of the following checks locally before review:

```bash
npm run typecheck   # tsc -b --noEmit
npm run lint        # eslint .
npm run test        # vitest run (unit & React Testing Library integration)
npm run build       # tsc -b && vite build
npm run test:e2e    # playwright test (Chromium WebGL + 2D fallback E2E)
```

---

## 5. Pull Request Checklist

- [ ] All changes respect the module ownership boundaries in [`AGENTS.md`](AGENTS.md).
- [ ] All added/modified datasets and test fixtures are 100% synthetic (no real student records or private IP).
- [ ] Missing mastery data remains `'unknown'` (`null`), never `0`.
- [ ] `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, and `npm run test:e2e` pass cleanly.
- [ ] Any new keyboard or viewport interactions preserve the `'accessible2d'` fallback and ARIA accessibility.
- [ ] Documentation (`README.md`, `docs/architecture.md`, `docs/graphics-pipeline.md`) is updated if contracts, modes, or rendering architecture change.
