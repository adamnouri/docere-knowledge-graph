import { afterEach, describe, expect, it } from 'vitest';
import {
  disposeGeometryPool,
  getPoolStats,
  getPooledBasicMaterial,
  getPooledStandardMaterial,
  getSharedGeometries,
} from './geometryPool';
import {
  computeDefaultCameraView,
  computeLabelVisibility,
  computeNodeFocusTarget,
  isWebGLAvailable,
  projectNodesTo2DBounds,
} from './projectionUtils';
import type { NodeVisualState } from '../types/viewmodel';

function makeNode(
  id: string,
  x: number,
  y: number,
  z: number,
): NodeVisualState {
  return {
    concept: {
      id,
      title: `Concept ${id}`,
      description: `Description for ${id}`,
      domainId: 'dom-1',
    },
    domain: {
      id: 'dom-1',
      name: 'Foundations',
      description: 'Foundations domain',
      color: '#38bdf8',
      order: 1,
    },
    position: { x, y, z },
    radius: 0.65,
    color: '#38bdf8',
    emissiveColor: '#0ea5e9',
    opacity: 1,
    highlighted: false,
    dimmed: false,
    role: 'neutral',
    masteryScore: 82,
    masteryStatus: 'mastered',
    evidenceCount: 3,
    hasMissingData: false,
  };
}

describe('geometryPool', () => {
  afterEach(() => {
    disposeGeometryPool();
  });

  it('reuses shared geometries and pooled materials and disposes cleanly', () => {
    const g1 = getSharedGeometries();
    const g2 = getSharedGeometries();
    expect(g1).toBe(g2);
    expect(g1.nodeSphere).toBe(g2.nodeSphere);
    expect(g1.edgeArrowCone).toBe(g2.edgeArrowCone);

    const m1 = getPooledStandardMaterial({ color: '#38bdf8', opacity: 0.8 });
    const m2 = getPooledStandardMaterial({ color: '#38bdf8', opacity: 0.8 });
    expect(m1).toBe(m2);

    const b1 = getPooledBasicMaterial({ color: '#ffffff', opacity: 0.5 });
    const b2 = getPooledBasicMaterial({ color: '#ffffff', opacity: 0.5 });
    expect(b1).toBe(b2);

    expect(getPoolStats()).toEqual({
      geometriesInitialized: true,
      standardMaterialCount: 1,
      basicMaterialCount: 1,
    });

    disposeGeometryPool();
    expect(getPoolStats()).toEqual({
      geometriesInitialized: false,
      standardMaterialCount: 0,
      basicMaterialCount: 0,
    });
  });
});

describe('projectionUtils', () => {
  it('returns false safely in jsdom when WebGL is unavailable', () => {
    expect(isWebGLAvailable()).toBe(false);
  });

  it('computes default camera view and node focus targets', () => {
    const nodes = [
      makeNode('a', -6, 0, 0),
      makeNode('b', 0, 3, 2),
      makeNode('c', 6, -2, -2),
    ];
    const defaultView = computeDefaultCameraView(nodes);
    expect(defaultView.target.x).toBeCloseTo(0, 1);
    expect(defaultView.position.z).toBeGreaterThan(10);

    const focus = computeNodeFocusTarget(
      nodes[1]!,
      defaultView.position,
      defaultView,
    );
    expect(focus.target).toEqual(nodes[1]!.position);
    expect(focus.position.z).toBeGreaterThan(nodes[1]!.position.z);
  });

  it('fades and hides distant unselected labels while keeping selected labels visible', () => {
    const selected = computeLabelVisibility({
      nodePosition: { x: 0, y: 0, z: -50 },
      cameraPosition: { x: 0, y: 0, z: 20 },
      isSelected: true,
      isHovered: false,
      isNeighbor: false,
      dimmed: false,
      highlighted: false,
    });
    expect(selected.visible).toBe(true);
    expect(selected.opacity).toBe(1);
    expect(selected.showBadge).toBe(true);

    const nearUnselected = computeLabelVisibility({
      nodePosition: { x: 0, y: 0, z: 10 },
      cameraPosition: { x: 0, y: 0, z: 20 },
      isSelected: false,
      isHovered: false,
      isNeighbor: false,
      dimmed: false,
      highlighted: false,
    });
    expect(nearUnselected.visible).toBe(true);
    expect(nearUnselected.opacity).toBeGreaterThan(0.7);

    const farUnselected = computeLabelVisibility({
      nodePosition: { x: 0, y: 0, z: -40 },
      cameraPosition: { x: 0, y: 0, z: 20 },
      isSelected: false,
      isHovered: false,
      isNeighbor: false,
      dimmed: false,
      highlighted: false,
    });
    expect(farUnselected.visible).toBe(false);
    expect(farUnselected.opacity).toBe(0);
  });

  it('projects 3D node positions into bounded 2D diagram coordinates', () => {
    const nodes = [
      makeNode('a', -5, -3, 0),
      makeNode('b', 5, 4, 1),
    ];
    const projected = projectNodesTo2DBounds(nodes, 1000, 620, 70);
    expect(projected.a).toBeDefined();
    expect(projected.b).toBeDefined();
    expect(projected.a!.x).toBeLessThan(projected.b!.x);
    expect(projected.a!.y).toBeGreaterThan(projected.b!.y);
  });
});
