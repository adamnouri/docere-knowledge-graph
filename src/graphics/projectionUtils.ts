import type { NodeVisualState, Vec3 } from '../types/viewmodel';

export interface GraphBounds {
  min: Vec3;
  max: Vec3;
  center: Vec3;
  radius: number;
}

export interface CameraFocusTarget {
  position: Vec3;
  target: Vec3;
  orthoZoom: number;
}

export interface LabelVisibilityParams {
  nodePosition: Vec3;
  cameraPosition: Vec3;
  isSelected: boolean;
  isHovered: boolean;
  isNeighbor: boolean;
  dimmed: boolean;
  highlighted: boolean;
  maxVisibleDistance?: number;
  fadeStartDistance?: number;
}

export interface LabelVisibilityResult {
  visible: boolean;
  opacity: number;
  scale: number;
  showBadge: boolean;
  zIndex: number;
}

export interface Projected2DPoint {
  x: number;
  y: number;
}

/**
 * Safely detects whether WebGL2 or WebGL1 is available in the current browser context.
 * Cleans up the temporary probe context immediately to avoid exhausting browser context limits.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    if (!window.WebGLRenderingContext) {
      return false;
    }

    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');

    if (!context) {
      return false;
    }

    if (
      'isContextLost' in context &&
      typeof context.isContextLost === 'function' &&
      context.isContextLost()
    ) {
      return false;
    }

    if (
      'getExtension' in context &&
      typeof context.getExtension === 'function'
    ) {
      try {
        const loseContext = context.getExtension('WEBGL_lose_context');
        if (
          loseContext &&
          typeof (loseContext as { loseContext?: () => void }).loseContext ===
            'function'
        ) {
          (loseContext as { loseContext: () => void }).loseContext();
        }
      } catch {
        // Ignore cleanup errors on probe contexts.
      }
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Computes the bounding box, center, and bounding radius for a set of scene nodes.
 */
export function computeGraphBounds(
  nodes: ReadonlyArray<Pick<NodeVisualState, 'position' | 'radius'>>,
): GraphBounds {
  if (nodes.length === 0) {
    return {
      min: { x: -8, y: -5, z: -4 },
      max: { x: 8, y: 5, z: 4 },
      center: { x: 0, y: 0, z: 0 },
      radius: 12,
    };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const node of nodes) {
    const r = Math.max(node.radius, 0.2);
    minX = Math.min(minX, node.position.x - r);
    minY = Math.min(minY, node.position.y - r);
    minZ = Math.min(minZ, node.position.z - r);
    maxX = Math.max(maxX, node.position.x + r);
    maxY = Math.max(maxY, node.position.y + r);
    maxZ = Math.max(maxZ, node.position.z + r);
  }

  const center: Vec3 = {
    x: (minX + maxX) * 0.5,
    y: (minY + maxY) * 0.5,
    z: (minZ + maxZ) * 0.5,
  };

  const dx = maxX - minX;
  const dy = maxY - minY;
  const dz = maxZ - minZ;
  const radius = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.5, 6);

  return {
    min: { x: minX, y: minY, z: minZ },
    max: { x: maxX, y: maxY, z: maxZ },
    center,
    radius,
  };
}

/**
 * Computes the default framing camera position, lookAt target, and orthographic zoom
 * so the full curriculum graph fits cleanly in view with balanced 3D perspective.
 */
export function computeDefaultCameraView(
  nodes: ReadonlyArray<Pick<NodeVisualState, 'position' | 'radius'>>,
): CameraFocusTarget {
  const bounds = computeGraphBounds(nodes);
  const distance = Math.max(bounds.radius * 1.95, 18);

  return {
    position: {
      x: bounds.center.x + bounds.radius * 0.14,
      y: bounds.center.y + bounds.radius * 0.28,
      z: bounds.center.z + distance,
    },
    target: { ...bounds.center },
    orthoZoom: Math.max(18, Math.min(54, 420 / Math.max(bounds.radius, 8))),
  };
}

/**
 * Computes a smooth camera focus position & lookAt target when a concept node is selected.
 * Approaches along the current view ray when possible to minimize disorienting camera rotation.
 */
export function computeNodeFocusTarget(
  node: Pick<NodeVisualState, 'position' | 'radius'>,
  currentCameraPos: Vec3,
  defaultView: CameraFocusTarget,
): CameraFocusTarget {
  const target: Vec3 = { ...node.position };
  const vx = currentCameraPos.x - node.position.x;
  const vy = currentCameraPos.y - node.position.y;
  const vz = currentCameraPos.z - node.position.z;
  const len = Math.sqrt(vx * vx + vy * vy + vz * vz);

  const desiredDistance = Math.max(9.5, node.radius * 12);

  let dirX = 0.12;
  let dirY = 0.22;
  let dirZ = 0.97;

  if (len > 0.5) {
    dirX = vx / len;
    dirY = vy / len;
    dirZ = vz / len;
  }

  // Ensure a gentle positive vertical viewing angle if the camera is nearly horizontal.
  if (Math.abs(dirY) < 0.08) {
    dirY = 0.16;
    const norm = Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ);
    dirX /= norm;
    dirY /= norm;
    dirZ /= norm;
  }

  return {
    position: {
      x: target.x + dirX * desiredDistance,
      y: target.y + dirY * desiredDistance,
      z: target.z + dirZ * desiredDistance,
    },
    target,
    orthoZoom: Math.min(82, Math.max(defaultView.orthoZoom * 1.45, 44)),
  };
}

/**
 * Computes Euclidean distance between two 3D points.
 */
export function distanceVec3(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Calculates distance-aware HTML label visibility, opacity, scale, and badge display
 * so distant unselected labels fade cleanly without cluttering the 3D scene.
 */
export function computeLabelVisibility(
  params: LabelVisibilityParams,
): LabelVisibilityResult {
  const {
    nodePosition,
    cameraPosition,
    isSelected,
    isHovered,
    isNeighbor,
    dimmed,
    highlighted,
    maxVisibleDistance = 36,
    fadeStartDistance = 18,
  } = params;

  if (isSelected || isHovered) {
    return {
      visible: true,
      opacity: 1,
      scale: isSelected ? 1.05 : 1.02,
      showBadge: true,
      zIndex: isSelected ? 30 : 25,
    };
  }

  const dist = distanceVec3(nodePosition, cameraPosition);

  const effectiveFadeStart =
    isNeighbor || highlighted ? fadeStartDistance * 1.35 : fadeStartDistance;
  const effectiveMaxDist =
    isNeighbor || highlighted
      ? maxVisibleDistance * 1.5
      : dimmed
        ? maxVisibleDistance * 0.72
        : maxVisibleDistance;

  if (dist >= effectiveMaxDist) {
    return {
      visible: false,
      opacity: 0,
      scale: 0.88,
      showBadge: false,
      zIndex: 1,
    };
  }

  let distanceFactor = 1;
  if (dist > effectiveFadeStart) {
    const t =
      (dist - effectiveFadeStart) /
      Math.max(effectiveMaxDist - effectiveFadeStart, 0.001);
    // Smoothstep falloff for natural fading.
    const clamped = Math.min(1, Math.max(0, t));
    distanceFactor = 1 - clamped * clamped * (3 - 2 * clamped);
  }

  const roleMultiplier = dimmed ? 0.55 : isNeighbor || highlighted ? 0.96 : 0.88;
  const opacity = Number((distanceFactor * roleMultiplier).toFixed(3));
  const visible = opacity >= 0.08;
  const scale = Number((0.88 + 0.12 * distanceFactor).toFixed(3));
  const showBadge =
    isNeighbor || highlighted || dist < effectiveFadeStart * 1.05;

  return {
    visible,
    opacity: visible ? opacity : 0,
    scale,
    showBadge,
    zIndex: isNeighbor || highlighted ? 15 : 5,
  };
}

/**
 * Projects 3D node positions onto a responsive 2D SVG coordinate space
 * while preserving topological left-to-right flow and domain vertical separation.
 */
export function projectNodesTo2DBounds(
  nodes: ReadonlyArray<NodeVisualState>,
  width: number,
  height: number,
  padding = 72,
): Record<string, Projected2DPoint> {
  const result: Record<string, Projected2DPoint> = {};
  if (nodes.length === 0) {
    return result;
  }

  // Incorporate subtle Z-to-X/Y skew so nodes layered along Z remain visually distinct in 2D.
  const rawPoints = nodes.map((node) => ({
    id: node.concept.id,
    rx: node.position.x + node.position.z * 0.28,
    ry: -(node.position.y + node.position.z * 0.18),
  }));

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const pt of rawPoints) {
    minX = Math.min(minX, pt.rx);
    maxX = Math.max(maxX, pt.rx);
    minY = Math.min(minY, pt.ry);
    maxY = Math.max(maxY, pt.ry);
  }

  const hasSpanX = maxX - minX >= 0.001;
  const hasSpanY = maxY - minY >= 0.001;
  const spanX = hasSpanX ? maxX - minX : 1;
  const spanY = hasSpanY ? maxY - minY : 1;
  const usableW = Math.max(width - padding * 2, 100);
  const usableH = Math.max(height - padding * 2, 100);

  for (const pt of rawPoints) {
    const xNorm = hasSpanX ? (pt.rx - minX) / spanX : 0.5;
    const yNorm = hasSpanY ? (pt.ry - minY) / spanY : 0.5;
    result[pt.id] = {
      x: padding + xNorm * usableW,
      y: padding + yNorm * usableH,
    };
  }

  // Light iterative repulsion pass to guarantee labels/nodes never overlap in 2D fallback.
  const ids = rawPoints.map((p) => p.id);
  const minDist = 66;
  for (let iter = 0; iter < 12; iter += 1) {
    for (let i = 0; i < ids.length; i += 1) {
      const idA = ids[i];
      if (!idA) continue;
      const a = result[idA];
      if (!a) continue;

      for (let j = i + 1; j < ids.length; j += 1) {
        const idB = ids[j];
        if (!idB) continue;
        const b = result[idB];
        if (!b) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0.001 && d < minDist) {
          const push = (minDist - d) * 0.25;
          const nx = dx / d;
          const ny = dy / d;
          a.x = Math.max(padding, Math.min(width - padding, a.x - nx * push));
          a.y = Math.max(padding, Math.min(height - padding, a.y - ny * push));
          b.x = Math.max(padding, Math.min(width - padding, b.x + nx * push));
          b.y = Math.max(padding, Math.min(height - padding, b.y + ny * push));
        }
      }
    }
  }

  return result;
}
