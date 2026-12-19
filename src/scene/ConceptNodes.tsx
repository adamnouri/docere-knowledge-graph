import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getPooledBasicMaterial,
  getSharedGeometries,
  parseHexColor,
  resolveEmissiveColor,
} from '../graphics/geometryPool';
import type { NodeVisualState } from '../types/viewmodel';

export interface ConceptNodesProps {
  nodes: NodeVisualState[];
  selectedConceptId: string | null;
  hoveredConceptId: string | null;
  onSelectConcept: (conceptId: string | null) => void;
  onHoverConcept: (conceptId: string | null) => void;
}

const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => undefined;

/**
 * Renders interactive 3D concept sphere meshes using a pooled SphereGeometry,
 * R3F pointer raycasting (click/hover), selection/bottleneck rings, and
 * InstancedMesh batches for ambient glow halos and base anchor markers.
 *
 * Instancing Justification:
 * Every concept node carries a translucent ambient glow halo and a base anchor ring.
 * Rendering N individual meshes would add 2*N separate WebGL draw calls per frame.
 * Batching them into two InstancedMesh objects reduces overhead to 2 draw calls total
 * regardless of curriculum size while preserving per-node transform and color updates.
 */
export function ConceptNodes({
  nodes,
  selectedConceptId,
  hoveredConceptId,
  onSelectConcept,
  onHoverConcept,
}: ConceptNodesProps) {
  const geometries = useMemo(() => getSharedGeometries(), []);
  const haloInstancedRef = useRef<THREE.InstancedMesh | null>(null);
  const anchorInstancedRef = useRef<THREE.InstancedMesh | null>(null);
  const selectionRingRefs = useRef<Record<string, THREE.Mesh | null>>({});

  const scratchObj = useMemo(() => new THREE.Object3D(), []);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  const haloMaterial = useMemo(
    () =>
      getPooledBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const anchorMaterial = useMemo(
    () =>
      getPooledBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  // Synchronize static instance transforms & colors whenever nodes or selection/hover change.
  useLayoutEffect(() => {
    const haloMesh = haloInstancedRef.current;
    const anchorMesh = anchorInstancedRef.current;

    nodes.forEach((node, index) => {
      const isSelected = node.concept.id === selectedConceptId;
      const isHovered = node.concept.id === hoveredConceptId;
      const isBottleneck = node.role === 'bottleneck';

      if (haloMesh) {
        const haloScale =
          node.radius *
          (isSelected
            ? 1.72
            : isHovered
              ? 1.56
              : isBottleneck
                ? 1.52
                : node.highlighted
                  ? 1.42
                  : node.dimmed
                    ? 1.05
                    : 1.26);

        scratchObj.position.set(node.position.x, node.position.y, node.position.z);
        scratchObj.rotation.set(0, 0, 0);
        scratchObj.scale.setScalar(haloScale);
        scratchObj.updateMatrix();
        haloMesh.setMatrixAt(index, scratchObj.matrix);

        scratchColor.copy(parseHexColor(node.color));
        if (node.dimmed) {
          scratchColor.multiplyScalar(0.3);
        } else if (isSelected || isHovered || isBottleneck) {
          scratchColor.lerp(new THREE.Color('#ffffff'), 0.25);
        }
        haloMesh.setColorAt(index, scratchColor);
      }

      if (anchorMesh) {
        const anchorScale = node.radius * (isSelected ? 1.38 : 1.12);
        scratchObj.position.set(
          node.position.x,
          node.position.y - node.radius * 1.18,
          node.position.z,
        );
        scratchObj.rotation.set(-Math.PI / 2, 0, 0);
        scratchObj.scale.setScalar(anchorScale);
        scratchObj.updateMatrix();
        anchorMesh.setMatrixAt(index, scratchObj.matrix);

        scratchColor.copy(parseHexColor(node.color));
        if (node.dimmed) {
          scratchColor.multiplyScalar(0.35);
        }
        anchorMesh.setColorAt(index, scratchColor);
      }
    });

    if (haloMesh) {
      haloMesh.count = nodes.length;
      haloMesh.instanceMatrix.needsUpdate = true;
      if (haloMesh.instanceColor) {
        haloMesh.instanceColor.needsUpdate = true;
      }
    }

    if (anchorMesh) {
      anchorMesh.count = nodes.length;
      anchorMesh.instanceMatrix.needsUpdate = true;
      if (anchorMesh.instanceColor) {
        anchorMesh.instanceColor.needsUpdate = true;
      }
    }
  }, [nodes, selectedConceptId, hoveredConceptId, scratchObj, scratchColor]);

  // Subtle animation for bottleneck/selected halos and selection rings.
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const haloMesh = haloInstancedRef.current;

    if (haloMesh) {
      let matrixDirty = false;
      nodes.forEach((node, index) => {
        const isSelected = node.concept.id === selectedConceptId;
        const isBottleneck = node.role === 'bottleneck';
        if (!isSelected && !isBottleneck) {
          return;
        }
        const baseScale = node.radius * (isSelected ? 1.72 : 1.52);
        const pulse = 1 + Math.sin(t * (isSelected ? 3.2 : 2.5) + index) * 0.08;
        scratchObj.position.set(node.position.x, node.position.y, node.position.z);
        scratchObj.rotation.set(0, 0, 0);
        scratchObj.scale.setScalar(baseScale * pulse);
        scratchObj.updateMatrix();
        haloMesh.setMatrixAt(index, scratchObj.matrix);
        matrixDirty = true;
      });
      if (matrixDirty) {
        haloMesh.instanceMatrix.needsUpdate = true;
      }
    }

    for (const node of nodes) {
      const ring = selectionRingRefs.current[node.concept.id];
      if (ring) {
        ring.rotation.z = t * 0.7;
        ring.rotation.x = Math.PI * 0.35 + Math.sin(t * 1.1) * 0.12;
      }
    }
  });

  const handlePointerOver = (
    event: ThreeEvent<PointerEvent>,
    conceptId: string,
  ) => {
    event.stopPropagation();
    onHoverConcept(conceptId);
  };

  const handlePointerOut = (
    event: ThreeEvent<PointerEvent>,
    conceptId: string,
  ) => {
    event.stopPropagation();
    if (hoveredConceptId === conceptId) {
      onHoverConcept(null);
    }
  };

  const handleClick = (
    event: ThreeEvent<MouseEvent>,
    conceptId: string,
  ) => {
    event.stopPropagation();
    onSelectConcept(conceptId);
  };

  const instanceCount = Math.max(nodes.length, 1);

  return (
    <group name="concept-nodes-layer">
      {/* Batched ambient glow halos (1 draw call for all nodes) */}
      <instancedMesh
        key={`halos-${instanceCount}`}
        ref={haloInstancedRef}
        args={[geometries.haloSphere, haloMaterial, instanceCount]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />

      {/* Batched base anchor markers (1 draw call for all nodes) */}
      <instancedMesh
        key={`anchors-${instanceCount}`}
        ref={anchorInstancedRef}
        args={[geometries.anchorDisc, anchorMaterial, instanceCount]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />

      {/* Interactive concept spheres using pooled SphereGeometry */}
      {nodes.map((node) => {
        const isSelected = node.concept.id === selectedConceptId;
        const isHovered = node.concept.id === hoveredConceptId;
        const isBottleneck = node.role === 'bottleneck';

        const scale =
          node.radius * (isSelected ? 1.18 : isHovered ? 1.12 : 1.0);
        const emissiveColor = resolveEmissiveColor(
          node.emissiveColor,
          node.color,
        );
        const emissiveIntensity = isSelected
          ? 0.55
          : isHovered
            ? 0.42
            : isBottleneck
              ? 0.34
              : node.highlighted
                ? 0.24
                : node.dimmed
                  ? 0.04
                  : 0.14;

        const showRing = isSelected || isHovered || isBottleneck;
        const ringColor = isSelected
          ? '#38bdf8'
          : isHovered
            ? '#f8fafc'
            : '#f43f5e';
        const ringMaterial = showRing
          ? getPooledBasicMaterial({
              color: ringColor,
              opacity: isSelected ? 0.95 : isHovered ? 0.8 : 0.72,
              transparent: true,
              depthWrite: false,
            })
          : null;

        return (
          <group
            key={node.concept.id}
            position={[node.position.x, node.position.y, node.position.z]}
          >
            <mesh
              name={`concept-node-${node.concept.id}`}
              geometry={geometries.nodeSphere}
              scale={scale}
              onClick={(e) => handleClick(e, node.concept.id)}
              onPointerOver={(e) => handlePointerOver(e, node.concept.id)}
              onPointerOut={(e) => handlePointerOut(e, node.concept.id)}
            >
              <meshStandardMaterial
                color={node.color}
                emissive={emissiveColor}
                emissiveIntensity={emissiveIntensity}
                roughness={0.3}
                metalness={0.2}
                transparent={node.opacity < 0.99}
                opacity={node.opacity}
              />
            </mesh>

            {showRing && ringMaterial && (
              <mesh
                ref={(el) => {
                  selectionRingRefs.current[node.concept.id] = el;
                }}
                geometry={geometries.selectionRing}
                material={ringMaterial}
                scale={scale}
                raycast={NOOP_RAYCAST}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
