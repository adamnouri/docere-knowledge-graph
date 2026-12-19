import { useMemo, useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SYNTHETIC_DATASET } from '../src/data';
import { buildSceneGraphViewModel } from '../src/modes';
import { TeacherDashboard } from '../src/pages';
import { KnowledgeGraphCanvas } from '../src/scene';
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type CameraProjectionMode,
  type GraphValidationIssue,
  type MasteryThresholdConfig,
  type VisualizationMode,
} from '../src/types';

function findModeControl(label: 'Curriculum' | 'Mastery' | 'Intervention'): HTMLElement {
  const tabs = screen.queryAllByRole('tab');
  const matchingTab = tabs.find((el) => new RegExp(`^\\s*${label}`, 'i').test(el.textContent ?? ''));
  if (matchingTab) return matchingTab;

  const buttons = screen.getAllByRole('button');
  const matchingButton = buttons.find((el) =>
    new RegExp(`^\\s*${label}(\\s+mode)?\\s*$`, 'i').test(el.textContent ?? ''),
  );
  if (!matchingButton) {
    throw new Error(`Could not find mode control for "${label}"`);
  }
  return matchingButton;
}

function findSelectByOptionText(matcher: RegExp): HTMLSelectElement {
  const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
  const found = selects.find((select) =>
    Array.from(select.options).some((opt) => matcher.test(opt.textContent ?? '')),
  );
  if (!found) {
    throw new Error(`Could not find <select> with option matching ${matcher.toString()}`);
  }
  return found;
}

interface HarnessProps {
  initialMode?: VisualizationMode;
  initialStudentId?: string | null;
  initialConceptId?: string | null;
  initialProjectionMode?: CameraProjectionMode;
  validationIssues?: GraphValidationIssue[];
}

function DashboardTestHarness({
  initialMode = 'curriculum',
  initialStudentId = null,
  initialConceptId = null,
  initialProjectionMode = 'accessible2d',
  validationIssues = [],
}: HarnessProps) {
  const defaultClassroom = SYNTHETIC_DATASET.classrooms[0];
  if (!defaultClassroom) throw new Error('Expected at least one classroom');

  const [mode, setMode] = useState<VisualizationMode>(initialMode);
  const [classroomId, setClassroomId] = useState<string>(defaultClassroom.id);
  const [studentId, setStudentId] = useState<string | null>(initialStudentId);
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(initialConceptId);
  const [thresholds, setThresholds] = useState<MasteryThresholdConfig>(
    DEFAULT_MASTERY_THRESHOLDS,
  );
  const [projectionMode, setProjectionMode] =
    useState<CameraProjectionMode>(initialProjectionMode);
  const [focusOnly, setFocusOnly] = useState<boolean>(false);
  const [resetNonce, setResetNonce] = useState<number>(0);

  const studentsInClassroom = useMemo(
    () => SYNTHETIC_DATASET.students.filter((s) => s.classroomId === classroomId),
    [classroomId],
  );

  const viewModel = useMemo(
    () =>
      buildSceneGraphViewModel({
        dataset: SYNTHETIC_DATASET,
        classroomId,
        studentId,
        mode,
        selectedConceptId,
        thresholds,
        focusOnly,
      }),
    [classroomId, studentId, mode, selectedConceptId, thresholds, focusOnly],
  );

  return (
    <TeacherDashboard
      viewModel={viewModel}
      classrooms={SYNTHETIC_DATASET.classrooms}
      students={studentsInClassroom}
      mode={mode}
      classroomId={classroomId}
      studentId={studentId}
      thresholds={thresholds}
      projectionMode={projectionMode}
      focusOnly={focusOnly}
      validationIssues={validationIssues}
      onModeChange={setMode}
      onClassroomChange={(nextClassroomId) => {
        setClassroomId(nextClassroomId);
        setStudentId(null);
      }}
      onStudentChange={setStudentId}
      onSelectConcept={setSelectedConceptId}
      onThresholdsChange={setThresholds}
      onProjectionModeChange={setProjectionMode}
      onToggleFocusOnly={() => setFocusOnly((prev) => !prev)}
      onResetCamera={() => setResetNonce((n) => n + 1)}
      renderViewport={() => (
        <KnowledgeGraphCanvas
          viewModel={viewModel}
          projectionMode={projectionMode}
          resetNonce={resetNonce}
          onSelectConcept={setSelectedConceptId}
          onProjectionModeChange={setProjectionMode}
          onResetCamera={() => setResetNonce((n) => n + 1)}
        />
      )}
    />
  );
}

describe('TeacherDashboard and Accessible 2D Fallback Integration', () => {
  it('switches visualization modes and updates legend and intervention guidance', () => {
    render(<DashboardTestHarness />);

    expect(screen.getAllByText(/curriculum/i).length).toBeGreaterThan(0);

    fireEvent.click(findModeControl('Mastery'));
    expect(screen.getAllByText(/mastered|developing|needs attention|unknown/i).length).toBeGreaterThan(0);

    fireEvent.click(findModeControl('Intervention'));
    expect(screen.getAllByText(/intervention|bottleneck|hypothesis|review/i).length).toBeGreaterThan(0);

    fireEvent.click(findModeControl('Curriculum'));
    const firstDomain = SYNTHETIC_DATASET.domains[0];
    if (firstDomain) {
      expect(screen.getAllByText(new RegExp(firstDomain.name, 'i')).length).toBeGreaterThan(0);
    }
  });

  it('switches between classroom aggregate and individual students and preserves unknown data semantics', () => {
    render(<DashboardTestHarness initialMode="mastery" />);

    const classroom = SYNTHETIC_DATASET.classrooms[0];
    if (!classroom) throw new Error('Expected classroom');

    const students = SYNTHETIC_DATASET.students.filter((s) => s.classroomId === classroom.id);
    const firstStudent = students[0];
    expect(firstStudent).toBeDefined();
    if (!firstStudent) throw new Error('Expected student in classroom');

    const studentSelect = findSelectByOptionText(new RegExp(firstStudent.displayName, 'i'));
    fireEvent.change(studentSelect, { target: { value: firstStudent.id } });
    expect(studentSelect.value).toBe(firstStudent.id);

    const recordMap = new Map(
      SYNTHETIC_DATASET.masteryRecords.map((r) => [`${r.studentId}::${r.conceptId}`, r]),
    );
    const studentWithUnknown = students.find((s) =>
      SYNTHETIC_DATASET.concepts.some((c) => {
        const rec = recordMap.get(`${s.id}::${c.id}`);
        return !rec || rec.masteryScore === null;
      }),
    );

    if (studentWithUnknown) {
      const unknownConcept = SYNTHETIC_DATASET.concepts.find((c) => {
        const rec = recordMap.get(`${studentWithUnknown.id}::${c.id}`);
        return !rec || rec.masteryScore === null;
      });
      fireEvent.change(studentSelect, { target: { value: studentWithUnknown.id } });
      if (unknownConcept) {
        const conceptButtons = screen.getAllByRole('button', {
          name: new RegExp(unknownConcept.title, 'i'),
        });
        const firstConceptBtn = conceptButtons[0];
        if (firstConceptBtn) {
          fireEvent.click(firstConceptBtn);
          expect(screen.getAllByText(/insufficient data|unknown/i).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('selects concepts in 2D Accessible mode, populates inspector sidebar, and jumps via prerequisite links', () => {
    const targetEdge = SYNTHETIC_DATASET.edges.find((e) => e.relationshipType === 'prerequisite');
    expect(targetEdge).toBeDefined();
    if (!targetEdge) throw new Error('Expected prerequisite edge');

    const prereqConcept = SYNTHETIC_DATASET.concepts.find((c) => c.id === targetEdge.sourceId);
    const targetConcept = SYNTHETIC_DATASET.concepts.find((c) => c.id === targetEdge.targetId);
    expect(prereqConcept).toBeDefined();
    expect(targetConcept).toBeDefined();
    if (!prereqConcept || !targetConcept) throw new Error('Expected concepts for edge');

    render(<DashboardTestHarness initialProjectionMode="accessible2d" />);

    const targetButtons = screen.getAllByRole('button', {
      name: new RegExp(targetConcept.title, 'i'),
    });
    const viewportButton = targetButtons[0];
    expect(viewportButton).toBeDefined();
    if (!viewportButton) throw new Error('Expected accessible 2D button for concept');

    fireEvent.click(viewportButton);

    expect(screen.getByText(targetConcept.description)).toBeInTheDocument();

    const prereqButtons = screen.getAllByRole('button', {
      name: new RegExp(prereqConcept.title, 'i'),
    });
    const inspectorJumpBtn = prereqButtons[prereqButtons.length - 1];
    expect(inspectorJumpBtn).toBeDefined();
    if (inspectorJumpBtn) {
      fireEvent.click(inspectorJumpBtn);
      expect(screen.getByText(prereqConcept.description)).toBeInTheDocument();
    }
  });

  it('renders threshold controls in Mastery mode and fires threshold, projection, and validation callbacks', () => {
    const classroom = SYNTHETIC_DATASET.classrooms[0];
    if (!classroom) throw new Error('Expected classroom');

    const viewModel = buildSceneGraphViewModel({
      dataset: SYNTHETIC_DATASET,
      classroomId: classroom.id,
      studentId: null,
      mode: 'mastery',
      selectedConceptId: null,
      thresholds: DEFAULT_MASTERY_THRESHOLDS,
    });

    const onModeChange = vi.fn();
    const onThresholdsChange = vi.fn();
    const onProjectionModeChange = vi.fn();
    const onSelectConcept = vi.fn();

    const validationIssues: GraphValidationIssue[] = [
      {
        code: 'INVALID_MASTERY_SCORE',
        severity: 'warning',
        message: 'Synthetic validation warning check',
        entityIds: ['test-entity'],
      },
    ];

    render(
      <TeacherDashboard
        viewModel={viewModel}
        classrooms={SYNTHETIC_DATASET.classrooms}
        students={SYNTHETIC_DATASET.students.filter((s) => s.classroomId === classroom.id)}
        mode="mastery"
        classroomId={classroom.id}
        studentId={null}
        thresholds={DEFAULT_MASTERY_THRESHOLDS}
        projectionMode="accessible2d"
        focusOnly={false}
        validationIssues={validationIssues}
        onModeChange={onModeChange}
        onClassroomChange={vi.fn()}
        onStudentChange={vi.fn()}
        onSelectConcept={onSelectConcept}
        onThresholdsChange={onThresholdsChange}
        onProjectionModeChange={onProjectionModeChange}
        onToggleFocusOnly={vi.fn()}
        onResetCamera={vi.fn()}
        renderViewport={() => (
          <KnowledgeGraphCanvas
            viewModel={viewModel}
            projectionMode="accessible2d"
            resetNonce={0}
            onSelectConcept={onSelectConcept}
          />
        )}
      />,
    );

    expect(screen.getByText(/synthetic validation warning check/i)).toBeInTheDocument();

    const thresholdToggle = screen.queryByRole('button', { name: /threshold/i });
    if (thresholdToggle) {
      fireEvent.click(thresholdToggle);
    }

    const numericOrRangeInputs = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="range"], input[type="number"]'),
    );
    expect(numericOrRangeInputs.length).toBeGreaterThanOrEqual(2);
    const firstThresholdInput = numericOrRangeInputs[0];
    if (firstThresholdInput) {
      fireEvent.change(firstThresholdInput, { target: { value: '85' } });
      expect(onThresholdsChange).toHaveBeenCalled();
    }

    const orthoButton = screen.getByRole('button', { name: /orthographic/i });
    fireEvent.click(orthoButton);
    expect(onProjectionModeChange).toHaveBeenCalledWith('orthographic');

    const firstConcept = SYNTHETIC_DATASET.concepts[0];
    if (firstConcept) {
      const accessibleContainer = screen.queryByTestId('accessible-graph-fallback');
      const nodeBtn = accessibleContainer
        ? within(accessibleContainer).getByRole('button', {
            name: new RegExp(firstConcept.title, 'i'),
          })
        : screen.getAllByRole('button', {
            name: new RegExp(firstConcept.title, 'i'),
          })[0];
      expect(nodeBtn).toBeDefined();
      if (nodeBtn) {
        fireEvent.click(nodeBtn);
        expect(onSelectConcept).toHaveBeenCalledWith(firstConcept.id);
      }
    }
  });
});
