import { useId, useState } from 'react';
import {
  Box,
  Focus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type CameraProjectionMode,
  type LegendItem,
  type MasteryThresholdConfig,
  type VisualizationMode,
} from '../types/viewmodel';

export interface ViewportControlsOverlayProps {
  mode: VisualizationMode;
  projectionMode: CameraProjectionMode;
  thresholds: MasteryThresholdConfig;
  focusOnly: boolean;
  hasSelection: boolean;
  legend: LegendItem[];
  onProjectionModeChange: (mode: CameraProjectionMode) => void;
  onThresholdsChange: (thresholds: MasteryThresholdConfig) => void;
  onToggleFocusOnly: () => void;
  onResetCamera: () => void;
}

interface ProjectionOption {
  id: CameraProjectionMode;
  label: string;
  shortLabel: string;
}

const PROJECTION_OPTIONS: ProjectionOption[] = [
  { id: 'perspective', label: 'Perspective', shortLabel: 'Perspective' },
  { id: 'orthographic', label: 'Orthographic', shortLabel: 'Orthographic' },
  { id: 'accessible2d', label: '2D Accessible', shortLabel: '2D Accessible' },
];

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function ViewportControlsOverlay({
  mode,
  projectionMode,
  thresholds,
  focusOnly,
  hasSelection,
  legend,
  onProjectionModeChange,
  onThresholdsChange,
  onToggleFocusOnly,
  onResetCamera,
}: ViewportControlsOverlayProps) {
  const [thresholdsOpen, setThresholdsOpen] = useState(false);
  const popoverId = useId();
  const showThresholdControls = mode === 'mastery' || mode === 'intervention';

  const handleGreenMinChange = (raw: number) => {
    const nextGreen = clampPercent(raw);
    const nextAmber = Math.min(thresholds.amberMin, nextGreen);
    onThresholdsChange({ greenMin: nextGreen, amberMin: nextAmber });
  };

  const handleAmberMinChange = (raw: number) => {
    const nextAmber = clampPercent(raw);
    const nextGreen = Math.max(thresholds.greenMin, nextAmber);
    onThresholdsChange({ greenMin: nextGreen, amberMin: nextAmber });
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Camera & Mode Overlay Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Top-left: Projection toggle + Reset View */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Camera projection mode"
            className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-900/88 p-0.5 shadow-lg shadow-slate-950/60 backdrop-blur-md"
          >
            {PROJECTION_OPTIONS.map((option) => {
              const active = projectionMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onProjectionModeChange(option.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-orange-500/20 text-orange-200 border border-orange-500/40'
                      : 'border border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
                  }`}
                >
                  {option.id === 'accessible2d' ? (
                    <Square className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Box className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{option.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onResetCamera}
            aria-label="Reset camera view"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/88 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg shadow-slate-950/60 backdrop-blur-md transition-colors hover:border-slate-600 hover:bg-slate-800/90"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
            <span>Reset View</span>
          </button>
        </div>

        {/* Top-right: Focus Dependencies & Threshold Configurator */}
        <div className="pointer-events-auto relative flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleFocusOnly}
            aria-pressed={focusOnly}
            title={
              hasSelection
                ? 'Isolate the selected concept and its prerequisite/dependent paths'
                : 'Select a concept or enable focus mode to emphasize dependency paths'
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-lg shadow-slate-950/60 backdrop-blur-md transition-colors ${
              focusOnly
                ? 'border-violet-500/50 bg-violet-500/20 text-violet-100'
                : 'border-slate-700/80 bg-slate-900/88 text-slate-200 hover:border-slate-600 hover:bg-slate-800/90'
            }`}
          >
            <Focus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Focus Dependencies</span>
          </button>

          {showThresholdControls && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={thresholdsOpen}
                aria-controls={popoverId}
                onClick={() => setThresholdsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-lg shadow-slate-950/60 backdrop-blur-md transition-colors ${
                  thresholdsOpen
                    ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                    : 'border-slate-700/80 bg-slate-900/88 text-slate-200 hover:border-slate-600 hover:bg-slate-800/90'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thresholds</span>
                <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-mono text-slate-300 tabular-nums">
                  {thresholds.greenMin}/{thresholds.amberMin}%
                </span>
              </button>

              {thresholdsOpen && (
                <div
                  id={popoverId}
                  role="dialog"
                  aria-label="Mastery threshold settings"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setThresholdsOpen(false);
                    }
                  }}
                  className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-slate-700/90 bg-slate-900/95 p-3.5 shadow-2xl shadow-slate-950/90 backdrop-blur-lg"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-100">
                        Mastery Thresholds
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Adjust green &amp; amber cutoffs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setThresholdsOpen(false)}
                      aria-label="Close threshold settings"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {/* Green (Mastered) Min */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <label
                          htmlFor="threshold-green-min"
                          className="flex items-center gap-1.5 font-medium text-emerald-300"
                        >
                          <span
                            className="h-2 w-2 rounded-full bg-emerald-400"
                            aria-hidden="true"
                          />
                          Mastered min (%)
                        </label>
                        <input
                          id="threshold-green-min-input"
                          type="number"
                          min={0}
                          max={100}
                          value={thresholds.greenMin}
                          aria-label="Mastered threshold percentage"
                          onChange={(e) =>
                            handleGreenMinChange(Number(e.target.value))
                          }
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right text-xs text-slate-100 tabular-nums"
                        />
                      </div>
                      <input
                        id="threshold-green-min"
                        type="range"
                        min={0}
                        max={100}
                        value={thresholds.greenMin}
                        aria-label="Mastered threshold slider"
                        onChange={(e) =>
                          handleGreenMinChange(Number(e.target.value))
                        }
                        className="docere-range w-full cursor-pointer"
                      />
                    </div>

                    {/* Amber (Developing) Min */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <label
                          htmlFor="threshold-amber-min"
                          className="flex items-center gap-1.5 font-medium text-amber-300"
                        >
                          <span
                            className="h-2 w-2 rounded-full bg-amber-400"
                            aria-hidden="true"
                          />
                          Developing min (%)
                        </label>
                        <input
                          id="threshold-amber-min-input"
                          type="number"
                          min={0}
                          max={100}
                          value={thresholds.amberMin}
                          aria-label="Developing threshold percentage"
                          onChange={(e) =>
                            handleAmberMinChange(Number(e.target.value))
                          }
                          className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right text-xs text-slate-100 tabular-nums"
                        />
                      </div>
                      <input
                        id="threshold-amber-min"
                        type="range"
                        min={0}
                        max={100}
                        value={thresholds.amberMin}
                        aria-label="Developing threshold slider"
                        onChange={(e) =>
                          handleAmberMinChange(Number(e.target.value))
                        }
                        className="docere-range w-full cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800 pt-2.5">
                      <span className="text-[11px] text-slate-400">
                        &lt;{thresholds.amberMin}% triggers attention
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onThresholdsChange({ ...DEFAULT_MASTERY_THRESHOLDS })
                        }
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                      >
                        Reset defaults
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Dynamic Color Legend & Navigation Hint */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        {/* Dynamic Color Legend */}
        {legend.length > 0 && (
          <div
            aria-label="Graph color legend"
            className="pointer-events-auto max-w-xl rounded-lg border border-slate-800/90 bg-slate-900/86 px-3 py-2 shadow-lg shadow-slate-950/60 backdrop-blur-md"
          >
            <ul className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
              {legend.map((item) => (
                <li
                  key={item.label}
                  title={item.description}
                  className="flex items-center gap-1.5 text-[11px] text-slate-200"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Navigation Hint */}
        <div className="pointer-events-auto ml-auto rounded-lg border border-slate-800/90 bg-slate-900/85 px-2.5 py-1.5 text-[11px] text-slate-400 shadow-lg shadow-slate-950/60 backdrop-blur-md">
          {projectionMode === 'accessible2d'
            ? 'Click or Tab to select a concept node · 2D Accessible fallback active'
            : 'Drag to rotate · Scroll to zoom · Right-drag to pan · Click node to inspect'}
        </div>
      </div>
    </div>
  );
}
