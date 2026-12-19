import type { ReactNode } from 'react';
import type {
  Classroom,
  GraphDataset,
  GraphValidationIssue,
  GraphValidationResult,
  Student,
} from './graph';
import type {
  CameraProjectionMode,
  MasteryThresholdConfig,
  SceneGraphViewModel,
  VisualizationMode,
} from './viewmodel';

export interface KnowledgeGraphCanvasProps {
  viewModel: SceneGraphViewModel;
  projectionMode: CameraProjectionMode;
  resetNonce: number;
  onSelectConcept: (conceptId: string | null) => void;
  onProjectionModeChange?: (mode: CameraProjectionMode) => void;
  onResetCamera?: () => void;
}

export interface TeacherDashboardProps {
  viewModel: SceneGraphViewModel;
  classrooms: Classroom[];
  students: Student[];
  mode: VisualizationMode;
  classroomId: string;
  studentId: string | null;
  thresholds: MasteryThresholdConfig;
  projectionMode: CameraProjectionMode;
  focusOnly: boolean;
  validationIssues: GraphValidationIssue[];
  onModeChange: (mode: VisualizationMode) => void;
  onClassroomChange: (classroomId: string) => void;
  onStudentChange: (studentId: string | null) => void;
  onSelectConcept: (conceptId: string | null) => void;
  onThresholdsChange: (thresholds: MasteryThresholdConfig) => void;
  onProjectionModeChange: (mode: CameraProjectionMode) => void;
  onToggleFocusOnly: () => void;
  onResetCamera: () => void;
  renderViewport: () => ReactNode;
}

export interface UseKnowledgeGraphStateResult {
  viewModel: SceneGraphViewModel;
  dataset: GraphDataset;
  validation: GraphValidationResult;
  classrooms: Classroom[];
  studentsInClassroom: Student[];
  mode: VisualizationMode;
  setMode: (mode: VisualizationMode) => void;
  classroomId: string;
  setClassroomId: (classroomId: string) => void;
  studentId: string | null;
  setStudentId: (studentId: string | null) => void;
  selectedConceptId: string | null;
  selectConcept: (conceptId: string | null) => void;
  thresholds: MasteryThresholdConfig;
  setThresholds: (thresholds: MasteryThresholdConfig) => void;
  focusOnly: boolean;
  setFocusOnly: (focusOnly: boolean) => void;
  toggleFocusOnly: () => void;
  projectionMode: CameraProjectionMode;
  setProjectionMode: (mode: CameraProjectionMode) => void;
  resetNonce: number;
  triggerCameraReset: () => void;
}
