export interface FilmChapter {
  index: number;
  code: string;
  label: string;
  title: string;
  line: string;
  pStart: number;
  pEnd: number;
  boxPos: [number, number, number];
  accentHex: string;
}

export const FILM_CHAPTERS: FilmChapter[] = [
  {
    index: 0,
    code: '00',
    label: 'Opening',
    title: 'Obsidian Signal Core',
    line: 'Before revenue systems act, raw market signals gather in darkness.',
    pStart: 0.0,
    pEnd: 0.42,
    boxPos: [0, 0, 0],
    accentHex: '#A855F7',
  },
  {
    index: 1,
    code: '01',
    label: 'Chapter',
    title: 'Source',
    line: 'Leads come from everywhere.',
    pStart: 0.42,
    pEnd: 0.54,
    boxPos: [3.2, -0.6, -12],
    accentHex: '#3B82F6',
  },
  {
    index: 2,
    code: '02',
    label: 'Chapter',
    title: 'Enrich and Score',
    line: 'Every lead gets context and a score.',
    pStart: 0.54,
    pEnd: 0.68,
    boxPos: [-3.4, -1.5, -24],
    accentHex: '#22D3EE',
  },
  {
    index: 3,
    code: '03',
    label: 'Chapter',
    title: 'Route',
    line: 'New business and existing customers, one system.',
    pStart: 0.68,
    pEnd: 0.78,
    boxPos: [3.4, -2.5, -36],
    accentHex: '#6366F1',
  },
  {
    index: 4,
    code: '04',
    label: 'Chapter',
    title: 'Automate and Validate',
    line: 'Automation moves fast. People review what matters.',
    pStart: 0.78,
    pEnd: 0.9,
    boxPos: [-2.8, -3.5, -48],
    accentHex: '#38BDF8',
  },
  {
    index: 5,
    code: '05',
    label: 'Chapter',
    title: 'Output',
    line: 'Clean CRM records, alerts, and live revenue workflows.',
    pStart: 0.9,
    pEnd: 1.0,
    boxPos: [0, -4.4, -60],
    accentHex: '#34D399',
  },
];

// Authored 3D camera trajectory (CatmullRomCurve3 control points from Opening through Chapters 01-05)
export const CAMERA_PATH_POINTS: [number, number, number][] = [
  [0, 0.15, 7.6],     // p ~ 0.00: Opening wide over obsidian
  [2.1, 0.35, 5.2],   // p ~ 0.14: Pan right closer
  [-1.9, -0.1, 3.6],  // p ~ 0.28: Pan left tighter
  [0, 0.0, -3.5],     // p ~ 0.42: Pass obsidian into tunnel
  [1.8, -0.35, -10.0],// p ~ 0.52: Approach Source station box
  [-2.0, -1.2, -21.5],// p ~ 0.64: Glide by Enrich & Score box
  [2.0, -2.2, -33.5], // p ~ 0.76: Sweep around Route box
  [-1.6, -3.2, -45.5],// p ~ 0.88: Approach Automate & Validate box
  [0.0, -4.1, -55.5], // p ~ 1.00: Settle facing Output box
];

export const LOOKAT_PATH_POINTS: [number, number, number][] = [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
  [0.8, -0.2, -10],
  [3.0, -0.6, -13],
  [-3.2, -1.5, -25],
  [3.2, -2.5, -37],
  [-2.6, -3.5, -49],
  [0, -4.4, -62],
];

export function findChapterIndex(p: number): number {
  for (let i = FILM_CHAPTERS.length - 1; i >= 0; i -= 1) {
    if (p >= FILM_CHAPTERS[i].pStart) {
      return i;
    }
  }
  return 0;
}
