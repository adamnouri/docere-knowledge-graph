import { type KeyboardEvent, useMemo } from 'react';
import { projectNodesTo2DBounds } from '../graphics/projectionUtils';
import type {
  EdgeHighlightKind,
  NodeVisualState,
  SceneGraphViewModel,
} from '../types/viewmodel';

export interface AccessibleGraphFallbackProps {
  viewModel: SceneGraphViewModel;
  onSelectConcept: (conceptId: string | null) => void;
  fallbackReason?: 'user-selected' | 'webgl-unavailable';
}

const VIEWBOX_WIDTH = 1000;
const VIEWBOX_HEIGHT = 620;
const DIAGRAM_PADDING = 76;

function sanitizeMarkerId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function isIndirectKind(kind: EdgeHighlightKind): boolean {
  return kind === 'indirect-prerequisite' || kind === 'indirect-dependent';
}

function formatNodeAriaLabel(node: NodeVisualState): string {
  const masteryText =
    node.hasMissingData || node.masteryScore === null
      ? 'mastery unknown'
      : `mastery ${Math.round(node.masteryScore)}% (${node.masteryStatus})`;
  const roleText =
    node.role === 'neutral' ? '' : `, role ${node.role.replace('-', ' ')}`;
  return `${node.concept.title}, domain ${node.domain.name}, ${masteryText}${roleText}`;
}

/**
 * Keyboard-accessible 2D interactive SVG knowledge graph rendered when
 * projectionMode === 'accessible2d' or when WebGL is unavailable.
 * Preserves node selection, directional prerequisite -> dependent edges,
 * semantic colors, and inspector synchronization.
 */
export function AccessibleGraphFallback({
  viewModel,
  onSelectConcept,
  fallbackReason = 'user-selected',
}: AccessibleGraphFallbackProps) {
  const positions2D = useMemo(
    () =>
      projectNodesTo2DBounds(
        viewModel.nodes,
        VIEWBOX_WIDTH,
        VIEWBOX_HEIGHT,
        DIAGRAM_PADDING,
      ),
    [viewModel.nodes],
  );

  const nodeById = useMemo(() => {
    const map = new Map<string, NodeVisualState>();
    for (const node of viewModel.nodes) {
      map.set(node.concept.id, node);
    }
    return map;
  }, [viewModel.nodes]);

  const uniqueEdgeColors = useMemo(() => {
    const set = new Set<string>();
    for (const edge of viewModel.edges) {
      set.add(edge.color);
    }
    return Array.from(set);
  }, [viewModel.edges]);

  const handleNodeKeyDown = (
    event: KeyboardEvent<SVGGElement>,
    conceptId: string,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      onSelectConcept(conceptId);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onSelectConcept(null);
    }
  };

  const showMasteryBadge =
    viewModel.mode === 'mastery' || viewModel.mode === 'intervention';

  return (
    <div
      data-testid="accessible-graph-fallback"
      role="region"
      aria-label="Accessible 2D Knowledge Graph Diagram"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          onSelectConcept(null);
        }
      }}
      className="relative flex h-full w-full min-h-[360px] flex-col overflow-hidden bg-[#0b1020] text-slate-100"
    >
      {/* Subtle mode/accessibility status pill */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2">
        <span className="rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-200 shadow">
          {fallbackReason === 'webgl-unavailable'
            ? '2D Accessible Mode (WebGL unavailable)'
            : '2D Accessible Diagram'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full flex-1 select-none"
        onClick={() => onSelectConcept(null)}
      >
        <defs>
          <pattern
            id="accessible-grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#1e293b"
              strokeWidth="0.6"
              strokeOpacity="0.45"
            />
          </pattern>

          {uniqueEdgeColors.map((color) => {
            const markerId = `arrow-${sanitizeMarkerId(color)}`;
            return (
              <marker
                key={markerId}
                id={markerId}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={color} />
              </marker>
            );
          })}
        </defs>

        <rect
          x={0}
          y={0}
          width={VIEWBOX_WIDTH}
          height={VIEWBOX_HEIGHT}
          fill="#0b1020"
        />
        <rect
          x={0}
          y={0}
          width={VIEWBOX_WIDTH}
          height={VIEWBOX_HEIGHT}
          fill="url(#accessible-grid)"
        />

        {/* Directional edges from prerequisite (source) -> dependent (target) */}
        <g aria-hidden="true">
          {viewModel.edges.map((edgeState) => {
            const srcPos = positions2D[edgeState.edge.sourceId];
            const tgtPos = positions2D[edgeState.edge.targetId];
            if (!srcPos || !tgtPos) {
              return null;
            }

            const dx = tgtPos.x - srcPos.x;
            const dy = tgtPos.y - srcPos.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 1) {
              return null;
            }

            const srcNode = nodeById.get(edgeState.edge.sourceId);
            const tgtNode = nodeById.get(edgeState.edge.targetId);
            const srcRadius = srcNode ? 16 + srcNode.radius * 7 : 20;
            const tgtRadius = tgtNode ? 16 + tgtNode.radius * 7 : 20;

            const ux = dx / dist;
            const uy = dy / dist;
            const x1 = srcPos.x + ux * (srcRadius + 3);
            const y1 = srcPos.y + uy * (srcRadius + 3);
            const x2 = tgtPos.x - ux * (tgtRadius + 5);
            const y2 = tgtPos.y - uy * (tgtRadius + 5);

            const isDashed =
              isIndirectKind(edgeState.highlightKind) ||
              edgeState.edge.relationshipType === 'reinforces';
            const strokeWidth = Math.max(
              1.2,
              Math.min(4.2, edgeState.thickness * 1.3),
            );
            const markerId = `arrow-${sanitizeMarkerId(edgeState.color)}`;

            return (
              <line
                key={edgeState.edge.id}
                data-testid={`accessible-edge-${edgeState.edge.id}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={edgeState.color}
                strokeWidth={strokeWidth}
                strokeOpacity={edgeState.opacity}
                strokeDasharray={isDashed ? '6 4' : undefined}
                markerEnd={`url(#${markerId})`}
              />
            );
          })}
        </g>

        {/* Interactive concept nodes */}
        <g>
          {viewModel.nodes.map((node) => {
            const pos = positions2D[node.concept.id];
            if (!pos) {
              return null;
            }

            const isSelected = node.concept.id === viewModel.selectedConceptId;
            const isBottleneck = node.role === 'bottleneck';
            const circleRadius = 15 + node.radius * 7;

            const masteryBadge =
              node.hasMissingData || node.masteryScore === null
                ? 'Unknown'
                : `${Math.round(node.masteryScore)}%`;

            return (
              <g
                key={node.concept.id}
                data-testid={`accessible-node-${node.concept.id}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={formatNodeAriaLabel(node)}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectConcept(node.concept.id);
                }}
                onKeyDown={(e) => handleNodeKeyDown(e, node.concept.id)}
                className="cursor-pointer outline-none focus-visible:outline-none"
                style={{ opacity: node.opacity }}
              >
                {/* Selection / bottleneck focus ring */}
                {(isSelected || isBottleneck) && (
                  <circle
                    r={circleRadius + 6}
                    fill="none"
                    stroke={isSelected ? '#38bdf8' : '#fb7185'}
                    strokeWidth={isSelected ? 2.8 : 2}
                    strokeDasharray={isSelected ? undefined : '4 3'}
                    strokeOpacity={0.95}
                  />
                )}

                {/* Main node disc */}
                <circle
                  r={circleRadius}
                  fill={node.color}
                  stroke={isSelected ? '#f8fafc' : '#0f172a'}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />

                {/* Concept title pill */}
                <text
                  y={circleRadius + 16}
                  textAnchor="middle"
                  fill={isSelected ? '#ffffff' : '#e2e8f0'}
                  fontSize="11.5"
                  fontWeight={isSelected ? '700' : '500'}
                  className="pointer-events-none"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#0b1020',
                    strokeWidth: 4,
                    strokeLinejoin: 'round',
                  }}
                >
                  {node.concept.title}
                </text>

                {showMasteryBadge && (
                  <text
                    y={circleRadius + 30}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontWeight="600"
                    className="pointer-events-none"
                  >
                    {masteryBadge}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Keyboard instructions bar */}
      <div className="flex items-center justify-between border-t border-slate-800/80 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-400">
        <span>
          Tab to navigate concepts · Enter or Space to inspect · Escape to clear
        </span>
        <span className="tabular-nums">
          {viewModel.nodes.length} concepts · {viewModel.edges.length} edges
        </span>
      </div>
    </div>
  );
}
