import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getPooledBasicMaterial,
  getPooledStandardMaterial,
  getSharedGeometries,
} from '../graphics/geometryPool';
import type {
  EdgeHighlightKind,
  EdgeVisualState,
  NodeVisualState,
} from '../types/viewmodel';

export interface ConceptEdgesProps {
  edges: EdgeVisualState[];
  nodes: NodeVisualState[];
}

interface ComputedEdgeGeometry {
  edgeState: EdgeVisualState;
  start: THREE.Vector3;
  shaftMid: THREE.Vector3;
  shaftLength: number;
  shaftRadius: number;
  conePos: THREE.Vector3;
  coneRadius: number;
  coneLength: number;
  quaternion: THREE.Quaternion;
  isDashed: boolean;
  dashSegments: Array<{ position: THREE.Vector3; length: number }>;
  emissiveIntensity: number;
  arrowEnd: THREE.Vector3;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => undefined;

function isIndirectHighlight(kind: EdgeHighlightKind): boolean {
  return kind === 'indirect-prerequisite' || kind === 'indirect-dependent';
}

function getEdgeEmissiveIntensity(kind: EdgeHighlightKind): number {
  switch (kind) {
    case 'intervention-path':
      return 0.65;
    case 'direct-prerequisite':
    case 'direct-dependent':
      return 0.45;
    case 'indirect-prerequisite':
    case 'indirect-dependent':
      return 0.22;
    case 'default':
      return 0.1;
    case 'dimmed':
      return 0.02;
  }
}

/**
 * Renders directional dependency edges from sourcePos (prerequisite) to targetPos (dependent).
 * Orientations use quaternion alignment from Three.js +Y up-axis onto the edge direction vector.
 * Visually distinguishes direct, indirect (dashed), intervention-path (animated pulse), and dimmed edges.
 */
export function ConceptEdges({ edges, nodes }: ConceptEdgesProps) {
  const geometries = useMemo(() => getSharedGeometries(), []);
  const pulseRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const nodeRadiusById = useMemo(() => {
    const map = new Map<string, number>();
    for (const node of nodes) {
      map.set(node.concept.id, node.radius);
    }
    return map;
  }, [nodes]);

  const computedEdges = useMemo<ComputedEdgeGeometry[]>(() => {
    const results: ComputedEdgeGeometry[] = [];

    for (const edgeState of edges) {
      const sourceVec = new THREE.Vector3(
        edgeState.sourcePos.x,
        edgeState.sourcePos.y,
        edgeState.sourcePos.z,
      );
      const targetVec = new THREE.Vector3(
        edgeState.targetPos.x,
        edgeState.targetPos.y,
        edgeState.targetPos.z,
      );

      const delta = targetVec.clone().sub(sourceVec);
      const distance = delta.length();
      if (distance < 0.05) {
        continue;
      }

      const dir = delta.clone().divideScalar(distance);
      const sourceRadius = nodeRadiusById.get(edgeState.edge.sourceId) ?? 0.6;
      const targetRadius = nodeRadiusById.get(edgeState.edge.targetId) ?? 0.6;

      const start = sourceVec
        .clone()
        .addScaledVector(dir, sourceRadius + 0.08);
      const tip = targetVec
        .clone()
        .addScaledVector(dir, -(targetRadius + 0.1));

      const availableLength = start.distanceTo(tip);
      if (availableLength < 0.25) {
        continue;
      }

      const thickness = Math.max(0.5, edgeState.thickness);
      const isIndirect =
        isIndirectHighlight(edgeState.highlightKind) ||
        edgeState.edge.relationshipType === 'reinforces';

      const coneLength = Math.min(
        availableLength * 0.45,
        0.3 + thickness * 0.07,
      );
      const coneRadius = 0.1 + thickness * 0.025;
      const shaftRadius =
        edgeState.highlightKind === 'dimmed'
          ? 0.018
          : 0.025 + thickness * 0.012;

      const coneBase = tip.clone().addScaledVector(dir, -coneLength);
      const conePos = tip.clone().addScaledVector(dir, -coneLength * 0.5);
      const shaftLength = Math.max(0.05, start.distanceTo(coneBase));
      const shaftMid = start.clone().lerp(coneBase, 0.5);

      const quaternion = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir);

      const dashSegments: Array<{ position: THREE.Vector3; length: number }> =
        [];
      if (isIndirect && shaftLength > 0.4) {
        const dashCount = Math.max(3, Math.min(10, Math.floor(shaftLength / 0.65)));
        const step = shaftLength / dashCount;
        const dashLen = step * 0.55;
        for (let i = 0; i < dashCount; i += 1) {
          const offset = (i + 0.5) * step;
          dashSegments.push({
            position: start.clone().addScaledVector(dir, offset),
            length: dashLen,
          });
        }
      }

      results.push({
        edgeState,
        start,
        shaftMid,
        shaftLength,
        shaftRadius,
        conePos,
        coneRadius,
        coneLength,
        quaternion,
        isDashed: isIndirect && dashSegments.length > 0,
        dashSegments,
        emissiveIntensity: getEdgeEmissiveIntensity(edgeState.highlightKind),
        arrowEnd: coneBase,
      });
    }

    return results;
  }, [edges, nodeRadiusById]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < computedEdges.length; i += 1) {
      const item = computedEdges[i];
      if (!item || !item.edgeState.animated) {
        continue;
      }
      const mesh = pulseRefs.current[item.edgeState.edge.id];
      if (!mesh) {
        continue;
      }
      const progress = (t * 0.55 + i * 0.19) % 1;
      mesh.position.lerpVectors(item.start, item.arrowEnd, progress);
    }
  });

  return (
    <group name="concept-edges-layer">
      {computedEdges.map((item) => {
        const { edgeState } = item;
        const material = getPooledStandardMaterial({
          color: edgeState.color,
          emissive: edgeState.color,
          emissiveIntensity: item.emissiveIntensity,
          opacity: edgeState.opacity,
          roughness: 0.4,
          metalness: 0.1,
          depthWrite: edgeState.opacity >= 0.95,
        });

        const pulseMaterial = edgeState.animated
          ? getPooledBasicMaterial({
              color:
                edgeState.highlightKind === 'intervention-path'
                  ? '#fda4af'
                  : '#bae6fd',
              opacity: 0.95,
              transparent: true,
              depthWrite: false,
            })
          : null;

        return (
          <group key={edgeState.edge.id} name={`edge-${edgeState.edge.id}`}>
            {item.isDashed ? (
              item.dashSegments.map((seg, idx) => (
                <mesh
                  key={`${edgeState.edge.id}-dash-${idx}`}
                  geometry={geometries.edgeShaftCylinder}
                  material={material}
                  position={seg.position}
                  quaternion={item.quaternion}
                  scale={[item.shaftRadius * 2, seg.length, item.shaftRadius * 2]}
                  raycast={NOOP_RAYCAST}
                />
              ))
            ) : (
              <mesh
                geometry={geometries.edgeShaftCylinder}
                material={material}
                position={item.shaftMid}
                quaternion={item.quaternion}
                scale={[
                  item.shaftRadius * 2,
                  item.shaftLength,
                  item.shaftRadius * 2,
                ]}
                raycast={NOOP_RAYCAST}
              />
            )}

            {/* Directional arrowhead cone pointing from prerequisite (source) to dependent (target) */}
            <mesh
              geometry={geometries.edgeArrowCone}
              material={material}
              position={item.conePos}
              quaternion={item.quaternion}
              scale={[item.coneRadius * 2, item.coneLength, item.coneRadius * 2]}
              raycast={NOOP_RAYCAST}
            />

            {edgeState.animated && pulseMaterial && (
              <mesh
                ref={(el) => {
                  pulseRefs.current[edgeState.edge.id] = el;
                }}
                geometry={geometries.pulseBead}
                material={pulseMaterial}
                position={item.start}
                scale={Math.max(0.08, item.shaftRadius * 2.4)}
                raycast={NOOP_RAYCAST}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
