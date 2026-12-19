import type { KeyboardEvent } from 'react';
import { BookOpen, GraduationCap, Network, Target, User, Users } from 'lucide-react';
import type { Classroom, Student } from '../types/graph';
import type { VisualizationMode } from '../types/viewmodel';

export interface TopNavBarProps {
  classrooms: Classroom[];
  classroomId: string;
  students: Student[];
  studentId: string | null;
  mode: VisualizationMode;
  onModeChange: (mode: VisualizationMode) => void;
  onClassroomChange: (classroomId: string) => void;
  onStudentChange: (studentId: string | null) => void;
}

interface ModeTabConfig {
  id: VisualizationMode;
  label: string;
  description: string;
  activeClasses: string;
  dotClasses: string;
}

const MODE_TABS: ModeTabConfig[] = [
  {
    id: 'curriculum',
    label: 'Curriculum',
    description: 'Prerequisite & domain topology',
    activeClasses:
      'bg-violet-500/15 text-violet-200 border-violet-500/45 shadow-sm shadow-violet-950/50',
    dotClasses: 'bg-violet-400',
  },
  {
    id: 'mastery',
    label: 'Mastery',
    description: 'Concept proficiency & evidence',
    activeClasses:
      'bg-emerald-500/15 text-emerald-200 border-emerald-500/45 shadow-sm shadow-emerald-950/50',
    dotClasses: 'bg-emerald-400',
  },
  {
    id: 'intervention',
    label: 'Intervention',
    description: 'Prerequisite bottleneck hypotheses',
    activeClasses:
      'bg-rose-500/15 text-rose-200 border-rose-500/45 shadow-sm shadow-rose-950/50',
    dotClasses: 'bg-rose-400',
  },
];

export function TopNavBar({
  classrooms,
  classroomId,
  students,
  studentId,
  mode,
  onModeChange,
  onClassroomChange,
  onStudentChange,
}: TopNavBarProps) {
  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % MODE_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + MODE_TABS.length) % MODE_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = MODE_TABS.length - 1;
    }

    if (nextIndex !== null) {
      const targetTab = MODE_TABS[nextIndex];
      if (targetTab) {
        event.preventDefault();
        onModeChange(targetTab.id);
        document.getElementById(`mode-tab-${targetTab.id}`)?.focus();
      }
    }
  };

  const renderModeIcon = (tabId: VisualizationMode) => {
    switch (tabId) {
      case 'curriculum':
        return <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'mastery':
        return <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'intervention':
        return <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    }
  };

  const isClassroomScope = studentId === null;

  return (
    <header className="border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 lg:px-5">
        {/* Branding */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-orange-500/35 bg-gradient-to-br from-orange-500/20 to-violet-500/15 text-orange-300 shadow-inner shadow-orange-500/10"
            aria-hidden="true"
          >
            <Network className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
                Docere Knowledge Graph
              </h1>
              <span className="inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[11px] font-medium text-orange-300">
                Open-Source 3D Explorer
              </span>
            </div>
            <p className="hidden text-xs text-slate-400 sm:block">
              Prerequisite topology, synthetic mastery diagnostics &amp; intervention hypotheses
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <nav aria-label="Visualization modes" className="order-3 w-full lg:order-2 lg:w-auto">
          <div
            role="tablist"
            aria-label="Knowledge graph mode"
            className="inline-flex w-full items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1 lg:w-auto"
          >
            {MODE_TABS.map((tab, index) => {
              const isActive = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`mode-tab-${tab.id}`}
                  aria-selected={isActive}
                  title={tab.description}
                  onClick={() => onModeChange(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors lg:flex-initial ${
                    isActive
                      ? tab.activeClasses
                      : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? tab.dotClasses : 'bg-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  {renderModeIcon(tab.id)}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Classroom & Student Scope Selectors */}
        <div className="order-2 flex flex-wrap items-center gap-2 lg:order-3">
          {/* Classroom selector */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="classroom-selector" className="sr-only">
              Classroom
            </label>
            <select
              id="classroom-selector"
              aria-label="Classroom"
              value={classroomId}
              onChange={(e) => onClassroomChange(e.target.value)}
              className="h-8.5 max-w-[210px] rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-600"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode} · {c.name} ({c.term})
                </option>
              ))}
            </select>
          </div>

          {/* Classroom vs Individual Student scope */}
          <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => onStudentChange(null)}
              aria-pressed={isClassroomScope}
              aria-label="Classroom cohort scope"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                isClassroomScope
                  ? 'bg-slate-800 text-orange-200 border border-orange-500/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Classroom</span>
            </button>

            <div className="flex items-center pl-1">
              <User
                className={`h-3.5 w-3.5 shrink-0 ${
                  !isClassroomScope ? 'text-orange-300' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <label htmlFor="student-scope-selector" className="sr-only">
                Student scope
              </label>
              <select
                id="student-scope-selector"
                aria-label="Student scope"
                value={studentId ?? ''}
                onChange={(e) =>
                  onStudentChange(e.target.value === '' ? null : e.target.value)
                }
                className="h-7 max-w-[180px] rounded-md bg-transparent px-1.5 text-xs font-medium text-slate-100 focus:outline-none"
              >
                <option value="" className="bg-slate-900 text-slate-100">
                  All Students (Classroom)
                </option>
                {students.map((s) => (
                  <option
                    key={s.id}
                    value={s.id}
                    className="bg-slate-900 text-slate-100"
                  >
                    {s.displayName}
                    {s.cohortLabel ? ` · ${s.cohortLabel}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
