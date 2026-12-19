import type {
  Classroom,
  ConceptEdge,
  ConceptNode,
  CurriculumDomain,
  Intervention,
  LearningMemory,
  Student,
} from './graph';

export type VisualizationMode = 'curriculum' | 'mastery' | 'intervention';

export type CameraProjectionMode = 'perspective' | 'orthographic' | 'accessible2d';

export type MasteryStatus = 'mastered' | 'developing' | 'needs-attention' | 'unknown';

export interface MasteryThresholdConfig {
  /** Minimum score (inclusive) for green / mastered. Default: 80. */
  greenMin: number;
  /** Minimum score (inclusive) for amber / developing. Default: 60. */
  amberMin: number;
}

export const DEFAULT_MASTERY_THRESHOLDS: MasteryThresholdConfig = {
  greenMin: 80,
  amberMin: 60,
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type NodeRelationRole =
  | 'selected'
  | 'direct-prerequisite'
  | 'indirect-prerequisite'
  | 'direct-dependent'
  | 'indirect-dependent'
  | 'bottleneck'
  | 'neutral'
  | 'deemphasized';

export interface NodeVisualState {
  concept: ConceptNode;
  domain: CurriculumDomain;
  position: Vec3;
  radius: number;
  color: string;
  emissiveColor: string;
  opacity: number;
  highlighted: boolean;
  dimmed: boolean;
  role: NodeRelationRole;
  masteryScore: number | null;
  masteryStatus: MasteryStatus;
  evidenceCount: number;
  hasMissingData: boolean;
}

export type EdgeHighlightKind =
  | 'direct-prerequisite'
  | 'indirect-prerequisite'
  | 'direct-dependent'
  | 'indirect-dependent'
  | 'intervention-path'
  | 'default'
  | 'dimmed';

export interface EdgeVisualState {
  edge: ConceptEdge;
  sourcePos: Vec3;
  targetPos: Vec3;
  color: string;
  opacity: number;
  thickness: number;
  highlightKind: EdgeHighlightKind;
  animated: boolean;
}

export interface GraphSummaryMetrics {
  overallMastery: number | null;
  assessedConceptCount: number;
  totalConceptCount: number;
  conceptsRequiringAttention: number;
  unknownDataCount: number;
  scopeLabel: string;
}

export interface LegendItem {
  label: string;
  color: string;
  description?: string;
}

export interface ConceptInspectionDetail {
  concept: ConceptNode;
  domain: CurriculumDomain;
  masteryScore: number | null;
  masteryStatus: MasteryStatus;
  evidenceCount: number;
  directPrerequisites: ConceptNode[];
  indirectPrerequisites: ConceptNode[];
  directDependents: ConceptNode[];
  indirectDependents: ConceptNode[];
  supportingMemories: Array<{
    memory: LearningMemory;
    studentName: string;
  }>;
  intervention: Intervention | null;
}

export interface SceneGraphViewModel {
  mode: VisualizationMode;
  classroom: Classroom;
  selectedStudent: Student | null;
  selectedConceptId: string | null;
  nodes: NodeVisualState[];
  edges: EdgeVisualState[];
  summary: GraphSummaryMetrics;
  legend: LegendItem[];
  inspection: ConceptInspectionDetail | null;
  interventions: Intervention[];
  focusNodeIds: string[];
}
