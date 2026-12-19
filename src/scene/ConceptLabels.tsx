import { useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { computeLabelVisibility } from '../graphics/projectionUtils';
import type {
  MasteryStatus,
  NodeVisualState,
  VisualizationMode,
} from '../types/viewmodel';

export interface ConceptLabelsProps {
  nodes: NodeVisualState[];
  mode: VisualizationMode;
  selectedConceptId: string | null;
  hoveredConceptId: string | null;
  onSelectConcept: (conceptId: string | null) => void;
}

function isNeighborRole(role: NodeVisualState['role']): boolean {
  return (
    role === 'direct-prerequisite' ||
    role === 'indirect-prerequisite' ||
    role === 'direct-dependent' ||
    role === 'indirect-dependent' ||
    role === 'bottleneck'
  );
}

function getMasteryBadgeClasses(status: MasteryStatus): string {
  switch (status) {
    case 'mastered':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
    case 'developing':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
    case 'needs-attention':
      return 'bg-rose-500/20 text-rose-300 border-rose-400/40';
    case 'unknown':
      return 'bg-slate-600/30 text-slate-300 border-slate-500/40';
  }
}

function formatMasteryBadge(node: NodeVisualState): string {
  if (node.hasMissingData || node.masteryScore === null) {
    return 'Unknown';
  }
  return `${Math.round(node.masteryScore)}%`;
}

/**
 * Renders distance-aware HTML labels anchored to 3D concept nodes.
 * Mutates label DOM opacity/visibility directly in useFrame to avoid per-frame React re-renders
 * while fading and hiding distant unselected labels for viewport readability.
 */
export function ConceptLabels({
  nodes,
  mode,
  selectedConceptId,
  hoveredConceptId,
  onSelectConcept,
}: ConceptLabelsProps) {
  const camera = useThree((state) => state.camera);
  const labelButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const badgeSpanRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  useFrame(() => {
    const camPos = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
    };

    for (const node of nodes) {
      const btn = labelButtonRefs.current[node.concept.id];
      if (!btn) {
        continue;
      }

      const isSelected = node.concept.id === selectedConceptId;
      const isHovered = node.concept.id === hoveredConceptId;
      const isNeighbor = isNeighborRole(node.role);

      const vis = computeLabelVisibility({
        nodePosition: node.position,
        cameraPosition: camPos,
        isSelected,
        isHovered,
        isNeighbor,
        dimmed: node.dimmed,
        highlighted: node.highlighted,
      });

      btn.style.opacity = String(vis.opacity);
      btn.style.visibility = vis.visible ? 'visible' : 'hidden';
      btn.style.pointerEvents = vis.visible && vis.opacity >= 0.2 ? 'auto' : 'none';
      btn.style.transform = `scale(${vis.scale})`;
      btn.style.zIndex = String(vis.zIndex);

      const badge = badgeSpanRefs.current[node.concept.id];
      if (badge) {
        badge.style.display = vis.showBadge ? 'inline-flex' : 'none';
      }
    }
  });

  const showMasteryModeBadge = mode === 'mastery' || mode === 'intervention';

  return (
    <group name="concept-labels-layer">
      {nodes.map((node) => {
        const isSelected = node.concept.id === selectedConceptId;
        const isHovered = node.concept.id === hoveredConceptId;
        const isBottleneck = node.role === 'bottleneck';

        return (
          <Html
            key={node.concept.id}
            position={[
              node.position.x,
              node.position.y + node.radius + 0.42,
              node.position.z,
            ]}
            center
            zIndexRange={[10, 0]}
          >
            <button
              ref={(el) => {
                labelButtonRefs.current[node.concept.id] = el;
              }}
              type="button"
              data-testid={`concept-label-${node.concept.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectConcept(node.concept.id);
              }}
              aria-label={`Select concept ${node.concept.title}`}
              className={[
                'group flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium shadow-md backdrop-blur-sm transition-colors duration-150 select-none cursor-pointer',
                isSelected
                  ? 'border-sky-400 bg-slate-900/95 text-white ring-1 ring-sky-400/60'
                  : isBottleneck
                    ? 'border-rose-400/70 bg-slate-900/90 text-rose-100'
                    : isHovered
                      ? 'border-slate-300/70 bg-slate-900/90 text-white'
                      : 'border-slate-700/70 bg-slate-950/80 text-slate-200 hover:border-slate-500',
              ].join(' ')}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: node.color }}
                aria-hidden="true"
              />
              <span>{node.concept.title}</span>
              {showMasteryModeBadge && (
                <span
                  ref={(el) => {
                    badgeSpanRefs.current[node.concept.id] = el;
                  }}
                  className={[
                    'inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] font-semibold tabular-nums',
                    getMasteryBadgeClasses(node.masteryStatus),
                  ].join(' ')}
                >
                  {formatMasteryBadge(node)}
                </span>
              )}
            </button>
          </Html>
        );
      })}
    </group>
  );
}
