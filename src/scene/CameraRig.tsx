import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import {
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  computeDefaultCameraView,
  computeNodeFocusTarget,
} from '../graphics/projectionUtils';
import type { CameraProjectionMode, NodeVisualState } from '../types/viewmodel';

export interface CameraRigProps {
  nodes: NodeVisualState[];
  selectedConceptId: string | null;
  projectionMode: Exclude<CameraProjectionMode, 'accessible2d'>;
  resetNonce: number;
}

/**
 * Manages Perspective/Orthographic cameras, OrbitControls (damping, zoom, pan),
 * smooth exponential interpolation when selectedConceptId changes, and clean reset on resetNonce.
 */
export function CameraRig({
  nodes,
  selectedConceptId,
  projectionMode,
  resetNonce,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const perspectiveCamRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthographicCamRef = useRef<THREE.OrthographicCamera | null>(null);

  const defaultView = useMemo(() => computeDefaultCameraView(nodes), [nodes]);

  const targetCameraPosRef = useRef(
    new THREE.Vector3(
      defaultView.position.x,
      defaultView.position.y,
      defaultView.position.z,
    ),
  );
  const targetLookAtRef = useRef(
    new THREE.Vector3(
      defaultView.target.x,
      defaultView.target.y,
      defaultView.target.z,
    ),
  );
  const targetOrthoZoomRef = useRef(defaultView.orthoZoom);
  const isTransitioningRef = useRef(false);

  const lastKnownPosRef = useRef(
    new THREE.Vector3(
      defaultView.position.x,
      defaultView.position.y,
      defaultView.position.z,
    ),
  );
  const lastKnownTargetRef = useRef(
    new THREE.Vector3(
      defaultView.target.x,
      defaultView.target.y,
      defaultView.target.z,
    ),
  );

  const prevResetNonceRef = useRef(resetNonce);
  const prevSelectedIdRef = useRef<string | null>(selectedConceptId);
  const prevProjectionRef = useRef(projectionMode);

  // Preserve current camera position and OrbitControls target across projection mode switches.
  useEffect(() => {
    if (prevProjectionRef.current === projectionMode) {
      return;
    }
    prevProjectionRef.current = projectionMode;

    const activeCamera =
      projectionMode === 'perspective'
        ? perspectiveCamRef.current
        : orthographicCamRef.current;

    if (activeCamera) {
      activeCamera.position.copy(lastKnownPosRef.current);
      if (activeCamera instanceof THREE.OrthographicCamera) {
        activeCamera.zoom = targetOrthoZoomRef.current;
        activeCamera.updateProjectionMatrix();
      }
    }

    if (controlsRef.current) {
      controlsRef.current.target.copy(lastKnownTargetRef.current);
      controlsRef.current.update();
    }
  }, [projectionMode]);

  // Smoothly transition camera to focus on a newly selected concept node.
  useEffect(() => {
    if (prevSelectedIdRef.current === selectedConceptId) {
      return;
    }
    prevSelectedIdRef.current = selectedConceptId;

    if (!selectedConceptId) {
      return;
    }

    const selectedNode = nodes.find((n) => n.concept.id === selectedConceptId);
    if (!selectedNode) {
      return;
    }

    const currentPos = lastKnownPosRef.current;
    const focus = computeNodeFocusTarget(
      selectedNode,
      {
        x: currentPos.x,
        y: currentPos.y,
        z: currentPos.z,
      },
      defaultView,
    );

    targetCameraPosRef.current.set(
      focus.position.x,
      focus.position.y,
      focus.position.z,
    );
    targetLookAtRef.current.set(focus.target.x, focus.target.y, focus.target.z);
    targetOrthoZoomRef.current = focus.orthoZoom;
    isTransitioningRef.current = true;
  }, [selectedConceptId, nodes, defaultView]);

  // Smoothly reset camera and target when resetNonce increments.
  useEffect(() => {
    if (prevResetNonceRef.current === resetNonce) {
      return;
    }
    prevResetNonceRef.current = resetNonce;

    targetCameraPosRef.current.set(
      defaultView.position.x,
      defaultView.position.y,
      defaultView.position.z,
    );
    targetLookAtRef.current.set(
      defaultView.target.x,
      defaultView.target.y,
      defaultView.target.z,
    );
    targetOrthoZoomRef.current = defaultView.orthoZoom;
    isTransitioningRef.current = true;
  }, [resetNonce, defaultView]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    const activeCamera = state.camera;

    if (isTransitioningRef.current) {
      const dt = Math.min(delta, 0.05);
      const alpha = 1 - Math.exp(-6.5 * dt);

      activeCamera.position.lerp(targetCameraPosRef.current, alpha);
      if (controls) {
        controls.target.lerp(targetLookAtRef.current, alpha);
      }

      if (
        projectionMode === 'orthographic' &&
        activeCamera instanceof THREE.OrthographicCamera
      ) {
        activeCamera.zoom = THREE.MathUtils.lerp(
          activeCamera.zoom,
          targetOrthoZoomRef.current,
          alpha,
        );
        activeCamera.updateProjectionMatrix();
      }

      if (controls) {
        controls.update();
      }

      const posDist = activeCamera.position.distanceTo(
        targetCameraPosRef.current,
      );
      const targetDist = controls
        ? controls.target.distanceTo(targetLookAtRef.current)
        : 0;

      if (posDist < 0.03 && targetDist < 0.03) {
        activeCamera.position.copy(targetCameraPosRef.current);
        if (controls) {
          controls.target.copy(targetLookAtRef.current);
          controls.update();
        }
        isTransitioningRef.current = false;
      }
    }

    lastKnownPosRef.current.copy(activeCamera.position);
    if (controls) {
      lastKnownTargetRef.current.copy(controls.target);
    }
  });

  return (
    <>
      {projectionMode === 'perspective' ? (
        <PerspectiveCamera
          ref={perspectiveCamRef}
          makeDefault
          fov={46}
          near={0.1}
          far={250}
          position={[
            defaultView.position.x,
            defaultView.position.y,
            defaultView.position.z,
          ]}
        />
      ) : (
        <OrthographicCamera
          ref={orthographicCamRef}
          makeDefault
          near={-100}
          far={250}
          zoom={defaultView.orthoZoom}
          position={[
            defaultView.position.x,
            defaultView.position.y,
            defaultView.position.z,
          ]}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enableZoom
        enablePan
        rotateSpeed={0.75}
        zoomSpeed={0.9}
        panSpeed={0.8}
        minDistance={3.5}
        maxDistance={65}
        minZoom={12}
        maxZoom={140}
        onStart={() => {
          isTransitioningRef.current = false;
        }}
      />
    </>
  );
}
