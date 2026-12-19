import {
  classifyMasteryStatus,
  computeConceptMastery,
  computeInterventions,
  computeLayoutPositions,
  computeSummaryMetrics,
  getDependentTraversal,
  getPrerequisiteTraversal,
} from '../algorithms';
import type {
  Classroom,
  ConceptEdge,
  ConceptInspectionDetail,
  ConceptNode,
  CurriculumDomain,
  EdgeHighlightKind,
  EdgeVisualState,
  GraphDataset,
  Intervention,
  MasteryStatus,
  MasteryThresholdConfig,
  NodeRelationRole,
  NodeVisualState,
  SceneGraphViewModel,
  Student,
  Vec3,
  VisualizationMode,
} from '../types';
import {
  MASTERY_COLORS,
  RELATION_HIGHLIGHT_COLORS,
  buildLegendItems,
  getDomainColor,
  getMasteryStatusColor,
} from './colorMapping';

export interface BuildSceneGraphViewModelParams {
  dataset: GraphDataset;
  classroomId: string;
  studentId: string | null;
  mode: VisualizationMode;
  selectedConceptId: string | null;
  thresholds: MasteryThresholdConfig;
  focusOnly?: boolean;
}

interface ComputedMastery {
  score: number | null;
  status: MasteryStatus;
  evidenceCount: number;
}

const ZERO_VEC3: Vec3 = { x: 0, y: 0, z: 0 };

function resolveClassroom(dataset: GraphDataset, classroomId: string): Classroom {
  const matched = dataset.classrooms.find((c) => c.id === classroomId);
  if (matched) {
    return matched;
  }
  const first = dataset.classrooms[0];
  if (first) {
    return first;
  }
  return {
    id: classroomId,
    name: 'Classroom',
    courseCode: '',
    term: '',
    description: '',
  };
}

function createFallbackDomain(domainId: string): CurriculumDomain {
  return {
    id: domainId,
    name: 'Unassigned Domain',
    description: 'Concepts without a matching domain record',
    color: '#64748b',
    order: Number.MAX_SAFE_INTEGER,
  };
}

function getBaseRadius(concept: ConceptNode): number {
  const tier = concept.difficultyTier ?? 1;
  return 0.55 + Math.max(0, tier - 1) * 0.06;
}

function collectInterventionPathEdges(
  targetConceptIds: Set<string>,
  activeInterventionNodes: Set<string>,
  edges: ConceptEdge[],
): Set<string> {
  const incomingByTarget = new Map<string, ConceptEdge[]>();
  for (const edge of edges) {
    const list = incomingByTarget.get(edge.targetId);
    if (list) {
      list.push(edge);
    } else {
      incomingByTarget.set(edge.targetId, [edge]);
    }
  }

  const pathEdgeIds = new Set<string>();
  const visited = new Set<string>();
  const queue: string[] = [...targetConceptIds];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (!currentId || visited.has(currentId)) {
      continue;
    }
    visited.add(currentId);

    const incoming = incomingByTarget.get(currentId) ?? [];
    for (const edge of incoming) {
      if (activeInterventionNodes.has(edge.sourceId)) {
        pathEdgeIds.add(edge.id);
        if (!visited.has(edge.sourceId)) {
          queue.push(edge.sourceId);
        }
      }
    }
  }

  return pathEdgeIds;
}

function resolveRelationRole(
  conceptId: string,
  selectedConceptId: string,
  directPrereqSet: Set<string>,
  indirectPrereqSet: Set<string>,
  directDepSet: Set<string>,
  indirectDepSet: Set<string>,
): NodeRelationRole {
  if (conceptId === selectedConceptId) {
    return 'selected';
  }
  if (directPrereqSet.has(conceptId)) {
    return 'direct-prerequisite';
  }
  if (directDepSet.has(conceptId)) {
    return 'direct-dependent';
  }
  if (indirectPrereqSet.has(conceptId)) {
    return 'indirect-prerequisite';
  }
  if (indirectDepSet.has(conceptId)) {
    return 'indirect-dependent';
  }
  return 'deemphasized';
}

function getEmissiveForRelationRole(role: NodeRelationRole, fallbackColor: string): string {
  switch (role) {
    case 'selected':
      return fallbackColor;
    case 'direct-prerequisite':
      return RELATION_HIGHLIGHT_COLORS.directPrerequisite;
    case 'indirect-prerequisite':
      return RELATION_HIGHLIGHT_COLORS.indirectPrerequisite;
    case 'direct-dependent':
      return RELATION_HIGHLIGHT_COLORS.directDependent;
    case 'indirect-dependent':
      return RELATION_HIGHLIGHT_COLORS.indirectDependent;
    case 'bottleneck':
      return RELATION_HIGHLIGHT_COLORS.bottleneck;
    case 'neutral':
    case 'deemphasized':
      return '#000000';
  }
}

function buildSelectionEdgeVisual(
  edge: ConceptEdge,
  sourcePos: Vec3,
  targetPos: Vec3,
  selectedConceptId: string,
  directPrereqSet: Set<string>,
  prereqChainSet: Set<string>,
  directDepSet: Set<string>,
  depChainSet: Set<string>,
  focusOnly: boolean,
): EdgeVisualState {
  let highlightKind: EdgeHighlightKind = 'dimmed';
  let color: string = RELATION_HIGHLIGHT_COLORS.dimmed;
  let opacity = focusOnly ? 0.05 : 0.14;
  let thickness = 0.75;
  let animated = false;

  if (edge.targetId === selectedConceptId && directPrereqSet.has(edge.sourceId)) {
    highlightKind = 'direct-prerequisite';
    color = RELATION_HIGHLIGHT_COLORS.directPrerequisite;
    opacity = 1;
    thickness = 2.4;
    animated = true;
  } else if (
    edge.sourceId !== selectedConceptId &&
    prereqChainSet.has(edge.sourceId) &&
    prereqChainSet.has(edge.targetId)
  ) {
    highlightKind = 'indirect-prerequisite';
    color = RELATION_HIGHLIGHT_COLORS.indirectPrerequisite;
    opacity = 0.85;
    thickness = 1.75;
    animated = true;
  } else if (edge.sourceId === selectedConceptId && directDepSet.has(edge.targetId)) {
    highlightKind = 'direct-dependent';
    color = RELATION_HIGHLIGHT_COLORS.directDependent;
    opacity = 1;
    thickness = 2.4;
    animated = true;
  } else if (
    edge.targetId !== selectedConceptId &&
    depChainSet.has(edge.sourceId) &&
    depChainSet.has(edge.targetId)
  ) {
    highlightKind = 'indirect-dependent';
    color = RELATION_HIGHLIGHT_COLORS.indirectDependent;
    opacity = 0.85;
    thickness = 1.75;
    animated = true;
  }

  return {
    edge,
    sourcePos,
    targetPos,
    color,
    opacity,
    thickness,
    highlightKind,
    animated,
  };
}

function buildInspectionDetail(
  selectedConcept: ConceptNode,
  domain: CurriculumDomain,
  mastery: ComputedMastery,
  directPrereqIds: string[],
  indirectPrereqIds: string[],
  directDepIds: string[],
  indirectDepIds: string[],
  conceptById: Map<string, ConceptNode>,
  dataset: GraphDataset,
  studentById: Map<string, Student>,
  selectedStudent: Student | null,
  studentIdsInClassroomSet: Set<string>,
  interventions: Intervention[],
): ConceptInspectionDetail {
  const mapConcepts = (ids: string[]): ConceptNode[] =>
    ids
      .map((id) => conceptById.get(id))
      .filter((concept): concept is ConceptNode => concept !== undefined);

  const supportingMemories = dataset.learningMemories
    .filter((memory) => {
      if (memory.conceptId !== selectedConcept.id) {
        return false;
      }
      if (selectedStudent) {
        return memory.studentId === selectedStudent.id;
      }
      return studentIdsInClassroomSet.has(memory.studentId);
    })
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((memory) => ({
      memory,
      studentName: studentById.get(memory.studentId)?.displayName ?? 'Unknown Student',
    }));

  const intervention =
    interventions.find((item) => item.conceptId === selectedConcept.id) ?? null;

  return {
    concept: selectedConcept,
    domain,
    masteryScore: mastery.score,
    masteryStatus: mastery.status,
    evidenceCount: mastery.evidenceCount,
    directPrerequisites: mapConcepts(directPrereqIds),
    indirectPrerequisites: mapConcepts(indirectPrereqIds),
    directDependents: mapConcepts(directDepIds),
    indirectDependents: mapConcepts(indirectDepIds),
    supportingMemories,
    intervention,
  };
}

export function buildSceneGraphViewModel(
  params: BuildSceneGraphViewModelParams,
): SceneGraphViewModel {
  const {
    dataset,
    classroomId,
    studentId,
    mode,
    selectedConceptId,
    thresholds,
    focusOnly = false,
  } = params;

  const classroom = resolveClassroom(dataset, classroomId);
  const studentsInClassroom = dataset.students.filter(
    (student) => student.classroomId === classroom.id,
  );
  const studentIdsInClassroom = studentsInClassroom.map((student) => student.id);
  const studentIdsInClassroomSet = new Set(studentIdsInClassroom);

  const selectedStudent =
    studentId !== null
      ? (studentsInClassroom.find((student) => student.id === studentId) ?? null)
      : null;
  const effectiveStudentId = selectedStudent ? selectedStudent.id : null;

  const scopeLabel = selectedStudent
    ? `${selectedStudent.displayName} (${classroom.name})`
    : `${classroom.name} (Classroom)`;

  const positions = computeLayoutPositions(
    dataset.concepts,
    dataset.edges,
    dataset.domains,
  );

  const domainById = new Map<string, CurriculumDomain>();
  const domainIndexById = new Map<string, number>();
  dataset.domains.forEach((domain, index) => {
    domainById.set(domain.id, domain);
    domainIndexById.set(domain.id, index);
  });

  const conceptById = new Map<string, ConceptNode>();
  for (const concept of dataset.concepts) {
    conceptById.set(concept.id, concept);
  }

  const studentById = new Map<string, Student>();
  for (const student of dataset.students) {
    studentById.set(student.id, student);
  }

  const masteryByConceptId = new Map<string, ComputedMastery>();
  for (const concept of dataset.concepts) {
    const computed = computeConceptMastery(
      concept.id,
      dataset.masteryRecords,
      effectiveStudentId,
      studentIdsInClassroom,
    );
    const status: MasteryStatus =
      computed.score === null
        ? 'unknown'
        : classifyMasteryStatus(computed.score, thresholds);
    masteryByConceptId.set(concept.id, {
      score: computed.score,
      status,
      evidenceCount: computed.evidenceCount,
    });
  }

  const summary = computeSummaryMetrics(
    dataset.concepts,
    dataset.masteryRecords,
    effectiveStudentId,
    studentIdsInClassroom,
    scopeLabel,
    thresholds,
  );

  const interventions = computeInterventions(
    dataset,
    classroom.id,
    effectiveStudentId,
    thresholds,
  );

  const validSelectedConcept =
    selectedConceptId !== null ? (conceptById.get(selectedConceptId) ?? null) : null;
  const validSelectedConceptId = validSelectedConcept ? validSelectedConcept.id : null;

  const prereqs = validSelectedConceptId
    ? getPrerequisiteTraversal(validSelectedConceptId, dataset.edges)
    : { direct: [], indirect: [] };
  const dependents = validSelectedConceptId
    ? getDependentTraversal(validSelectedConceptId, dataset.edges)
    : { direct: [], indirect: [] };

  const directPrereqSet = new Set(prereqs.direct);
  const indirectPrereqSet = new Set(
    prereqs.indirect.filter((id) => !directPrereqSet.has(id) && id !== validSelectedConceptId),
  );
  const directDepSet = new Set(dependents.direct);
  const indirectDepSet = new Set(
    dependents.indirect.filter((id) => !directDepSet.has(id) && id !== validSelectedConceptId),
  );

  const prereqChainSet = new Set<string>(
    validSelectedConceptId
      ? [validSelectedConceptId, ...directPrereqSet, ...indirectPrereqSet]
      : [],
  );
  const depChainSet = new Set<string>(
    validSelectedConceptId
      ? [validSelectedConceptId, ...directDepSet, ...indirectDepSet]
      : [],
  );

  // Intervention mode active targets & bottleneck paths
  const interventionTargetIds = new Set<string>(
    interventions.map((item) => item.conceptId),
  );
  for (const concept of dataset.concepts) {
    const mastery = masteryByConceptId.get(concept.id);
    if (mastery && mastery.status === 'needs-attention') {
      interventionTargetIds.add(concept.id);
    }
  }

  const bottleneckNodeIds = new Set<string>();
  for (const intervention of interventions) {
    for (const prereqId of intervention.prerequisiteIds) {
      bottleneckNodeIds.add(prereqId);
    }
    for (const ranked of intervention.rankedPrerequisites) {
      bottleneckNodeIds.add(ranked.conceptId);
    }
  }
  for (const targetId of interventionTargetIds) {
    if (!interventions.some((item) => item.conceptId === targetId)) {
      const fallbackPrereqs = getPrerequisiteTraversal(targetId, dataset.edges);
      for (const prereqId of fallbackPrereqs.direct) {
        bottleneckNodeIds.add(prereqId);
      }
      for (const prereqId of fallbackPrereqs.indirect) {
        bottleneckNodeIds.add(prereqId);
      }
    }
  }

  const activeInterventionNodes = new Set<string>([
    ...interventionTargetIds,
    ...bottleneckNodeIds,
  ]);
  const interventionPathEdgeIds = collectInterventionPathEdges(
    interventionTargetIds,
    activeInterventionNodes,
    dataset.edges,
  );

  const nodes: NodeVisualState[] = dataset.concepts.map((concept) => {
    const domain = domainById.get(concept.domainId) ?? createFallbackDomain(concept.domainId);
    const domainIndex = domainIndexById.get(concept.domainId) ?? 0;
    const position = positions[concept.id] ?? ZERO_VEC3;
    const baseRadius = getBaseRadius(concept);
    const mastery = masteryByConceptId.get(concept.id) ?? {
      score: null,
      status: 'unknown' as MasteryStatus,
      evidenceCount: 0,
    };
    const hasMissingData = mastery.score === null;

    if (mode === 'curriculum') {
      const domainColor = getDomainColor(domain, domainIndex);

      if (!validSelectedConceptId) {
        return {
          concept,
          domain,
          position,
          radius: baseRadius,
          color: domainColor,
          emissiveColor: '#000000',
          opacity: 1,
          highlighted: false,
          dimmed: false,
          role: 'neutral',
          masteryScore: mastery.score,
          masteryStatus: mastery.status,
          evidenceCount: mastery.evidenceCount,
          hasMissingData,
        };
      }

      const role = resolveRelationRole(
        concept.id,
        validSelectedConceptId,
        directPrereqSet,
        indirectPrereqSet,
        directDepSet,
        indirectDepSet,
      );
      const isDimmed = role === 'deemphasized';
      const isIndirect =
        role === 'indirect-prerequisite' || role === 'indirect-dependent';
      const opacity = isDimmed ? (focusOnly ? 0.08 : 0.24) : isIndirect ? 0.92 : 1;
      const radiusMultiplier =
        role === 'selected' ? 1.28 : isDimmed ? 0.9 : 1.1;

      return {
        concept,
        domain,
        position,
        radius: baseRadius * radiusMultiplier,
        color: domainColor,
        emissiveColor: getEmissiveForRelationRole(role, domainColor),
        opacity,
        highlighted: !isDimmed,
        dimmed: isDimmed,
        role,
        masteryScore: mastery.score,
        masteryStatus: mastery.status,
        evidenceCount: mastery.evidenceCount,
        hasMissingData,
      };
    }

    if (mode === 'mastery') {
      const masteryColor = getMasteryStatusColor(mastery.status);

      if (!validSelectedConceptId) {
        return {
          concept,
          domain,
          position,
          radius: baseRadius,
          color: masteryColor,
          emissiveColor:
            mastery.status === 'needs-attention' ? masteryColor : '#000000',
          opacity: 1,
          highlighted: false,
          dimmed: false,
          role: 'neutral',
          masteryScore: mastery.score,
          masteryStatus: mastery.status,
          evidenceCount: mastery.evidenceCount,
          hasMissingData,
        };
      }

      const role = resolveRelationRole(
        concept.id,
        validSelectedConceptId,
        directPrereqSet,
        indirectPrereqSet,
        directDepSet,
        indirectDepSet,
      );
      const isDimmed = role === 'deemphasized';
      const opacity = isDimmed ? (focusOnly ? 0.08 : 0.28) : 1;
      const radiusMultiplier =
        role === 'selected' ? 1.28 : isDimmed ? 0.92 : 1.08;

      return {
        concept,
        domain,
        position,
        radius: baseRadius * radiusMultiplier,
        color: masteryColor,
        emissiveColor: isDimmed ? '#000000' : masteryColor,
        opacity,
        highlighted: !isDimmed,
        dimmed: isDimmed,
        role,
        masteryScore: mastery.score,
        masteryStatus: mastery.status,
        evidenceCount: mastery.evidenceCount,
        hasMissingData,
      };
    }

    // Mode C: 'intervention'
    const isTarget = interventionTargetIds.has(concept.id);
    const isBottleneck = bottleneckNodeIds.has(concept.id);
    const isSelected = concept.id === validSelectedConceptId;
    const isInSelectionNeighborhood =
      validSelectedConceptId !== null &&
      (isSelected ||
        directPrereqSet.has(concept.id) ||
        indirectPrereqSet.has(concept.id) ||
        directDepSet.has(concept.id) ||
        indirectDepSet.has(concept.id));

    const isFocusedInIntervention =
      focusOnly && validSelectedConceptId !== null
        ? isInSelectionNeighborhood && (isTarget || isBottleneck || isSelected)
        : isTarget || isBottleneck || isSelected;

    let role: NodeRelationRole;
    if (isSelected) {
      role = 'selected';
    } else if (isFocusedInIntervention && isBottleneck) {
      role = 'bottleneck';
    } else if (isFocusedInIntervention && isTarget) {
      role = 'neutral';
    } else {
      role = 'deemphasized';
    }

    const isDimmed = role === 'deemphasized';
    let color: string;
    if (isTarget) {
      color = MASTERY_COLORS['needs-attention'];
    } else if (isBottleneck) {
      color = RELATION_HIGHLIGHT_COLORS.bottleneck;
    } else if (mastery.status === 'unknown') {
      color = MASTERY_COLORS.unknown;
    } else if (isSelected) {
      color = getMasteryStatusColor(mastery.status);
    } else {
      color = RELATION_HIGHLIGHT_COLORS.dimmed;
    }

    const emissiveColor = isDimmed
      ? '#000000'
      : isTarget
        ? MASTERY_COLORS['needs-attention']
        : isBottleneck
          ? RELATION_HIGHLIGHT_COLORS.bottleneck
          : color;

    const opacity = isDimmed ? (focusOnly ? 0.08 : 0.22) : 1;
    const radiusMultiplier = isSelected
      ? 1.28
      : !isDimmed
        ? 1.14
        : 0.88;

    return {
      concept,
      domain,
      position,
      radius: baseRadius * radiusMultiplier,
      color,
      emissiveColor,
      opacity,
      highlighted: !isDimmed,
      dimmed: isDimmed,
      role,
      masteryScore: mastery.score,
      masteryStatus: mastery.status,
      evidenceCount: mastery.evidenceCount,
      hasMissingData,
    };
  });

  const edges: EdgeVisualState[] = dataset.edges.map((edge) => {
    const sourcePos = positions[edge.sourceId] ?? ZERO_VEC3;
    const targetPos = positions[edge.targetId] ?? ZERO_VEC3;

    if (mode === 'intervention') {
      const isInterventionEdge = interventionPathEdgeIds.has(edge.id);
      if (isInterventionEdge) {
        return {
          edge,
          sourcePos,
          targetPos,
          color: RELATION_HIGHLIGHT_COLORS.bottleneck,
          opacity: 0.95,
          thickness: 2.3,
          highlightKind: 'intervention-path',
          animated: true,
        };
      }
      return {
        edge,
        sourcePos,
        targetPos,
        color: RELATION_HIGHLIGHT_COLORS.dimmed,
        opacity: focusOnly ? 0.05 : 0.14,
        thickness: 0.75,
        highlightKind: 'dimmed',
        animated: false,
      };
    }

    if (validSelectedConceptId) {
      return buildSelectionEdgeVisual(
        edge,
        sourcePos,
        targetPos,
        validSelectedConceptId,
        directPrereqSet,
        prereqChainSet,
        directDepSet,
        depChainSet,
        focusOnly,
      );
    }

    return {
      edge,
      sourcePos,
      targetPos,
      color: RELATION_HIGHLIGHT_COLORS.defaultEdge,
      opacity: 0.55,
      thickness: 1,
      highlightKind: 'default',
      animated: false,
    };
  });

  let focusNodeIds: string[];
  if (mode === 'intervention') {
    const activeIds = new Set<string>(activeInterventionNodes);
    if (validSelectedConceptId) {
      activeIds.add(validSelectedConceptId);
    }
    focusNodeIds =
      activeIds.size > 0
        ? Array.from(activeIds)
        : dataset.concepts.map((concept) => concept.id);
  } else if (validSelectedConceptId) {
    focusNodeIds = Array.from(
      new Set([
        validSelectedConceptId,
        ...directPrereqSet,
        ...indirectPrereqSet,
        ...directDepSet,
        ...indirectDepSet,
      ]),
    );
  } else {
    focusNodeIds = dataset.concepts.map((concept) => concept.id);
  }

  const inspection = validSelectedConcept
    ? buildInspectionDetail(
        validSelectedConcept,
        domainById.get(validSelectedConcept.domainId) ??
          createFallbackDomain(validSelectedConcept.domainId),
        masteryByConceptId.get(validSelectedConcept.id) ?? {
          score: null,
          status: 'unknown',
          evidenceCount: 0,
        },
        Array.from(directPrereqSet),
        Array.from(indirectPrereqSet),
        Array.from(directDepSet),
        Array.from(indirectDepSet),
        conceptById,
        dataset,
        studentById,
        selectedStudent,
        studentIdsInClassroomSet,
        interventions,
      )
    : null;

  const legend = buildLegendItems(
    mode,
    dataset.domains,
    thresholds,
    validSelectedConceptId !== null,
  );

  return {
    mode,
    classroom,
    selectedStudent,
    selectedConceptId: validSelectedConceptId,
    nodes,
    edges,
    summary,
    legend,
    inspection,
    interventions,
    focusNodeIds,
  };
}
