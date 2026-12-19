export type RelationshipType = 'prerequisite' | 'reinforces';

export type MemoryType = 'question' | 'misconception' | 'assessment' | 'observation';

export interface CurriculumDomain {
  id: string;
  name: string;
  description: string;
  color: string;
  order: number;
}

export interface Classroom {
  id: string;
  name: string;
  courseCode: string;
  term: string;
  description: string;
}

export interface ConceptNode {
  id: string;
  title: string;
  description: string;
  domainId: string;
  difficultyTier?: number;
}

export interface ConceptEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relationshipType: RelationshipType;
}

export interface Student {
  id: string;
  displayName: string;
  classroomId: string;
  cohortLabel?: string;
}

export interface MasteryRecord {
  studentId: string;
  conceptId: string;
  /** Percentage 0-100, or null when assessment evidence is insufficient. */
  masteryScore: number | null;
  evidenceCount: number;
  lastUpdated: string;
}

export interface LearningMemory {
  id: string;
  studentId: string;
  conceptId: string;
  content: string;
  memoryType: MemoryType;
  createdAt: string;
}

export interface RankedBottleneck {
  conceptId: string;
  conceptTitle: string;
  masteryScore: number | null;
  depthFromTarget: number;
  affectedDownstreamCount: number;
  priorityScore: number;
  rationale: string;
}

export interface Intervention {
  conceptId: string;
  affectedStudentIds: string[];
  prerequisiteIds: string[];
  supportingEvidenceIds: string[];
  suggestedAction: string;
  hypothesisNote: string;
  rankedPrerequisites: RankedBottleneck[];
}

export interface GraphDataset {
  classrooms: Classroom[];
  domains: CurriculumDomain[];
  concepts: ConceptNode[];
  edges: ConceptEdge[];
  students: Student[];
  masteryRecords: MasteryRecord[];
  learningMemories: LearningMemory[];
}

export interface GraphValidationIssue {
  code:
    | 'MISSING_CONCEPT_DOMAIN'
    | 'MISSING_EDGE_SOURCE'
    | 'MISSING_EDGE_TARGET'
    | 'SELF_LOOP_EDGE'
    | 'DUPLICATE_EDGE'
    | 'PREREQUISITE_CYCLE'
    | 'INVALID_MASTERY_SCORE'
    | 'MISSING_STUDENT_REF'
    | 'MISSING_CONCEPT_REF'
    | 'MISSING_CLASSROOM_REF'
    | 'DUPLICATE_ID';
  severity: 'error' | 'warning';
  message: string;
  entityIds: string[];
}

export interface GraphValidationResult {
  valid: boolean;
  issues: GraphValidationIssue[];
}

export interface GraphDataProvider {
  readonly sourceLabel: string;
  readonly isSynthetic: boolean;
  getDataset(): Promise<GraphDataset>;
  getDatasetSync(): GraphDataset;
}
