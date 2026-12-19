# 3D Graphics & Rendering Pipeline

The visualization viewport is built with **Three.js** (`three`), **React Three Fiber** (`@react-three/fiber`), and **Drei** (`@react-three/drei`). In line with the repository's module boundaries, `src/graphics/` and `src/scene/` act as a **pure view-model consumer**: every node coordinate, semantic color, emissive highlight, opacity, edge role, and selection state arrives precomputed inside `SceneGraphViewModel` (`src/types/viewmodel.ts`).

---

## Rendering Architecture Overview

```mermaid
flowchart TB
    VM["SceneGraphViewModel\n(nodes: NodeVisualState[], edges: EdgeVisualState[])"] --> Canvas["KnowledgeGraphCanvas\n(WebGL Check + Lighting + Fallback Gate)"]
    Canvas -->|WebGL OK & 3D Mode| R3F["R3F Canvas\n(Perspective / Orthographic + OrbitControls)"]
    Canvas -->|accessible2d or No WebGL| Fallback["Accessible 2D Fallback\n(Keyboard-Navigable SVG/HTML Graph)"]
    R3F --> Rig["CameraRig\n(useFrame Smooth Interpolation + resetNonce)"]
    R3F --> Nodes["ConceptNodes\n(Pooled SphereGeometry + Raycast Picking + Instanced Halos)"]
    R3F --> Edges["ConceptEdges\n(Directional Cylinders + Oriented Arrowhead Cones)"]
    R3F --> Labels["ConceptLabels\n(Distance-Aware Projected HTML Labels)"]
```

---

## 1. Deterministic 3D Coordinate Layout

Concept nodes are positioned deterministically in 3D world space (`Vec3 = { x, y, z }`) from the curriculum DAG structure:

- **Topological Depth (Progression Axis):** Root prerequisite concepts (in-degree `0`) sit near the origin/entry layer, while dependent concepts advance monotonically along the primary progression axis according to their longest prerequisite path depth. Because prerequisite graphs are validated to be acyclic (`PREREQUISITE_CYCLE` check), every edge `sourceId -> targetId` flows forward cleanly without layout cycles.
- **Domain Clustering (Grouping Axes):** `CurriculumDomain.order` and within-domain concept indices distribute concepts across secondary axes (`y` / `z`), forming legible spatial bands per curriculum domain and reducing edge crossings.
- **World-Space Consistency:** Layout coordinates are computed once per dataset topology (not per render frame), so switching between **Curriculum**, **Mastery**, and **Intervention** modes preserves spatial muscle memory while recoloring and re-emphasizing nodes and edges.

---

## 2. 3D Transformations & Camera Projections

### Model, World, and View Transforms

Every rendered concept obeys the standard Three.js transformation pipeline:

1. **Model Space:** A shared unit sphere (or radius-1 base geometry) centered at `(0, 0, 0)`.
2. **World Space (`M_world = T * R * S`):** Each `NodeVisualState` places its mesh at `position: Vec3` (`T`) and scales uniformly by `radius` (`S`), avoiding per-node geometry allocation.
3. **View & Clip Space (`P * V * M_world`):** `OrbitControls` updates the camera view matrix `V` via user orbit (drag), zoom (scroll), and pan (right-drag). The projection matrix `P` switches dynamically based on `CameraProjectionMode`:
   - `'perspective'`: `PerspectiveCamera` provides natural foreshortening and depth cues (`w`-divide), helping users perceive 3D domain layering.
   - `'orthographic'`: `OrthographicCamera` removes perspective convergence so parallel edges and topological columns align without foreshortening distortion—useful for structural comparison and inspection.

### Smooth Camera Interpolation (`useFrame`)

When `selectedConceptId` changes (via 3D node click or clicking a prerequisite/dependent link in the inspector sidebar), the camera rig smoothly interpolates both the camera position and `OrbitControls` target toward the focused node's `Vec3` inside R3F's `useFrame` loop using frame-rate-independent exponential damping (`1 - Math.exp(-lambda * delta)`). Manual camera movement cancels or overrides target drift so user input always takes precedence, and incrementing `resetNonce` restores the framing to the full-graph overview.

---

## 3. Lighting Model

The scene uses a three-part lighting rig tuned for a dark slate academic viewport:

1. **Ambient Light:** Supplies a low-intensity uniform baseline so shadowed faces of spheres and dimmed nodes never collapse into pure black.
2. **Hemisphere Light:** Applies subtle sky-to-ground tonal contrast, giving spherical nodes clear three-dimensional volume and silhouette separation.
3. **Directional Light:** Casts crisp key highlights across node surfaces to reinforce depth ordering and distinguish active/selected nodes from de-emphasized background nodes.

Semantic states (such as `'selected'`, `'bottleneck'`, or `'needs-attention'`) combine diffuse `color` with `emissiveColor` and `opacity` from `NodeVisualState` so highlighted concepts remain immediately legible regardless of viewing angle.

---

## 4. Raycasting & Pointer Picking

Interactive node selection relies on Three.js raycasting exposed through React Three Fiber pointer events (`onClick`, `onPointerOver`, `onPointerOut`):

- Screen-space pointer coordinates `(x_ndc, y_ndc)` are unprojected through the active camera (`PerspectiveCamera` or `OrthographicCamera`) into a world-space picking ray.
- Ray-mesh intersection tests identify the closest intersected concept node and propagate `onSelectConcept(conceptId)` to the shared reducer/state hook.
- Hover events update cursor state and local hover emphasis without mutating domain state, and clicking empty canvas space clears or preserves selection cleanly according to viewport interaction rules.

---

## 5. Directional Edge & Arrowhead Orientation Math

Each `ConceptEdge` (`sourceId -> targetId`) connects `sourcePos` (prerequisite) to `targetPos` (dependent) with a cylinder shaft and a cone arrowhead pointing strictly toward `targetPos`.

Given endpoints $\mathbf{p}_s = \text{sourcePos}$, $\mathbf{p}_t = \text{targetPos}$, and endpoint node radii $r_s, r_t$:

1. **Direction Vector & Length:**
   $$\mathbf{d} = \mathbf{p}_t - \mathbf{p}_s, \qquad L = \|\mathbf{d}\|, \qquad \hat{\mathbf{u}} = \frac{\mathbf{d}}{L}$$
2. **Radius Trimming (Zero Sphere Penetration):**
   The visible connector starts at the surface of the source sphere and terminates at the surface of the target sphere (plus arrowhead height $h_{\text{cone}}$):
   $$\mathbf{p}_{\text{start}} = \mathbf{p}_s + \hat{\mathbf{u}}\, r_s, \qquad \mathbf{p}_{\text{end}} = \mathbf{p}_t - \hat{\mathbf{u}}\, r_t$$
   The shaft midpoint and cylinder length become:
   $$\mathbf{p}_{\text{shaft}} = \frac{\mathbf{p}_{\text{start}} + (\mathbf{p}_{\text{end}} - \hat{\mathbf{u}}\, h_{\text{cone}})}{2}, \qquad L_{\text{shaft}} = \max(0,\, L - r_s - r_t - h_{\text{cone}})$$
   And the arrowhead cone center sits at:
   $$\mathbf{p}_{\text{cone}} = \mathbf{p}_{\text{end}} - \hat{\mathbf{u}}\, \frac{h_{\text{cone}}}{2}$$
3. **Quaternion Alignment:**
   Three.js `CylinderGeometry` and `ConeGeometry` are aligned along the local $+Y$ axis $\hat{\mathbf{y}} = (0, 1, 0)$ by default. Rather than fragile Euler angles (which suffer from gimbal lock and singularities along $\pm Y$), orientation uses a unit quaternion:
   - Standard case: `quaternion.setFromUnitVectors(UP, dirNorm)`
   - Antipodal edge case ($\hat{\mathbf{u}} \approx (0, -1, 0)$): rotate $\pi$ radians around $(1, 0, 0)$ (`quaternion.setFromAxisAngle(X_AXIS, Math.PI)`).

Visual differentiation (`highlightKind`, `thickness`, `color`, `opacity`, `animated` from `EdgeVisualState`) clearly separates direct prerequisites, indirect prerequisites, direct/indirect dependents, intervention bottleneck paths, and dimmed background edges.

---

## 6. Distance-Aware HTML Projection Labels

To keep text crisp at every DPI without cluttering dense regions of the graph:

- Labels project node world positions `Vec3` into 2D screen coordinates (via Drei `<Html>` / camera projection).
- **Distance Culling & Opacity Falloff:** For each node, the renderer computes the Euclidean distance $d = \|\mathbf{p}_{\text{node}} - \mathbf{p}_{\text{camera}}\|$. Labels beyond a maximum distance threshold fade smoothly or hide unless the node is `'selected'`, `'bottleneck'`, or directly connected (`'direct-prerequisite'`, `'direct-dependent'`).
- **Mode-Aware Badges:** In Mastery and Intervention modes, labels can display the synthetic mastery percentage (or `Unknown` / `?` badge when `masteryScore === null`) alongside the concept title.

---

## 7. Geometry/Material Reuse, Instancing & Memory Management

WebGL draw calls and GPU buffer allocations are minimized through explicit pooling and instancing in `src/graphics/` and `src/scene/`:

- **Geometry Pooling:** Node spheres, edge cylinders, and arrowhead cones share pooled `THREE.BufferGeometry` instances rather than constructing a new `SphereGeometry` or `ConeGeometry` per node/edge. Scale matrices (`radius`, `thickness`, `L_shaft`) handle per-entity sizing.
- **Instanced Rendering (`THREE.InstancedMesh`):** Repeating decorative/ambient markers (such as node selection/glow halos or anchor rings) are batched into an `InstancedMesh`, updating per-instance transformation matrices (`setMatrixAt`) and instance colors (`setColorAt`) in a single draw call instead of $N$ individual mesh draw calls.
- **Material & Color Pooling + Disposal:** Shared materials or color helper lookups prevent unbounded shader program recompilation, and cleanup hooks dispose pooled GPU geometries/materials on unmount to prevent WebGL memory leaks.

---

## 8. WebGL Detection & Accessible 2D Fallback

Not every browser, CI runner, or assistive-technology workflow should depend exclusively on WebGL:

- **WebGL Capability Probe:** `isWebGLAvailable()` tests for a valid `webgl2` or `webgl` rendering context (gracefully catching headless/disabled-GPU errors without throwing uncaught page errors).
- **Automatic & User-Selectable Fallback (`'accessible2d'`):** When `projectionMode === 'accessible2d'` or when WebGL is unavailable, `KnowledgeGraphCanvas` renders the interactive 2D accessible graph view.
- **Full Feature Parity:** The 2D fallback preserves topological layout, directional prerequisite edges, semantic node colors across Curriculum/Mastery/Intervention modes, keyboard focus navigation (`Tab` / `Enter` / `Space`), ARIA labels, and live synchronization with the Concept Inspector Sidebar.
- **Headless CI Rendering:** In Playwright E2E tests ([`playwright.config.ts`](../playwright.config.ts)), Chromium launches with `--use-gl=angle --use-angle=swiftshader` so WebGL canvas rendering and fallback switching are both verified end-to-end.
