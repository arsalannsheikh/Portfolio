export type LaneId = 'acquire' | 'retain';

export type ProjectStatus = 'live' | 'in-progress' | 'prototype' | 'todo';

export interface PipelineModule {
  id: string;
  lane: LaneId;
  stageCode: string;
  title: string;
  status: ProjectStatus;
  statusLabel: string;
  summary: string;
  isTodo?: boolean;
  stack: string[];
  safeguards?: string[];
  demoUrl?: string;
  demoNote?: string;
  metrics: {
    label: string;
    value: string;
    isTodo?: boolean;
  }[];
  knownGaps?: string[];
  mediaFallbackTodo: string;
}

export interface SanitizedCaseStudy {
  id: string;
  title: string;
  ownershipNote: string;
  summaryTodo: string;
  flowDiagramTodo: string;
}

export interface LabItem {
  id: string;
  title: string;
  logicSummary: string;
  detailsTodo: string;
}

export interface ArchiveItem {
  id: string;
  title: string;
  category: string;
  summaryTodo: string;
}

export const SITE_META = {
  owner: 'Arsalan Sheikh',
  role: 'GTM Engineer',
  heroTitles: [
    'GTM Engineer.',
    'Revenue Operations.',
    'CRM Automation.',
  ] as const,
  domainPlaceholder: 'arsalansheikh.com',
  domainNote: 'Placeholder domain — confirm spelling and availability before launch.',
  subdomains: {
    qualifier: 'https://qualifier.arsalansheikh.com',
    adoption: 'https://adoption.arsalansheikh.com',
  },
} as const;

export const FONT_PAIRING = {
  sans: {
    family: 'Instrument Sans Variable',
    package: '@fontsource-variable/instrument-sans',
    weights: '400–700',
    reason:
      'Engineered neo-grotesque geometry with tight display tracking for titles and clear legibility at body scale, without generic SaaS defaults.',
  },
  mono: {
    family: 'JetBrains Mono Variable',
    package: '@fontsource-variable/jetbrains-mono',
    weights: '100–800',
    reason:
      'Tall x-height, slashed zeros, and distinct punctuation tailored for pipeline trace readouts, JSON payloads, and rule thresholds.',
  },
} as const;

export const PIPELINE_MODULES: PipelineModule[] = [
  {
    id: 'gtm-lead-qualifier',
    lane: 'acquire',
    stageCode: 'ACQ-01',
    title: 'GTM Lead Qualifier',
    status: 'live',
    statusLabel: 'Live',
    summary:
      'Scores companies against published criteria across Outbound, ABM, and RevOps service lines; only 2/2 counts as a fit. Matches route to HubSpot with a Slack alert.',
    stack: [
      'n8n (Docker)',
      'Oracle VM',
      'Cloudflare Tunnel',
      'Clay',
      'Google Sheets',
      'HubSpot',
      'Slack',
      'Groq',
      'Cloudflare Static HTML',
    ],
    safeguards: [
      'Free email domains blocked',
      'Threshold boundary values routed to human review',
      'LLM failures never alter deterministic score',
      'Row marked Imported only after HubSpot accepts it',
    ],
    demoUrl: SITE_META.subdomains.qualifier,
    demoNote: 'Demo mode scores in the browser and never calls n8n.',
    metrics: [
      { label: 'Nodes', value: '14-node qualifier' },
      { label: 'Workflows', value: '3 workflows' },
      { label: 'Tests', value: '9 test cases' },
      { label: 'Batch', value: '~100 companies (Clay)' },
    ],
    knownGaps: [
      'Webhook open with no rate limit (accepted for demo)',
      'CORS headers unconfirmed',
      'Sample data uses real company names with AI-estimated numbers (labelled as estimates)',
      'Duplicate Clay write issue',
    ],
    mediaFallbackTodo: 'TODO: Add 3 screenshots and compressed clip (< 25 MB).',
  },
  {
    id: 'outbound-engine',
    lane: 'acquire',
    stageCode: 'ACQ-02',
    title: 'Outbound Engine',
    status: 'in-progress',
    statusLabel: 'In progress',
    isTodo: true,
    summary:
      'TODO: Add one-line public description and confirm which system details can be shared publicly.',
    stack: ['TODO: Confirm public stack'],
    metrics: [{ label: 'Status', value: 'In progress (placeholder module)' }],
    mediaFallbackTodo: 'TODO: Add screenshots/clip once public scope is confirmed.',
  },
  {
    id: 'adoption-expansion-engine',
    lane: 'retain',
    stageCode: 'RET-01',
    title: 'Adoption and Expansion Engine',
    status: 'prototype',
    statusLabel: 'Unofficial prototype',
    summary:
      'Picks the next best action per customer account from usage data. A rule engine scores health, an AI second opinion passes strict schema validation (valid JSON, known action, numbers grounded in input data, up to two retries), and disagreements route to a person.',
    stack: [
      'Python',
      'Streamlit',
      'SQLite',
      'n8n',
      'Groq',
      'Docker (Oracle VM)',
      'Cloudflare Tunnel',
    ],
    safeguards: [
      'Public demo is read-only on synthetic data (full version sits behind login)',
      'Validator enforces valid JSON, known action enum, and grounded numbers only',
      'Up to 2 validator retries; rule/AI disagreements route to human review',
      'Footer states unofficial prototype; results labelled simulated',
    ],
    demoUrl: SITE_META.subdomains.adoption,
    demoNote: 'Public, read-only demo on synthetic data.',
    metrics: [
      {
        label: 'Eval tab metrics',
        value: 'TODO: Copy verified metrics from the Eval tab',
        isTodo: true,
      },
    ],
    mediaFallbackTodo: 'TODO: Add 3 screenshots and compressed clip (< 25 MB).',
  },
];

export const PRODUCTION_WORK: SanitizedCaseStudy[] = [
  {
    id: 'account-assignment-automation',
    title: 'Account Assignment Automation',
    ownershipNote: 'Template version only: invented data, architecture flow, and owned scope. No employer names, real numbers, or screenshots.',
    summaryTodo: 'TODO: Add sanitized problem, routing logic, and owned architecture copy.',
    flowDiagramTodo: 'TODO: Add sanitized step-by-step flow diagram in Step 4.',
  },
  {
    id: 'bob-hub',
    title: 'BoB Hub',
    ownershipNote: 'Centralized book-of-business and process architecture (template version only).',
    summaryTodo: 'TODO: Add sanitized system boundaries, data model, and owned scope.',
    flowDiagramTodo: 'TODO: Add sanitized step-by-step flow diagram in Step 4.',
  },
  {
    id: 'large-scale-audit-automation',
    title: 'Large-Scale Audit Automation',
    ownershipNote: 'Template version only: invented sample records, validation rules, and owned scope.',
    summaryTodo: 'TODO: Add sanitized audit triggers, error handling, and owned scope.',
    flowDiagramTodo: 'TODO: Add sanitized step-by-step flow diagram in Step 4.',
  },
];

export const LAB_ITEMS: LabItem[] = [
  {
    id: 'resume-automation',
    title: 'Resume Automation',
    logicSummary:
      'Same find, rank, generate logic applied to job search — finding and ranking roles, then generating a tailored CV via a dashboard.',
    detailsTodo: 'TODO: Add stack, dashboard screenshots, and public link/details.',
  },
];

export const ARCHIVE_ITEMS: ArchiveItem[] = [
  {
    id: 'google-nmi-program',
    title: 'Google NMI Program',
    category: 'Earlier work',
    summaryTodo: 'TODO: Add brief verified summary and any public artifact link.',
  },
  {
    id: 'imis-alumni-event',
    title: 'IMIS Alumni Event',
    category: 'Earlier work',
    summaryTodo: 'TODO: Add brief verified summary and any public artifact link.',
  },
  {
    id: 'branding-and-design',
    title: 'Branding and Design',
    category: 'Earlier work',
    summaryTodo: 'TODO: Add brief verified summary and selected visuals if applicable.',
  },
  {
    id: 'brand-audit',
    title: 'Brand Audit',
    category: 'Earlier work',
    summaryTodo: 'TODO: Add brief verified summary and audit scope.',
  },
];

export const DASHBOARD_FOUNDATION = {
  views: ['Hiring Manager', 'Engineer'] as const,
  sections: [
    'Skills & Revenue Systems Focus',
    'Tool Matrix (TODO: confirm verified tool list)',
    'Pipeline & Production Projects Summary',
    'Experience Timeline (TODO: confirm timeline dates and entries)',
  ],
} as const;
