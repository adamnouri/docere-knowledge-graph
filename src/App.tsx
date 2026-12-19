import { useKnowledgeGraphState } from './hooks';
import { TeacherDashboard } from './pages';
import { KnowledgeGraphCanvas } from './scene';

export function App() {
  const {
    viewModel,
    validation,
    classrooms,
    studentsInClassroom,
    mode,
    setMode,
    classroomId,
    setClassroomId,
    studentId,
    setStudentId,
    selectConcept,
    thresholds,
    setThresholds,
    focusOnly,
    toggleFocusOnly,
    projectionMode,
    setProjectionMode,
    resetNonce,
    triggerCameraReset,
  } = useKnowledgeGraphState();

  return (
    <TeacherDashboard
      viewModel={viewModel}
      classrooms={classrooms}
      students={studentsInClassroom}
      mode={mode}
      classroomId={classroomId}
      studentId={studentId}
      thresholds={thresholds}
      projectionMode={projectionMode}
      focusOnly={focusOnly}
      validationIssues={validation.issues}
      onModeChange={setMode}
      onClassroomChange={setClassroomId}
      onStudentChange={setStudentId}
      onSelectConcept={selectConcept}
      onThresholdsChange={setThresholds}
      onProjectionModeChange={setProjectionMode}
      onToggleFocusOnly={toggleFocusOnly}
      onResetCamera={triggerCameraReset}
      renderViewport={() => (
        <KnowledgeGraphCanvas
          viewModel={viewModel}
          projectionMode={projectionMode}
          resetNonce={resetNonce}
          onSelectConcept={selectConcept}
          onProjectionModeChange={setProjectionMode}
          onResetCamera={triggerCameraReset}
        />
      )}
    />
  );
}

export default App;
