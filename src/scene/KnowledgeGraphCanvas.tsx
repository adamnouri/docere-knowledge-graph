import {
  Component,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { isWebGLAvailable } from '../graphics/projectionUtils';
import type { KnowledgeGraphCanvasProps } from '../types/contracts';
import type { CameraProjectionMode } from '../types/viewmodel';
import { AccessibleGraphFallback } from './AccessibleGraphFallback';
import { CameraRig } from './CameraRig';
import { ConceptEdges } from './ConceptEdges';
import { ConceptLabels } from './ConceptLabels';
import { ConceptNodes } from './ConceptNodes';

function WebGLContextMonitor({
  projectionModeRef,
  onContextLost,
}: {
  projectionModeRef: RefObject<CameraProjectionMode>;
  onContextLost: () => void;
}) {
  const gl = useThree((state) => state.gl);

  useLayoutEffect(() => {
    let active = true;
    const canvasEl = gl.domElement;

    const handleLost = (event: Event) => {
      // Ignore intentional forceContextLoss() emitted if <Canvas> ever unmounts.
      if (!active || projectionModeRef.current === 'accessible2d') {
        return;
      }
      event.preventDefault();
      onContextLost();
    };

    canvasEl.addEventListener('webglcontextlost', handleLost);
    return () => {
      active = false;
      canvasEl.removeEventListener('webglcontextlost', handleLost);
    };
  }, [gl, projectionModeRef, onContextLost]);

  return null;
}

interface WebGLErrorBoundaryProps {
  onError: () => void;
  fallback: ReactNode;
  children: ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  override state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    this.props.onError();
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Interactive 3D Three.js + React Three Fiber viewport for the Docere Knowledge Graph.
 * Renders concept nodes, directional prerequisite->dependent edges, distance-aware labels,
 * perspective/orthographic camera rig, and falls back to AccessibleGraphFallback when
 * projectionMode === 'accessible2d' or WebGL is unavailable.
 */
export function KnowledgeGraphCanvas({
  viewModel,
  projectionMode,
  resetNonce,
  onSelectConcept,
  onProjectionModeChange,
  onResetCamera,
}: KnowledgeGraphCanvasProps) {
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable());
  const [webglRuntimeFailed, setWebglRuntimeFailed] = useState(false);
  const [hoveredConceptId, setHoveredConceptId] = useState<string | null>(null);
  const projectionModeRef = useRef<CameraProjectionMode>(projectionMode);

  useLayoutEffect(() => {
    projectionModeRef.current = projectionMode;
  }, [projectionMode]);

  const handleHoverConcept = useCallback((conceptId: string | null) => {
    setHoveredConceptId(conceptId);
  }, []);

  const handleWebGLFailure = useCallback(() => {
    setWebglRuntimeFailed(true);
  }, []);

  const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      onSelectConcept(null);
    } else if (
      (event.key === 'r' || event.key === 'R') &&
      onResetCamera &&
      event.target === event.currentTarget
    ) {
      onResetCamera();
    } else if (
      event.key === '2' &&
      event.altKey &&
      onProjectionModeChange
    ) {
      onProjectionModeChange('accessible2d');
    }
  };

  const canRenderWebGL = webglSupported && !webglRuntimeFailed;
  const isAccessible2d = projectionMode === 'accessible2d';
  const active3DProjection =
    projectionMode === 'orthographic' ? 'orthographic' : 'perspective';

  if (!canRenderWebGL) {
    return (
      <AccessibleGraphFallback
        viewModel={viewModel}
        onSelectConcept={onSelectConcept}
        fallbackReason={isAccessible2d ? 'user-selected' : 'webgl-unavailable'}
      />
    );
  }

  const fallbackElement = (
    <AccessibleGraphFallback
      viewModel={viewModel}
      onSelectConcept={onSelectConcept}
      fallbackReason="webgl-unavailable"
    />
  );

  return (
    <div className="relative h-full w-full min-h-[360px] overflow-hidden bg-[#0b1020]">
      {isAccessible2d && (
        <div className="relative z-10 h-full w-full">
          <AccessibleGraphFallback
            viewModel={viewModel}
            onSelectConcept={onSelectConcept}
            fallbackReason="user-selected"
          />
        </div>
      )}

      {/* Keep Canvas mounted while hidden in 2D Accessible mode so Drei <Html> portals
          and the WebGL context are preserved without React 19 unmount/removeChild churn. */}
      <div
        data-testid="knowledge-graph-canvas"
        tabIndex={isAccessible2d ? -1 : 0}
        role="application"
        aria-label="Interactive 3D Educational Knowledge Graph Viewport"
        aria-hidden={isAccessible2d}
        onKeyDown={handleContainerKeyDown}
        style={{
          cursor: hoveredConceptId ? 'pointer' : 'auto',
          display: isAccessible2d ? 'none' : 'block',
        }}
        className="relative h-full w-full min-h-[360px] overflow-hidden bg-[#0b1020] outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
      >
        <WebGLErrorBoundary
          onError={handleWebGLFailure}
          fallback={fallbackElement}
        >
          <Canvas
            frameloop={isAccessible2d ? 'never' : 'always'}
            dpr={[1, 2]}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: 'high-performance',
            }}
            onPointerMissed={() => onSelectConcept(null)}
            style={{ width: '100%', height: '100%', display: 'block' }}
          >
            <WebGLContextMonitor
              projectionModeRef={projectionModeRef}
              onContextLost={handleWebGLFailure}
            />

            <color attach="background" args={['#0b1020']} />
            <fog attach="fog" args={['#0b1020', 40, 92]} />

            {/* Balanced 3-point lighting for clear 3D sphere shading and depth perception */}
            <ambientLight intensity={0.48} color="#cbd5e1" />
            <hemisphereLight args={['#e2e8f0', '#0f172a', 0.68]} />
            <directionalLight
              position={[14, 18, 16]}
              intensity={1.15}
              color="#f8fafc"
            />
            <directionalLight
              position={[-14, -8, -12]}
              intensity={0.38}
              color="#60a5fa"
            />

            {/* Subtle spatial depth grid below the graph */}
            <gridHelper
              args={[46, 23, '#1e293b', '#131c31']}
              position={[0, -8, 0]}
            />

            <CameraRig
              nodes={viewModel.nodes}
              selectedConceptId={viewModel.selectedConceptId}
              projectionMode={active3DProjection}
              resetNonce={resetNonce}
            />

            <ConceptEdges edges={viewModel.edges} nodes={viewModel.nodes} />

            <ConceptNodes
              nodes={viewModel.nodes}
              selectedConceptId={viewModel.selectedConceptId}
              hoveredConceptId={hoveredConceptId}
              onSelectConcept={onSelectConcept}
              onHoverConcept={handleHoverConcept}
            />

            <ConceptLabels
              nodes={viewModel.nodes}
              mode={viewModel.mode}
              selectedConceptId={viewModel.selectedConceptId}
              hoveredConceptId={hoveredConceptId}
              onSelectConcept={onSelectConcept}
            />
          </Canvas>
        </WebGLErrorBoundary>
      </div>
    </div>
  );
}
