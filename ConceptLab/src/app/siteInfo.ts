import type { PageEntry } from './modules';

/** Text and links shown on the home and About pages. Edit this file to change them. */
export const SITE = {
  name: 'ConceptLab',
  tagline: 'Type a problem. Watch it get solved, one step at a time.',
  description: 'Interactive solvers for algorithms, operating systems, statistics and mathematics, with the real C++ code beside every step.',
  creator: {
    name: 'Sharjeel Memon',
    role: 'Third-year BSCS student at FAST-NU Karachi',
    /** Optional. Leave a link empty to hide it. */
    links: { github: '', linkedin: '', email: 'sharjeelinkchi@gmail.com' },
  },
  creator2: {
    name: 'Sana Munir Alam',
    role: 'Third-year BSCS student at FAST-NU Karachi',
    /** Optional. Leave a link empty to hide it. */
    links: { github: '', linkedin: '', email: 'sanamuniralam25@gmail.com' },
  },
};

/** One line and one accent colour for each subject on the home page. The colour pairs are light and dark. */
export const GROUP_INFO: Readonly<Record<PageEntry['group'], { blurb: string; light: string; dark: string }>> = {
  'Basics': { blurb: 'Stacks, recursion and the ideas everything else builds on.', light: '#0369a1', dark: '#38bdf8' },
  'Data structures': { blurb: 'Lists, trees and hash tables, drawn as they change.', light: '#6d28d9', dark: '#a78bfa' },
  'Searching and sorting': { blurb: 'Compare how many steps each method really takes.', light: '#047857', dark: '#34d399' },
  'Dynamic programming': { blurb: 'Fill the table cell by cell and trace the answer back.', light: '#b45309', dark: '#fbbf24' },
  'Graphs': { blurb: 'Shortest paths, spanning trees and orderings.', light: '#be123c', dark: '#fb7185' },
  'Operating systems': { blurb: 'Scheduling, memory, deadlock and synchronization.', light: '#c2410c', dark: '#fb923c' },
  'Statistics': { blurb: 'From the mean to hypothesis tests and Bayesian networks.', light: '#4338ca', dark: '#818cf8' },
  Practice: { blurb: 'Reorder shuffled code and predict what a program does next.', light: '#b45309', dark: '#fbbf24' },
  'Your own code': { blurb: 'Paste your own algorithm and watch every line run, step by step.', light: '#a21caf', dark: '#e879f9' },
  'Mathematics': { blurb: 'Calculus, multivariable calculus and linear algebra, drawn step by step.', light: '#0e7490', dark: '#22d3ee' },
  Geometry: { blurb: 'Points, lines and polygons: crossings, area, hull and counting, drawn and worked step by step.', light: '#a16207', dark: '#fde047' },
  'AI and machine learning': { blurb: 'Gradient descent, clustering, classifiers and how to score them, on tiny data.', light: '#9d174d', dark: '#f9a8d4' },
  'Theory of Automata': { blurb: 'DFA, NFA, regular expressions, grammars and Turing machines.', light: '#7e22ce', dark: '#d8b4fe' },
  'Digital logic': { blurb: 'Number codes, Boolean simplification, flip-flops and counters.', light: '#9a3412', dark: '#fdba74' },
  'Discrete maths': { blurb: 'Number theory, logic, sets, relations and counting.', light: '#0f766e', dark: '#2dd4bf' },
};
export const accent = (g: PageEntry['group']) => `light-dark(${GROUP_INFO[g].light}, ${GROUP_INFO[g].dark})`;
