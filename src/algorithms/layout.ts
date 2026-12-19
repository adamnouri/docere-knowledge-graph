import type { ConceptEdge, ConceptNode, CurriculumDomain } from '../types/graph';
import type { Vec3 } from '../types/viewmodel';

const X_LAYER_SPACING = 3.2;
const Y_DOMAIN_SPACING = 2.1;
const Z_STEP_SPACING = 2.6;
const MIN_NODE_SEPARATION = 2.2;

function computeTopologicalLayers(
  concepts: ConceptNode[],
  edges: ConceptEdge[],
): Map<string, number> {
  const conceptIds = new Set(concepts.map((c) => c.id));
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const layers = new Map<string, number>();

  for (const concept of concepts) {
    adjacency.set(concept.id, []);
    inDegree.set(concept.id, 0);
    layers.set(concept.id, 0);
  }

  for (const edge of edges) {
    if (edge.relationshipType !== 'prerequisite') continue;
    if (edge.sourceId === edge.targetId) continue;
    if (!conceptIds.has(edge.sourceId) || !conceptIds.has(edge.targetId)) continue;

    const neighbors = adjacency.get(edge.sourceId);
    if (neighbors !== undefined && !neighbors.includes(edge.targetId)) {
      neighbors.push(edge.targetId);
      inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  const sortedConceptIds = concepts
    .map((c) => c.id)
    .sort((a, b) => a.localeCompare(b));

  for (const id of sortedConceptIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
    }
  }

  let head = 0;
  let maxLayer = 0;
  const visited = new Set<string>();

  while (head < queue.length) {
    const current = queue[head++];
    if (current === undefined) continue;
    visited.add(current);

    const currentLayer = layers.get(current) ?? 0;
    if (currentLayer > maxLayer) {
      maxLayer = currentLayer;
    }

    const neighbors = (adjacency.get(current) ?? []).slice().sort((a, b) =>
      a.localeCompare(b),
    );
    for (const neighbor of neighbors) {
      const candidateLayer = currentLayer + 1;
      if (candidateLayer > (layers.get(neighbor) ?? 0)) {
        layers.set(neighbor, candidateLayer);
      }
      const nextDegree = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, nextDegree);
      if (nextDegree === 0) {
        queue.push(neighbor);
      }
    }
  }

  // Fallback for any nodes in malformed cyclic input so layout always terminates cleanly.
  if (visited.size < concepts.length) {
    let fallbackLayer = maxLayer + 1;
    for (const id of sortedConceptIds) {
      if (!visited.has(id)) {
        layers.set(id, fallbackLayer);
        fallbackLayer++;
      }
    }
  }

  return layers;
}

/**
 * Computes a deterministic 3D layered spatial layout:
 * - X encodes topological prerequisite depth (left-to-right).
 * - Y and Z cluster concepts by curriculum domain while spreading siblings cleanly.
 */
export function computeLayoutPositions(
  concepts: ConceptNode[],
  edges: ConceptEdge[],
  domains: CurriculumDomain[],
): Record<string, Vec3> {
  if (concepts.length === 0) {
    return {};
  }

  const sortedDomains = domains
    .slice()
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const domainIndexById = new Map<string, number>();
  sortedDomains.forEach((domain, index) => {
    domainIndexById.set(domain.id, index);
  });

  const domainCount = Math.max(1, sortedDomains.length);
  const layers = computeTopologicalLayers(concepts, edges);

  let maxLayer = 0;
  for (const layer of layers.values()) {
    if (layer > maxLayer) {
      maxLayer = layer;
    }
  }

  // Group concepts by (layer, domainIdx) so intra-layer siblings stay cleanly separated.
  const buckets = new Map<string, ConceptNode[]>();
  const sortedConcepts = concepts.slice().sort((a, b) => {
    const tierDiff = (a.difficultyTier ?? 0) - (b.difficultyTier ?? 0);
    return tierDiff !== 0 ? tierDiff : a.id.localeCompare(b.id);
  });

  for (const concept of sortedConcepts) {
    const layer = layers.get(concept.id) ?? 0;
    const domainIdx = domainIndexById.get(concept.domainId) ?? domainCount;
    const bucketKey = `${layer}::${domainIdx}`;
    let bucket = buckets.get(bucketKey);
    if (bucket === undefined) {
      bucket = [];
      buckets.set(bucketKey, bucket);
    }
    bucket.push(concept);
  }

  const positions: Record<string, Vec3> = {};
  const yDomainSpacing =
    domainCount > 6 ? Math.max(1.3, 12 / domainCount) : Y_DOMAIN_SPACING;

  for (const concept of sortedConcepts) {
    const layer = layers.get(concept.id) ?? 0;
    const domainIdx = domainIndexById.get(concept.domainId) ?? domainCount;
    const bucketKey = `${layer}::${domainIdx}`;
    const bucket = buckets.get(bucketKey) ?? [concept];
    const siblingIdx = bucket.findIndex((item) => item.id === concept.id);
    const siblingOffset = siblingIdx - (bucket.length - 1) / 2;

    const baseX = (layer - maxLayer / 2) * X_LAYER_SPACING;
    const baseY = ((domainCount - 1) / 2 - domainIdx) * yDomainSpacing;
    const baseZ = ((domainIdx % 3) - 1) * Z_STEP_SPACING;
    const topologicalInclineY = (layer - maxLayer / 2) * 0.22;

    positions[concept.id] = {
      x: Math.round((baseX + siblingOffset * 0.35) * 1000) / 1000,
      y:
        Math.round(
          (baseY + topologicalInclineY + siblingOffset * 1.1) * 1000,
        ) / 1000,
      z: Math.round((baseZ + siblingOffset * 1.35) * 1000) / 1000,
    };
  }

  // Deterministic pairwise YZ separation pass to guarantee zero overlapping spheres.
  const orderedIds = sortedConcepts.map((c) => c.id);
  for (let pass = 0; pass < 8; pass++) {
    let adjusted = false;
    for (let i = 0; i < orderedIds.length; i++) {
      const idA = orderedIds[i];
      if (idA === undefined) continue;
      const posA = positions[idA];
      if (posA === undefined) continue;

      for (let j = i + 1; j < orderedIds.length; j++) {
        const idB = orderedIds[j];
        if (idB === undefined) continue;
        const posB = positions[idB];
        if (posB === undefined) continue;

        const dx = posB.x - posA.x;
        const dy = posB.y - posA.y;
        const dz = posB.z - posA.z;
        const dist = Math.hypot(dx, dy, dz);

        if (dist < MIN_NODE_SEPARATION) {
          adjusted = true;
          const push = (MIN_NODE_SEPARATION - dist) * 0.5 + 0.05;
          const yzNorm = Math.hypot(dy, dz);
          const dirY = yzNorm > 1e-4 ? dy / yzNorm : 0.707;
          const dirZ = yzNorm > 1e-4 ? dz / yzNorm : 0.707;

          posA.y = Math.round((posA.y - dirY * push) * 1000) / 1000;
          posA.z = Math.round((posA.z - dirZ * push) * 1000) / 1000;
          posB.y = Math.round((posB.y + dirY * push) * 1000) / 1000;
          posB.z = Math.round((posB.z + dirZ * push) * 1000) / 1000;
        }
      }
    }
    if (!adjusted) break;
  }

  return positions;
}
