import type { GraphDataset, MasteryRecord } from '../types/graph';

const CONCEPTS = [
  {
    id: 'syntax',
    title: 'Syntax',
    description:
      'Lexical rules, statement structure, punctuation, and valid program grammar.',
    domainId: 'domain-foundations',
    difficultyTier: 1,
  },
  {
    id: 'variables',
    title: 'Variables',
    description:
      'Named storage bindings, assignment semantics, and state mutation.',
    domainId: 'domain-foundations',
    difficultyTier: 1,
  },
  {
    id: 'data-types',
    title: 'Data Types',
    description:
      'Primitive and composite value representations, type compatibility, and conversions.',
    domainId: 'domain-foundations',
    difficultyTier: 1,
  },
  {
    id: 'operators',
    title: 'Operators',
    description:
      'Arithmetic, relational, and boolean expressions with precedence rules.',
    domainId: 'domain-foundations',
    difficultyTier: 2,
  },
  {
    id: 'conditionals',
    title: 'Conditionals',
    description:
      'Boolean branching with if/else statements and guard clauses.',
    domainId: 'domain-control-flow',
    difficultyTier: 2,
  },
  {
    id: 'loops',
    title: 'Loops',
    description:
      'Definite and indefinite iteration, loop invariants, and termination bounds.',
    domainId: 'domain-control-flow',
    difficultyTier: 2,
  },
  {
    id: 'functions',
    title: 'Functions',
    description:
      'Procedural abstraction, decomposition, and return value contracts.',
    domainId: 'domain-functions-scope',
    difficultyTier: 2,
  },
  {
    id: 'parameters',
    title: 'Parameters',
    description:
      'Formal vs. actual arguments, value vs. reference passing, and arity.',
    domainId: 'domain-functions-scope',
    difficultyTier: 2,
  },
  {
    id: 'scope',
    title: 'Scope',
    description:
      'Lexical visibility, local vs. outer bindings, and variable shadowing.',
    domainId: 'domain-functions-scope',
    difficultyTier: 3,
  },
  {
    id: 'stack-frames',
    title: 'Stack Frames',
    description:
      'Call-stack activation records, local state isolation per call, and return addresses.',
    domainId: 'domain-functions-scope',
    difficultyTier: 3,
  },
  {
    id: 'recursion',
    title: 'Recursion',
    description:
      'Self-referential decomposition with base cases and inductive subproblems.',
    domainId: 'domain-control-flow',
    difficultyTier: 3,
  },
  {
    id: 'arrays',
    title: 'Arrays',
    description:
      'Contiguous indexed collections, bounds checking, and linear traversal patterns.',
    domainId: 'domain-data-structures',
    difficultyTier: 2,
  },
  {
    id: 'linked-lists',
    title: 'Linked Lists',
    description:
      'Pointer-linked node sequences, head/tail manipulation, and dynamic insertion.',
    domainId: 'domain-data-structures',
    difficultyTier: 3,
  },
  {
    id: 'trees',
    title: 'Binary Trees',
    description:
      'Hierarchical node structures with left/right subtrees, height, and leaf nodes.',
    domainId: 'domain-data-structures',
    difficultyTier: 4,
  },
  {
    id: 'searching',
    title: 'Searching',
    description:
      'Linear scan vs. binary search preconditions and divide-and-conquer narrowing.',
    domainId: 'domain-algorithms',
    difficultyTier: 3,
  },
  {
    id: 'sorting',
    title: 'Sorting',
    description:
      'Comparison-based ordering algorithms from quadratic swaps to merge/quick sort.',
    domainId: 'domain-algorithms',
    difficultyTier: 3,
  },
  {
    id: 'tree-traversal',
    title: 'Tree Traversal',
    description:
      'Preorder, inorder, postorder, and breadth-first visitation over tree structures.',
    domainId: 'domain-algorithms',
    difficultyTier: 4,
  },
  {
    id: 'complexity-analysis',
    title: 'Complexity Analysis',
    description:
      'Asymptotic Big-O time and space growth reasoning across iterative and recursive code.',
    domainId: 'domain-algorithms',
    difficultyTier: 4,
  },
];

function makeStudentRecords(
  studentId: string,
  scores: Record<string, number | null>,
  evidenceByConcept: Record<string, number> = {},
  lastUpdated = '2026-10-14T15:30:00Z',
): MasteryRecord[] {
  return Object.entries(scores).map(([conceptId, masteryScore]) => ({
    studentId,
    conceptId,
    masteryScore,
    evidenceCount:
      evidenceByConcept[conceptId] ?? (masteryScore === null ? 0 : 4),
    lastUpdated,
  }));
}

const MASTERY_RECORDS: MasteryRecord[] = [
  // CS101: Maya Lin — High Achiever across introductory topics; advanced DS/Algo unassessed yet
  ...makeStudentRecords('student-maya', {
    syntax: 96,
    variables: 94,
    'data-types': 92,
    operators: 91,
    conditionals: 89,
    loops: 90,
    functions: 93,
    parameters: 88,
    scope: 86,
    'stack-frames': 86,
    recursion: 85,
    arrays: 88,
    'linked-lists': 81,
    searching: 84,
    sorting: 82,
    trees: null,
    // tree-traversal and complexity-analysis intentionally omitted (not yet covered/assessed)
  }),

  // CS101: Liam O'Connor — Strong Foundations & Functions, struggling on Loops -> Arrays -> Searching/Sorting
  ...makeStudentRecords(
    'student-liam',
    {
      syntax: 88,
      variables: 85,
      'data-types': 83,
      operators: 82,
      conditionals: 57,
      loops: 44,
      functions: 81,
      parameters: 76,
      scope: 74,
      'stack-frames': 68,
      recursion: 52,
      arrays: 41,
      'linked-lists': 49,
      searching: 46,
      sorting: 38,
      // trees, tree-traversal, complexity-analysis omitted
    },
    { loops: 6, arrays: 5, sorting: 4 },
  ),

  // CS101: Priya Patel — Recent transfer student with sparse/missing assessment data (demonstrates 'unknown', never 0%)
  ...makeStudentRecords(
    'student-priya',
    {
      syntax: 84,
      variables: 79,
      'data-types': null, // Incomplete diagnostic quiz
      conditionals: 66,
      functions: null, // Absent for lab checkoff
      // Remaining concepts intentionally omitted
    },
    { syntax: 3, variables: 3, 'data-types': 1, conditionals: 2, functions: 0 },
  ),

  // CS101: Noah Brooks — Solid Foundations & Loops, struggling on Scope, Stack Frames & Recursion
  ...makeStudentRecords(
    'student-noah',
    {
      syntax: 89,
      variables: 86,
      'data-types': 84,
      operators: 80,
      conditionals: 82,
      loops: 78,
      functions: 73,
      parameters: 62,
      scope: 51,
      'stack-frames': 43,
      recursion: 36,
      arrays: 72,
      'linked-lists': 63,
      searching: 69,
      sorting: 48,
      trees: null,
      // tree-traversal and complexity-analysis omitted
    },
    { scope: 5, 'stack-frames': 6, recursion: 6 },
  ),

  // CS201: Elena Rostova — High Achiever across all 18 concepts
  ...makeStudentRecords('student-elena', {
    syntax: 98,
    variables: 96,
    'data-types': 95,
    operators: 94,
    conditionals: 95,
    loops: 93,
    functions: 96,
    parameters: 92,
    scope: 91,
    'stack-frames': 90,
    recursion: 92,
    arrays: 94,
    'linked-lists': 89,
    trees: 88,
    searching: 91,
    sorting: 89,
    'tree-traversal': 87,
    'complexity-analysis': 86,
  }),

  // CS201: Marcus Vance — Classic Stack Frames -> Recursion -> Tree Traversal bottleneck
  ...makeStudentRecords(
    'student-marcus',
    {
      syntax: 92,
      variables: 90,
      'data-types': 88,
      operators: 86,
      conditionals: 84,
      loops: 82,
      functions: 83,
      parameters: 74,
      scope: 66,
      'stack-frames': 42,
      recursion: 38,
      arrays: 80,
      'linked-lists': 71,
      trees: 64,
      searching: 79,
      sorting: 54,
      'tree-traversal': 44,
      'complexity-analysis': 62,
    },
    { 'stack-frames': 7, recursion: 7, 'tree-traversal': 5 },
  ),

  // CS201: Sofia Alvarez — Developing learner with missing Tree Traversal / Complexity data and weak Stack Frames
  ...makeStudentRecords(
    'student-sofia',
    {
      syntax: 88,
      variables: 85,
      'data-types': 84,
      operators: 81,
      conditionals: 79,
      loops: 76,
      functions: 78,
      parameters: 72,
      scope: 68,
      'stack-frames': 48,
      recursion: 56,
      arrays: 77,
      'linked-lists': 64,
      trees: 55,
      searching: 74,
      sorting: 65,
      'tree-traversal': null, // Missed lab due to excused absence
      // complexity-analysis intentionally omitted
    },
    { 'stack-frames': 5, recursion: 5, trees: 4, 'tree-traversal': 0 },
  ),

  // CS201: Devon Kim — Strong Functions/Stack Frames, struggling on Loops, Arrays, Sorting & Complexity
  ...makeStudentRecords(
    'student-devon',
    {
      syntax: 90,
      variables: 87,
      'data-types': 85,
      operators: 82,
      conditionals: 77,
      loops: 55,
      functions: 88,
      parameters: 84,
      scope: 83,
      'stack-frames': 62,
      recursion: 50,
      arrays: 48,
      'linked-lists': 57,
      trees: 63,
      searching: 52,
      sorting: 45,
      'tree-traversal': 61,
      'complexity-analysis': 41,
    },
    { loops: 5, arrays: 6, sorting: 5, 'complexity-analysis': 5 },
  ),
];

export const SYNTHETIC_DATASET: GraphDataset = {
  classrooms: [
    {
      id: 'cs101',
      name: 'CS101: Intro to Programming',
      courseCode: 'CS101',
      term: 'Fall 2026',
      description:
        'Foundational imperative programming, control flow, functions, and introductory collections.',
    },
    {
      id: 'cs201',
      name: 'CS201: Data Structures & Recursion',
      courseCode: 'CS201',
      term: 'Fall 2026',
      description:
        'Call-stack reasoning, recursive decomposition, linear/tree structures, and algorithmic complexity.',
    },
  ],
  domains: [
    {
      id: 'domain-foundations',
      name: 'Programming Foundations',
      description:
        'Core program grammar, memory bindings, value representations, and expressions.',
      color: '#38bdf8',
      order: 0,
    },
    {
      id: 'domain-control-flow',
      name: 'Control Flow',
      description:
        'Conditional branching, iterative loops, and recursive execution flow.',
      color: '#a78bfa',
      order: 1,
    },
    {
      id: 'domain-functions-scope',
      name: 'Functions & Scope',
      description:
        'Procedural decomposition, parameter passing, lexical scope, and activation frames.',
      color: '#34d399',
      order: 2,
    },
    {
      id: 'domain-data-structures',
      name: 'Data Structures',
      description:
        'Indexed arrays, pointer-linked node sequences, and hierarchical binary trees.',
      color: '#fb923c',
      order: 3,
    },
    {
      id: 'domain-algorithms',
      name: 'Algorithms',
      description:
        'Search, sorting, tree visitation, and asymptotic complexity analysis.',
      color: '#f472b6',
      order: 4,
    },
  ],
  concepts: CONCEPTS,
  edges: [
    { id: 'edge-syntax-variables', sourceId: 'syntax', targetId: 'variables', relationshipType: 'prerequisite' },
    { id: 'edge-syntax-datatypes', sourceId: 'syntax', targetId: 'data-types', relationshipType: 'prerequisite' },
    { id: 'edge-syntax-functions', sourceId: 'syntax', targetId: 'functions', relationshipType: 'prerequisite' },
    { id: 'edge-datatypes-operators', sourceId: 'data-types', targetId: 'operators', relationshipType: 'prerequisite' },
    { id: 'edge-variables-operators', sourceId: 'variables', targetId: 'operators', relationshipType: 'prerequisite' },
    { id: 'edge-operators-conditionals', sourceId: 'operators', targetId: 'conditionals', relationshipType: 'prerequisite' },
    { id: 'edge-conditionals-loops', sourceId: 'conditionals', targetId: 'loops', relationshipType: 'prerequisite' },
    { id: 'edge-variables-loops', sourceId: 'variables', targetId: 'loops', relationshipType: 'prerequisite' },
    { id: 'edge-functions-parameters', sourceId: 'functions', targetId: 'parameters', relationshipType: 'prerequisite' },
    { id: 'edge-variables-parameters', sourceId: 'variables', targetId: 'parameters', relationshipType: 'prerequisite' },
    { id: 'edge-functions-scope', sourceId: 'functions', targetId: 'scope', relationshipType: 'prerequisite' },
    { id: 'edge-variables-scope', sourceId: 'variables', targetId: 'scope', relationshipType: 'prerequisite' },
    { id: 'edge-parameters-stackframes', sourceId: 'parameters', targetId: 'stack-frames', relationshipType: 'prerequisite' },
    { id: 'edge-scope-stackframes', sourceId: 'scope', targetId: 'stack-frames', relationshipType: 'prerequisite' },
    { id: 'edge-conditionals-recursion', sourceId: 'conditionals', targetId: 'recursion', relationshipType: 'prerequisite' },
    { id: 'edge-stackframes-recursion', sourceId: 'stack-frames', targetId: 'recursion', relationshipType: 'prerequisite' },
    { id: 'edge-datatypes-arrays', sourceId: 'data-types', targetId: 'arrays', relationshipType: 'prerequisite' },
    { id: 'edge-loops-arrays', sourceId: 'loops', targetId: 'arrays', relationshipType: 'prerequisite' },
    { id: 'edge-datatypes-linkedlists', sourceId: 'data-types', targetId: 'linked-lists', relationshipType: 'prerequisite' },
    { id: 'edge-arrays-linkedlists', sourceId: 'arrays', targetId: 'linked-lists', relationshipType: 'prerequisite' },
    { id: 'edge-linkedlists-trees', sourceId: 'linked-lists', targetId: 'trees', relationshipType: 'prerequisite' },
    { id: 'edge-arrays-searching', sourceId: 'arrays', targetId: 'searching', relationshipType: 'prerequisite' },
    { id: 'edge-loops-searching', sourceId: 'loops', targetId: 'searching', relationshipType: 'prerequisite' },
    { id: 'edge-arrays-sorting', sourceId: 'arrays', targetId: 'sorting', relationshipType: 'prerequisite' },
    { id: 'edge-loops-sorting', sourceId: 'loops', targetId: 'sorting', relationshipType: 'prerequisite' },
    { id: 'edge-recursion-sorting', sourceId: 'recursion', targetId: 'sorting', relationshipType: 'prerequisite' },
    { id: 'edge-trees-treetraversal', sourceId: 'trees', targetId: 'tree-traversal', relationshipType: 'prerequisite' },
    { id: 'edge-recursion-treetraversal', sourceId: 'recursion', targetId: 'tree-traversal', relationshipType: 'prerequisite' },
    { id: 'edge-searching-complexity', sourceId: 'searching', targetId: 'complexity-analysis', relationshipType: 'prerequisite' },
    { id: 'edge-sorting-complexity', sourceId: 'sorting', targetId: 'complexity-analysis', relationshipType: 'prerequisite' },
    { id: 'edge-recursion-complexity', sourceId: 'recursion', targetId: 'complexity-analysis', relationshipType: 'prerequisite' },
  ],
  students: [
    {
      id: 'student-maya',
      displayName: 'Maya Lin',
      classroomId: 'cs101',
      cohortLabel: 'High Achiever',
    },
    {
      id: 'student-liam',
      displayName: "Liam O'Connor",
      classroomId: 'cs101',
      cohortLabel: 'Iteration Support',
    },
    {
      id: 'student-priya',
      displayName: 'Priya Patel',
      classroomId: 'cs101',
      cohortLabel: 'Partial Diagnostic Data',
    },
    {
      id: 'student-noah',
      displayName: 'Noah Brooks',
      classroomId: 'cs101',
      cohortLabel: 'Call-Stack Support',
    },
    {
      id: 'student-elena',
      displayName: 'Elena Rostova',
      classroomId: 'cs201',
      cohortLabel: 'High Achiever',
    },
    {
      id: 'student-marcus',
      displayName: 'Marcus Vance',
      classroomId: 'cs201',
      cohortLabel: 'Recursion Support',
    },
    {
      id: 'student-sofia',
      displayName: 'Sofia Alvarez',
      classroomId: 'cs201',
      cohortLabel: 'Partial Data / Trees',
    },
    {
      id: 'student-devon',
      displayName: 'Devon Kim',
      classroomId: 'cs201',
      cohortLabel: 'Algorithms Support',
    },
  ],
  masteryRecords: MASTERY_RECORDS,
  learningMemories: [
    {
      id: 'mem-01',
      studentId: 'student-marcus',
      conceptId: 'stack-frames',
      memoryType: 'misconception',
      content:
        'Assumed recursive calls overwrite the same local variable slots rather than creating a fresh activation frame per call.',
      createdAt: '2026-10-10T11:15:00Z',
    },
    {
      id: 'mem-02',
      studentId: 'student-marcus',
      conceptId: 'recursion',
      memoryType: 'question',
      content:
        'Asked why return values from deeper recursive calls do not immediately exit the top-level caller.',
      createdAt: '2026-10-11T14:20:00Z',
    },
    {
      id: 'mem-03',
      studentId: 'student-marcus',
      conceptId: 'tree-traversal',
      memoryType: 'assessment',
      content:
        'Inorder traversal trace stalled when unwinding past the left subtree back to the parent node.',
      createdAt: '2026-10-13T16:05:00Z',
    },
    {
      id: 'mem-04',
      studentId: 'student-liam',
      conceptId: 'loops',
      memoryType: 'misconception',
      content:
        'Off-by-one boundary condition on while-loop termination caused out-of-bounds index access.',
      createdAt: '2026-10-09T09:40:00Z',
    },
    {
      id: 'mem-05',
      studentId: 'student-liam',
      conceptId: 'arrays',
      memoryType: 'question',
      content:
        'Asked how array length relates to the last valid index when shifting elements inside a loop.',
      createdAt: '2026-10-10T10:05:00Z',
    },
    {
      id: 'mem-06',
      studentId: 'student-liam',
      conceptId: 'sorting',
      memoryType: 'assessment',
      content:
        'Insertion sort implementation lost elements when inner loop termination condition checked index >= 0 after decrement.',
      createdAt: '2026-10-12T13:15:00Z',
    },
    {
      id: 'mem-07',
      studentId: 'student-noah',
      conceptId: 'scope',
      memoryType: 'misconception',
      content:
        'Expected assigning to a shadowed parameter inside a helper function to update a variable of the same name in main.',
      createdAt: '2026-10-08T15:10:00Z',
    },
    {
      id: 'mem-08',
      studentId: 'student-noah',
      conceptId: 'stack-frames',
      memoryType: 'observation',
      content:
        'Needed step-by-step call-stack diagramming to track two simultaneous invocations of a helper.',
      createdAt: '2026-10-11T11:45:00Z',
    },
    {
      id: 'mem-09',
      studentId: 'student-noah',
      conceptId: 'recursion',
      memoryType: 'assessment',
      content:
        'Base case omitted on countdown exercise, resulting in infinite recursion until stack overflow.',
      createdAt: '2026-10-13T10:30:00Z',
    },
    {
      id: 'mem-10',
      studentId: 'student-priya',
      conceptId: 'data-types',
      memoryType: 'observation',
      content:
        'Diagnostic check started late in lab; numeric vs. string coercion items remain unsubmitted.',
      createdAt: '2026-10-14T09:00:00Z',
    },
    {
      id: 'mem-11',
      studentId: 'student-sofia',
      conceptId: 'stack-frames',
      memoryType: 'question',
      content:
        'Asked how pending operations wait on the call stack until child calls return.',
      createdAt: '2026-10-12T14:50:00Z',
    },
    {
      id: 'mem-12',
      studentId: 'student-sofia',
      conceptId: 'trees',
      memoryType: 'misconception',
      content:
        'Conflated node depth with subtree height when calculating balanced binary tree bounds.',
      createdAt: '2026-10-13T15:25:00Z',
    },
    {
      id: 'mem-13',
      studentId: 'student-devon',
      conceptId: 'arrays',
      memoryType: 'misconception',
      content:
        'Treated array slice assignment as zero-cost constant time instead of linear element copy.',
      createdAt: '2026-10-11T16:10:00Z',
    },
    {
      id: 'mem-14',
      studentId: 'student-devon',
      conceptId: 'complexity-analysis',
      memoryType: 'assessment',
      content:
        'Classified nested array-scanning loops as O(n) rather than O(n^2) on quiz item #4.',
      createdAt: '2026-10-14T11:20:00Z',
    },
    {
      id: 'mem-15',
      studentId: 'student-maya',
      conceptId: 'recursion',
      memoryType: 'assessment',
      content:
        'Traced recursive binary search and base-case termination cleanly during peer walkthrough.',
      createdAt: '2026-10-13T12:00:00Z',
    },
    {
      id: 'mem-16',
      studentId: 'student-elena',
      conceptId: 'tree-traversal',
      memoryType: 'assessment',
      content:
        'Implemented iterative and recursive inorder tree traversals with accurate time/space analysis.',
      createdAt: '2026-10-14T14:15:00Z',
    },
  ],
};
