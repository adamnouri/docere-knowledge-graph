import * as THREE from 'three';

/**
 * Shared reusable Three.js geometries for the Knowledge Graph 3D scene.
 *
 * Geometry & Material Pooling Rationale:
 * - Concept spheres, edge arrowheads, edge shafts, selection rings, and instanced
 *   glow/anchor markers share a small set of normalized unit geometries.
 * - Sharing BufferGeometry instances prevents redundant GPU vertex/index buffer
 *   allocations and avoids VAO churn when switching modes, students, or classrooms.
 * - Pooling edge/halo materials by visual signature reduces WebGL shader program
 *   recompilations and garbage collection pressure across reactive state updates.
 */
export interface SharedGraphGeometries {
  /** Unit sphere (radius 1) scaled per node radius. */
  readonly nodeSphere: THREE.SphereGeometry;
  /** Lower-segment sphere (radius 1) used by InstancedMesh ambient glow halos. */
  readonly haloSphere: THREE.SphereGeometry;
  /** Torus ring (radius 1.32) for selected/hovered/bottleneck node rings. */
  readonly selectionRing: THREE.TorusGeometry;
  /** Flat anchor ring (inner 0.65, outer 1.0) for InstancedMesh node base anchors. */
  readonly anchorDisc: THREE.RingGeometry;
  /** Unit cone (radius 0.5, height 1) oriented along +Y for directional edge arrowheads. */
  readonly edgeArrowCone: THREE.ConeGeometry;
  /** Unit cylinder (radius 0.5, height 1) oriented along +Y for directional edge shafts. */
  readonly edgeShaftCylinder: THREE.CylinderGeometry;
  /** Small unit sphere for animated intervention-path directional pulses. */
  readonly pulseBead: THREE.SphereGeometry;
}

let sharedGeometries: SharedGraphGeometries | null = null;
const pooledStandardMaterials = new Map<string, THREE.MeshStandardMaterial>();
const pooledBasicMaterials = new Map<string, THREE.MeshBasicMaterial>();

function createSharedGeometries(): SharedGraphGeometries {
  return {
    nodeSphere: new THREE.SphereGeometry(1, 32, 24),
    haloSphere: new THREE.SphereGeometry(1, 16, 12),
    selectionRing: new THREE.TorusGeometry(1.34, 0.055, 12, 48),
    anchorDisc: new THREE.RingGeometry(0.72, 1.0, 24),
    edgeArrowCone: new THREE.ConeGeometry(0.5, 1, 12),
    edgeShaftCylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    pulseBead: new THREE.SphereGeometry(1, 12, 10),
  };
}

/**
 * Returns the lazily-initialized shared geometry pool.
 * Safe to call repeatedly across React renders and StrictMode remounts.
 */
export function getSharedGeometries(): SharedGraphGeometries {
  if (!sharedGeometries) {
    sharedGeometries = createSharedGeometries();
  }
  return sharedGeometries;
}

/**
 * Safely parses a CSS hex color string into a THREE.Color with a fallback.
 */
export function parseHexColor(hex: string, fallback = '#94a3b8'): THREE.Color {
  const color = new THREE.Color();
  try {
    color.set(hex);
  } catch {
    color.set(fallback);
  }
  return color;
}

/**
 * Computes an appropriate emissive THREE.Color from base and emissive hex values.
 */
export function resolveEmissiveColor(
  emissiveHex: string,
  fallbackHex: string,
): THREE.Color {
  const candidate = emissiveHex.trim().length > 0 ? emissiveHex : fallbackHex;
  return parseHexColor(candidate, fallbackHex);
}

export interface PooledStandardMaterialOptions {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  roughness?: number;
  metalness?: number;
  depthWrite?: boolean;
}

/**
 * Acquires a pooled MeshStandardMaterial keyed by its visual properties.
 * Quantizes numeric floats to avoid unbounded cache growth during transitions.
 */
export function getPooledStandardMaterial(
  options: PooledStandardMaterialOptions,
): THREE.MeshStandardMaterial {
  const opacity = Number((options.opacity ?? 1).toFixed(2));
  const emissive = options.emissive ?? '#000000';
  const emissiveIntensity = Number((options.emissiveIntensity ?? 0).toFixed(2));
  const roughness = Number((options.roughness ?? 0.35).toFixed(2));
  const metalness = Number((options.metalness ?? 0.15).toFixed(2));
  const depthWrite = options.depthWrite ?? opacity >= 0.99;

  const key = [
    options.color,
    emissive,
    emissiveIntensity,
    opacity,
    roughness,
    metalness,
    depthWrite ? 1 : 0,
  ].join('|');

  const existing = pooledStandardMaterials.get(key);
  if (existing) {
    return existing;
  }

  const material = new THREE.MeshStandardMaterial({
    color: parseHexColor(options.color),
    emissive: parseHexColor(emissive, '#000000'),
    emissiveIntensity,
    roughness,
    metalness,
    transparent: opacity < 0.99,
    opacity,
    depthWrite,
  });

  pooledStandardMaterials.set(key, material);
  return material;
}

export interface PooledBasicMaterialOptions {
  color: string;
  opacity?: number;
  transparent?: boolean;
  depthWrite?: boolean;
  side?: THREE.Side;
  blending?: THREE.Blending;
}

/**
 * Acquires a pooled MeshBasicMaterial for rings, pulses, and unlit markers.
 */
export function getPooledBasicMaterial(
  options: PooledBasicMaterialOptions,
): THREE.MeshBasicMaterial {
  const opacity = Number((options.opacity ?? 1).toFixed(2));
  const transparent = options.transparent ?? opacity < 0.99;
  const depthWrite = options.depthWrite ?? !transparent;
  const side = options.side ?? THREE.FrontSide;
  const blending = options.blending ?? THREE.NormalBlending;

  const key = [
    options.color,
    opacity,
    transparent ? 1 : 0,
    depthWrite ? 1 : 0,
    side,
    blending,
  ].join('|');

  const existing = pooledBasicMaterials.get(key);
  if (existing) {
    return existing;
  }

  const material = new THREE.MeshBasicMaterial({
    color: parseHexColor(options.color),
    opacity,
    transparent,
    depthWrite,
    side,
    blending,
  });

  pooledBasicMaterials.set(key, material);
  return material;
}

/**
 * Returns counts of currently cached geometries and materials for diagnostics/tests.
 */
export function getPoolStats(): {
  geometriesInitialized: boolean;
  standardMaterialCount: number;
  basicMaterialCount: number;
} {
  return {
    geometriesInitialized: sharedGeometries !== null,
    standardMaterialCount: pooledStandardMaterials.size,
    basicMaterialCount: pooledBasicMaterials.size,
  };
}

/**
 * Disposes all pooled Three.js geometries and materials to free GPU memory.
 * Subsequent calls to getSharedGeometries() or material getters will re-create resources cleanly.
 */
export function disposeGeometryPool(): void {
  if (sharedGeometries) {
    sharedGeometries.nodeSphere.dispose();
    sharedGeometries.haloSphere.dispose();
    sharedGeometries.selectionRing.dispose();
    sharedGeometries.anchorDisc.dispose();
    sharedGeometries.edgeArrowCone.dispose();
    sharedGeometries.edgeShaftCylinder.dispose();
    sharedGeometries.pulseBead.dispose();
    sharedGeometries = null;
  }

  for (const material of pooledStandardMaterials.values()) {
    material.dispose();
  }
  pooledStandardMaterials.clear();

  for (const material of pooledBasicMaterials.values()) {
    material.dispose();
  }
  pooledBasicMaterials.clear();
}
