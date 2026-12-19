import { DEFAULT_MASTERY_THRESHOLDS } from '../types';
import type {
  CameraProjectionMode,
  GraphDataset,
  MasteryThresholdConfig,
  VisualizationMode,
} from '../types';

export interface KnowledgeGraphState {
  mode: VisualizationMode;
  classroomId: string;
  studentId: string | null;
  selectedConceptId: string | null;
  thresholds: MasteryThresholdConfig;
  focusOnly: boolean;
  projectionMode: CameraProjectionMode;
  resetNonce: number;
}

export type KnowledgeGraphAction =
  | { type: 'SET_MODE'; mode: VisualizationMode }
  | { type: 'SET_CLASSROOM'; classroomId: string; validStudentIds?: string[] }
  | { type: 'SET_STUDENT'; studentId: string | null }
  | { type: 'SELECT_CONCEPT'; conceptId: string | null }
  | { type: 'SET_THRESHOLDS'; thresholds: MasteryThresholdConfig }
  | { type: 'SET_FOCUS_ONLY'; focusOnly: boolean }
  | { type: 'TOGGLE_FOCUS_ONLY' }
  | { type: 'SET_PROJECTION_MODE'; projectionMode: CameraProjectionMode }
  | { type: 'TRIGGER_CAMERA_RESET' }
  | { type: 'RESET_STATE'; initialState?: Partial<KnowledgeGraphState> };

export const initialKnowledgeGraphState: KnowledgeGraphState = {
  mode: 'curriculum',
  classroomId: '',
  studentId: null,
  selectedConceptId: null,
  thresholds: { ...DEFAULT_MASTERY_THRESHOLDS },
  focusOnly: false,
  projectionMode: 'perspective',
  resetNonce: 0,
};

export function createInitialKnowledgeGraphState(
  dataset?: GraphDataset,
): KnowledgeGraphState {
  return {
    ...initialKnowledgeGraphState,
    classroomId: dataset?.classrooms[0]?.id ?? '',
    thresholds: { ...DEFAULT_MASTERY_THRESHOLDS },
  };
}

function clampPercentage(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function normalizeThresholds(
  thresholds: MasteryThresholdConfig,
): MasteryThresholdConfig {
  const greenMin = clampPercentage(thresholds.greenMin);
  const amberMin = Math.min(greenMin, clampPercentage(thresholds.amberMin));
  return { greenMin, amberMin };
}

export function knowledgeGraphReducer(
  state: KnowledgeGraphState,
  action: KnowledgeGraphAction,
): KnowledgeGraphState {
  switch (action.type) {
    case 'SET_MODE':
      return {
        ...state,
        mode: action.mode,
      };
    case 'SET_CLASSROOM': {
      const studentStillValid =
        state.studentId !== null &&
        (action.validStudentIds !== undefined
          ? action.validStudentIds.includes(state.studentId)
          : action.classroomId === state.classroomId);
      return {
        ...state,
        classroomId: action.classroomId,
        studentId: studentStillValid ? state.studentId : null,
      };
    }
    case 'SET_STUDENT':
      return {
        ...state,
        studentId: action.studentId,
      };
    case 'SELECT_CONCEPT':
      return {
        ...state,
        selectedConceptId: action.conceptId,
      };
    case 'SET_THRESHOLDS':
      return {
        ...state,
        thresholds: normalizeThresholds(action.thresholds),
      };
    case 'SET_FOCUS_ONLY':
      return {
        ...state,
        focusOnly: action.focusOnly,
      };
    case 'TOGGLE_FOCUS_ONLY':
      return {
        ...state,
        focusOnly: !state.focusOnly,
      };
    case 'SET_PROJECTION_MODE':
      return {
        ...state,
        projectionMode: action.projectionMode,
      };
    case 'TRIGGER_CAMERA_RESET':
      return {
        ...state,
        resetNonce: state.resetNonce + 1,
      };
    case 'RESET_STATE':
      return {
        ...initialKnowledgeGraphState,
        thresholds: { ...DEFAULT_MASTERY_THRESHOLDS },
        ...action.initialState,
      };
  }
}
