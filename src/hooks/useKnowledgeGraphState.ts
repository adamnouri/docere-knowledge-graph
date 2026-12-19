import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { validateGraphDataset } from '../algorithms';
import { defaultGraphDataProvider } from '../data';
import { buildSceneGraphViewModel } from '../modes';
import {
  createInitialKnowledgeGraphState,
  knowledgeGraphReducer,
} from '../state';
import type {
  CameraProjectionMode,
  GraphDataProvider,
  GraphDataset,
  MasteryThresholdConfig,
  UseKnowledgeGraphStateResult,
  VisualizationMode,
} from '../types';

export function useKnowledgeGraphState(
  provider: GraphDataProvider = defaultGraphDataProvider,
): UseKnowledgeGraphStateResult {
  const [prevProvider, setPrevProvider] = useState(provider);
  const [dataset, setDataset] = useState<GraphDataset>(() =>
    provider.getDatasetSync(),
  );

  if (provider !== prevProvider) {
    setPrevProvider(provider);
    setDataset(provider.getDatasetSync());
  }

  useEffect(() => {
    let cancelled = false;

    void provider.getDataset().then((asyncDataset) => {
      if (!cancelled) {
        setDataset((prev) => (prev === asyncDataset ? prev : asyncDataset));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [provider]);

  const [state, dispatch] = useReducer(
    knowledgeGraphReducer,
    dataset,
    createInitialKnowledgeGraphState,
  );

  const validation = useMemo(() => validateGraphDataset(dataset), [dataset]);

  const effectiveClassroomId = useMemo(() => {
    if (dataset.classrooms.some((classroom) => classroom.id === state.classroomId)) {
      return state.classroomId;
    }
    return dataset.classrooms[0]?.id ?? state.classroomId;
  }, [dataset.classrooms, state.classroomId]);

  const studentsInClassroom = useMemo(
    () =>
      dataset.students.filter(
        (student) => student.classroomId === effectiveClassroomId,
      ),
    [dataset.students, effectiveClassroomId],
  );

  const effectiveStudentId = useMemo(() => {
    if (state.studentId === null) {
      return null;
    }
    return studentsInClassroom.some((student) => student.id === state.studentId)
      ? state.studentId
      : null;
  }, [state.studentId, studentsInClassroom]);

  const viewModel = useMemo(
    () =>
      buildSceneGraphViewModel({
        dataset,
        classroomId: effectiveClassroomId,
        studentId: effectiveStudentId,
        mode: state.mode,
        selectedConceptId: state.selectedConceptId,
        thresholds: state.thresholds,
        focusOnly: state.focusOnly,
      }),
    [
      dataset,
      effectiveClassroomId,
      effectiveStudentId,
      state.mode,
      state.selectedConceptId,
      state.thresholds,
      state.focusOnly,
    ],
  );

  const setMode = useCallback((mode: VisualizationMode) => {
    dispatch({ type: 'SET_MODE', mode });
  }, []);

  const setClassroomId = useCallback(
    (classroomId: string) => {
      const validStudentIds = dataset.students
        .filter((student) => student.classroomId === classroomId)
        .map((student) => student.id);
      dispatch({ type: 'SET_CLASSROOM', classroomId, validStudentIds });
    },
    [dataset.students],
  );

  const setStudentId = useCallback((studentId: string | null) => {
    dispatch({ type: 'SET_STUDENT', studentId });
  }, []);

  const selectConcept = useCallback((conceptId: string | null) => {
    dispatch({ type: 'SELECT_CONCEPT', conceptId });
  }, []);

  const setThresholds = useCallback((thresholds: MasteryThresholdConfig) => {
    dispatch({ type: 'SET_THRESHOLDS', thresholds });
  }, []);

  const setFocusOnly = useCallback((focusOnly: boolean) => {
    dispatch({ type: 'SET_FOCUS_ONLY', focusOnly });
  }, []);

  const toggleFocusOnly = useCallback(() => {
    dispatch({ type: 'TOGGLE_FOCUS_ONLY' });
  }, []);

  const setProjectionMode = useCallback((projectionMode: CameraProjectionMode) => {
    dispatch({ type: 'SET_PROJECTION_MODE', projectionMode });
  }, []);

  const triggerCameraReset = useCallback(() => {
    dispatch({ type: 'TRIGGER_CAMERA_RESET' });
  }, []);

  return {
    viewModel,
    dataset,
    validation,
    classrooms: dataset.classrooms,
    studentsInClassroom,
    mode: state.mode,
    setMode,
    classroomId: effectiveClassroomId,
    setClassroomId,
    studentId: effectiveStudentId,
    setStudentId,
    selectedConceptId: state.selectedConceptId,
    selectConcept,
    thresholds: state.thresholds,
    setThresholds,
    focusOnly: state.focusOnly,
    setFocusOnly,
    toggleFocusOnly,
    projectionMode: state.projectionMode,
    setProjectionMode,
    resetNonce: state.resetNonce,
    triggerCameraReset,
  };
}
