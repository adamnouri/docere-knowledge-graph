# Agent Coordination & Architecture Contract

This repository uses strict module boundaries coordinated by the Lead Orchestrator.

## Module Ownership

- **Agent 1 (Architecture & Graph Algorithms)**: `src/types/`, `src/data/`, `src/algorithms/`
- **Agent 2 (Three.js Rendering Engine)**: `src/scene/`, `src/graphics/`
- **Agent 3 (Teacher Dashboard)**: `src/components/`, `src/pages/`, `src/styles/`
- **Agent 4 (State Management & Visualization Modes)**: `src/state/`, `src/modes/`, `src/hooks/`
- **Agent 5 (QA & Performance)**: `tests/`, `e2e/`
- **Agent 6 (Documentation & DevOps)**: `docs/`, `.github/`, `README.md`, `CONTRIBUTING.md`
- **Lead Orchestrator**: Integration (`src/App.tsx`, `src/main.tsx`), dependencies, branch merges, final validation.

## Shared Principles

1. All data contracts and view-model types live in `src/types/`.
2. Edge direction is strictly `sourceId` (prerequisite concept) -> `targetId` (dependent concept).
3. Missing mastery data (`null` or absent `MasteryRecord`) must remain `unknown`, never coerced to `0`.
4. Interventions are framed as teacher-reviewable hypotheses supported by synthetic evidence, never proven causal claims.
5. Renderer (`src/scene/`, `src/graphics/`) consumes `SceneGraphViewModel` and `NodeVisualState` / `EdgeVisualState` without duplicating mastery or intervention business logic.
6. Dashboard UI (`src/components/`, `src/pages/`) consumes typed view models and callbacks without embedding raw Three.js internals.
