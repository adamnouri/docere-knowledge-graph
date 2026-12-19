import type { ConceptEdge } from '../types/graph';

export interface ConceptTraversalResult {
  direct: string[];
  indirect: string[];
}

function traversePrerequisiteDirection(
  startId: string,
  edges: ConceptEdge[],
  direction: 'prerequisites' | 'dependents',
): { direct: string[]; indirect: string[]; depths: Map<string, number> } {
  const adjacency = new Map<string, string[]>();

  for (const edge of edges) {
    if (edge.relationshipType !== 'prerequisite') continue;
    if (edge.sourceId === edge.targetId) continue;

    const from = direction === 'prerequisites' ? edge.targetId : edge.sourceId;
    const to = direction === 'prerequisites' ? edge.sourceId : edge.targetId;

    let neighbors = adjacency.get(from);
    if (neighbors === undefined) {
      neighbors = [];
      adjacency.set(from, neighbors);
    }
    if (!neighbors.includes(to)) {
      neighbors.push(to);
    }
  }

  const direct: string[] = [];
  const indirect: string[] = [];
  const depths = new Map<string, number>();
  const visited = new Set<string>([startId]);
  const queue: Array<{ id: string; depth: number }> = [];

  for (const neighbor of adjacency.get(startId) ?? []) {
    if (visited.has(neighbor)) continue;
    visited.add(neighbor);
    depths.set(neighbor, 1);
    direct.push(neighbor);
    queue.push({ id: neighbor, depth: 1 });
  }

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current === undefined) continue;

    for (const neighbor of adjacency.get(current.id) ?? []) {
      if (visited.has(neighbor)) continue;
      const nextDepth = current.depth + 1;
      visited.add(neighbor);
      depths.set(neighbor, nextDepth);
      indirect.push(neighbor);
      queue.push({ id: neighbor, depth: nextDepth });
    }
  }

  return { direct, indirect, depths };
}

/**
 * Returns direct and transitive (indirect) prerequisite concept IDs for a concept.
 * Edge direction is sourceId (prerequisite) -> targetId (dependent).
 */
export function getPrerequisiteTraversal(
  conceptId: string,
  edges: ConceptEdge[],
): ConceptTraversalResult {
  const { direct, indirect } = traversePrerequisiteDirection(
    conceptId,
    edges,
    'prerequisites',
  );
  return { direct, indirect };
}

/**
 * Returns direct and transitive (indirect) dependent concept IDs for a concept.
 * Edge direction is sourceId (prerequisite) -> targetId (dependent).
 */
export function getDependentTraversal(
  conceptId: string,
  edges: ConceptEdge[],
): ConceptTraversalResult {
  const { direct, indirect } = traversePrerequisiteDirection(
    conceptId,
    edges,
    'dependents',
  );
  return { direct, indirect };
}

/**
 * Returns shortest prerequisite hop distance from `conceptId` to each reachable prerequisite.
 */
export function getPrerequisiteDepthMap(
  conceptId: string,
  edges: ConceptEdge[],
): Map<string, number> {
  return traversePrerequisiteDirection(conceptId, edges, 'prerequisites').depths;
}
