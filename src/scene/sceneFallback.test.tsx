import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KnowledgeGraphCanvas } from './KnowledgeGraphCanvas';
import type { SceneGraphViewModel } from '../types/viewmodel';

function makeViewModel(selectedConceptId: string | null = null): SceneGraphViewModel {
  return {
    mode: 'mastery',
    classroom: {
      id: 'cs101',
      name: 'CS 101',
      courseCode: 'CS101',
      term: 'Fall',
      description: 'Intro CS',
    },
    selectedStudent: null,
    selectedConceptId,
    nodes: [
      {
        concept: {
          id: 'stack-frames',
          title: 'Stack Frames',
          description: 'Call stack activation records',
          domainId: 'fn',
        },
        domain: {
          id: 'fn',
          name: 'Functions & Scope',
          description: 'Functions',
          color: '#8b5cf6',
          order: 3,
        },
        position: { x: -4, y: 1, z: 0 },
        radius: 0.65,
        color: '#ef4444',
        emissiveColor: '#dc2626',
        opacity: 1,
        highlighted: true,
        dimmed: false,
        role: 'direct-prerequisite',
        masteryScore: 52,
        masteryStatus: 'needs-attention',
        evidenceCount: 4,
        hasMissingData: false,
      },
      {
        concept: {
          id: 'recursion',
          title: 'Recursion',
          description: 'Self-referential functions',
          domainId: 'fn',
        },
        domain: {
          id: 'fn',
          name: 'Functions & Scope',
          description: 'Functions',
          color: '#8b5cf6',
          order: 3,
        },
        position: { x: 4, y: 1, z: 0 },
        radius: 0.72,
        color: '#94a3b8',
        emissiveColor: '#64748b',
        opacity: 1,
        highlighted: false,
        dimmed: false,
        role: 'selected',
        masteryScore: null,
        masteryStatus: 'unknown',
        evidenceCount: 0,
        hasMissingData: true,
      },
    ],
    edges: [
      {
        edge: {
          id: 'e-sf-rec',
          sourceId: 'stack-frames',
          targetId: 'recursion',
          relationshipType: 'prerequisite',
        },
        sourcePos: { x: -4, y: 1, z: 0 },
        targetPos: { x: 4, y: 1, z: 0 },
        color: '#fb923c',
        opacity: 0.95,
        thickness: 2,
        highlightKind: 'direct-prerequisite',
        animated: false,
      },
    ],
    summary: {
      overallMastery: 52,
      assessedConceptCount: 1,
      totalConceptCount: 2,
      conceptsRequiringAttention: 1,
      unknownDataCount: 1,
      scopeLabel: 'CS 101',
    },
    legend: [],
    inspection: null,
    interventions: [],
    focusNodeIds: ['stack-frames', 'recursion'],
  };
}

describe('KnowledgeGraphCanvas & AccessibleGraphFallback', () => {
  it('falls back to AccessibleGraphFallback when WebGL is unavailable and preserves interactions', () => {
    const onSelectConcept = vi.fn();
    render(
      <KnowledgeGraphCanvas
        viewModel={makeViewModel('recursion')}
        projectionMode="perspective"
        resetNonce={0}
        onSelectConcept={onSelectConcept}
      />,
    );

    expect(screen.getByTestId('accessible-graph-fallback')).toBeInTheDocument();
    expect(
      screen.getByText(/WebGL unavailable/i),
    ).toBeInTheDocument();

    const stackFramesBtn = screen.getByTestId('accessible-node-stack-frames');
    fireEvent.click(stackFramesBtn);
    expect(onSelectConcept).toHaveBeenCalledWith('stack-frames');

    fireEvent.keyDown(stackFramesBtn, { key: 'Enter' });
    expect(onSelectConcept).toHaveBeenCalledWith('stack-frames');

    fireEvent.keyDown(stackFramesBtn, { key: 'Escape' });
    expect(onSelectConcept).toHaveBeenCalledWith(null);

    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('52%')).toBeInTheDocument();
  });

  it('renders user-selected 2D accessible diagram mode cleanly', () => {
    const onSelectConcept = vi.fn();
    render(
      <KnowledgeGraphCanvas
        viewModel={makeViewModel()}
        projectionMode="accessible2d"
        resetNonce={0}
        onSelectConcept={onSelectConcept}
      />,
    );

    expect(screen.getByText('2D Accessible Diagram')).toBeInTheDocument();
    expect(screen.getByTestId('accessible-edge-e-sf-rec')).toBeInTheDocument();
  });
});
