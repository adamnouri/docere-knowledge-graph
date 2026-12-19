import {
  ConceptInspectorSidebar,
  SummaryMetricsBar,
  TopNavBar,
  ValidationBanner,
  ViewportControlsOverlay,
} from '../components';
import type { TeacherDashboardProps } from '../types/contracts';

export function TeacherDashboard({
  viewModel,
  classrooms,
  students,
  mode,
  classroomId,
  studentId,
  thresholds,
  projectionMode,
  focusOnly,
  validationIssues,
  onModeChange,
  onClassroomChange,
  onStudentChange,
  onSelectConcept,
  onThresholdsChange,
  onProjectionModeChange,
  onToggleFocusOnly,
  onResetCamera,
  renderViewport,
}: TeacherDashboardProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 lg:h-screen lg:overflow-hidden">
      <TopNavBar
        classrooms={classrooms}
        classroomId={classroomId}
        students={students}
        studentId={studentId}
        mode={mode}
        onModeChange={onModeChange}
        onClassroomChange={onClassroomChange}
        onStudentChange={onStudentChange}
      />

      <ValidationBanner validationIssues={validationIssues} />

      <SummaryMetricsBar summary={viewModel.summary} thresholds={thresholds} />

      <main
        aria-label="Knowledge graph workspace"
        className="flex min-h-0 flex-1 flex-col lg:flex-row"
      >
        {/* Spatial Graph Viewport (~70-75% desktop width) */}
        <section
          aria-label="Interactive spatial knowledge graph"
          className="relative min-h-[460px] flex-1 overflow-hidden bg-slate-950 lg:min-h-0"
        >
          <div className="h-full w-full">{renderViewport()}</div>

          <ViewportControlsOverlay
            mode={mode}
            projectionMode={projectionMode}
            thresholds={thresholds}
            focusOnly={focusOnly}
            hasSelection={viewModel.selectedConceptId !== null}
            legend={viewModel.legend}
            onProjectionModeChange={onProjectionModeChange}
            onThresholdsChange={onThresholdsChange}
            onToggleFocusOnly={onToggleFocusOnly}
            onResetCamera={onResetCamera}
          />
        </section>

        {/* Right Concept Inspector Sidebar */}
        <div className="w-full shrink-0 border-t border-slate-800/90 lg:h-full lg:w-[390px] lg:border-l lg:border-t-0 xl:w-[420px]">
          <ConceptInspectorSidebar
            viewModel={viewModel}
            focusOnly={focusOnly}
            onSelectConcept={onSelectConcept}
            onToggleFocusOnly={onToggleFocusOnly}
          />
        </div>
      </main>
    </div>
  );
}
