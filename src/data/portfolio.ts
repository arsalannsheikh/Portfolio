export type GtmDiscipline = 'all' | 'marketing' | 'sales' | 'revenue';

export type ProjectStatus = 'live' | 'in-progress' | 'prototype' | 'template';

export interface WorkflowNodeItem {
  id: string;
  label: string;
  tech: string;
  detail: string;
}

export interface ProjectTradeOff {
  title: string;
  detail: string;
  givesUp: string;
}

export interface ProjectDocuments {
  liveApp?: string;
  github?: string;
  prd?: string;
  walkthroughVideo?: string;
}

export interface PipelineModule {
  id: string;
  title: string;
  categoryTags: string[];
  disciplines: Exclude<GtmDiscipline, 'all'>[];
  status: ProjectStatus;
  statusLabel: string;
  summary: string;
  problem: string;
  approach: string;
  result: string;
  businessValue: string[];
  tradeOffs: ProjectTradeOff[];
  workflowNodes: WorkflowNodeItem[];
  stack: string[];
  safeguards: string[];
  demoUrl?: string;
  demoNote?: string;
  documents: ProjectDocuments;
  metrics: {
    label: string;
    value: string;
  }[];
}

export interface DashboardMetricCard {
  id: string;
  category: string;
  stats: {
    value: string;
    label: string;
    targetSectionId?: string;
  }[];
}

export type GtmStageMode = 'scatter' | 'triage' | 'blueprint' | 'rollout' | 'metrics';

export interface GtmProcessStep {
  id: string;
  stepNumber: string;
  label: string;
  headline: string;
  summary: string;
  mode: GtmStageMode;
  focusStat?: {
    kept: string;
    total: string;
    caption: string;
  };
  signals: {
    id: string;
    source: string;
    text: string;
    outcome: string;
    metricDelta?: string;
    kept?: boolean;
    xPct: number;
    yPct: number;
    rotateDeg: number;
  }[];
  blueprintChecks?: {
    label: string;
    detail: string;
    status: string;
  }[];
}

export interface LabItem {
  id: string;
  title: string;
  stage: string;
  logicSummary: string;
  focusAreas: string[];
}

export interface CreativeItem {
  id: string;
  title: string;
  category: string;
  medium: string;
  summary: string;
  palettePreview: [string, string, string];
}

export interface SkillToolItem {
  id: string;
  name: string;
  domain: string;
  level: 'Core' | 'Strong' | 'Applied';
  levelScore: number;
  note: string;
}

export interface CertificateItem {
  id: string;
  title: string;
  focus: string;
  statusNote: string;
  highlights: string[];
}

export const SITE_META = {
  owner: 'Arsalan Sheikh',
  brandMark: 'Arsal',
  role: 'GTM Engineer',
  subdomains: {
    qualifier: 'https://qualifier.arsalansheikh.com',
    adoption: 'https://adoption.arsalansheikh.com',
  },
} as const;

export const ABOUT_DASHBOARD_CARDS: DashboardMetricCard[] = [
  {
    id: 'career',
    category: 'Career',
    stats: [
      { value: '3+', label: 'Years of Experience', targetSectionId: 'work' },
      { value: '7+', label: 'Products Shipped', targetSectionId: 'work' },
      { value: '3', label: 'Industries Covered', targetSectionId: 'creative' },
    ],
  },
  {
    id: 'systems-delivery',
    category: 'Systems & Delivery',
    stats: [
      { value: '2', label: 'Live Public Apps', targetSectionId: 'work' },
      { value: '6', label: 'GTM Systems Built', targetSectionId: 'work' },
      { value: '2/2', label: 'Rule-Gated AI Checks', targetSectionId: 'pipeline' },
    ],
  },
];

export const GTM_DISCIPLINE_TABS: {
  id: GtmDiscipline;
  label: string;
  summary: string;
}[] = [
  {
    id: 'all',
    label: 'All GTM',
    summary:
      'Marketing Ops, Sales Ops, and Revenue Ops connected into one deterministic signal pipeline with strict AI guardrails.',
  },
  {
    id: 'marketing',
    label: 'Marketing Ops',
    summary:
      'Market research, ICP segmentation, Mailchimp campaign automation, upstream free-email blocking, and Clay enrichment.',
  },
  {
    id: 'sales',
    label: 'Sales Ops',
    summary:
      'Deterministic 2/2 fit scoring, CRM write gating, Slack routing alerts, and clean New Business to Account Management handovers.',
  },
  {
    id: 'revenue',
    label: 'Revenue Ops',
    summary:
      'Usage health scoring, schema-validated AI second opinions, book-of-business hubs, and large-scale CRM integrity audits.',
  },
];

export const GTM_PROCESS_STEPS: GtmProcessStep[] = [
  {
    id: 'capture',
    stepNumber: '01',
    label: 'Capture',
    headline: 'Signals arrive from forms, Clay batches, and product usage.',
    summary:
      'Raw inbound signups, pricing visits, and account telemetry enter one intake layer before anything touches the CRM.',
    mode: 'scatter',
    signals: [
      {
        id: 'cap-1',
        source: 'Inbound Form',
        text: 'ops@gmail.com signed up on demo page.',
        outcome: 'Free email blocked upstream',
        xPct: 16,
        yPct: 24,
        rotateDeg: -2.5,
      },
      {
        id: 'cap-2',
        source: 'Clay Batch',
        text: '~100 target companies queued for fit check.',
        outcome: 'Enriched & queued',
        kept: true,
        xPct: 50,
        yPct: 17,
        rotateDeg: 1.5,
      },
      {
        id: 'cap-3',
        source: 'Usage Telemetry',
        text: 'Account usage dropped 24% week over week.',
        outcome: 'Sent to health engine',
        kept: true,
        xPct: 79,
        yPct: 35,
        rotateDeg: -1.5,
      },
      {
        id: 'cap-4',
        source: 'Pricing Signal',
        text: 'Three visits to enterprise tier in 48 hours.',
        outcome: 'Flagged for scoring',
        kept: true,
        xPct: 27,
        yPct: 68,
        rotateDeg: 2,
      },
      {
        id: 'cap-5',
        source: 'CRM Input',
        text: 'Company record missing employee count field.',
        outcome: 'Needs more info',
        xPct: 68,
        yPct: 71,
        rotateDeg: -1.8,
      },
    ],
  },
  {
    id: 'qualify',
    stepNumber: '02',
    label: 'Qualify',
    headline: 'Cut the noise. Only strict 2/2 matches move forward.',
    summary:
      'Deterministic criteria across Outbound, ABM, and RevOps filter out incomplete or consumer-domain leads before AI runs.',
    mode: 'triage',
    focusStat: {
      kept: '2',
      total: '5',
      caption: 'inputs clear upstream hygiene & threshold rules',
    },
    signals: [
      {
        id: 'qual-1',
        source: 'Rule Engine',
        text: 'Outbound + RevOps criteria both cleared (2/2).',
        outcome: 'Matched -> Ready for CRM',
        kept: true,
        xPct: 18,
        yPct: 26,
        rotateDeg: -1.4,
      },
      {
        id: 'qual-2',
        source: 'Boundary Check',
        text: 'Metric lands exactly on the scoring threshold.',
        outcome: 'Held for human review',
        kept: true,
        xPct: 82,
        yPct: 32,
        rotateDeg: 1.6,
      },
      {
        id: 'qual-3',
        source: 'Field Guardrail',
        text: 'Missing required employee count or industry.',
        outcome: 'Needs more info',
        xPct: 20,
        yPct: 70,
        rotateDeg: 1.2,
      },
      {
        id: 'qual-4',
        source: 'LLM Guardrail',
        text: 'Groq summary request timed out during run.',
        outcome: 'Deterministic score unchanged',
        xPct: 80,
        yPct: 72,
        rotateDeg: -1.8,
      },
    ],
  },
  {
    id: 'validate',
    stepNumber: '03',
    label: 'Validate',
    headline: 'Rules score first; AI checks pass strict schema & grounding.',
    summary:
      'Every AI second opinion passes JSON validation, approved action enums, and SQLite numeric grounding within 2 retries.',
    mode: 'blueprint',
    signals: [
      {
        id: 'val-1',
        source: 'Schema Check',
        text: 'Valid JSON & approved action enum only.',
        outcome: 'Gate 1 passed',
        kept: true,
        xPct: 14,
        yPct: 26,
        rotateDeg: -1.5,
      },
      {
        id: 'val-2',
        source: 'Grounding Guard',
        text: 'Cited metrics verified against SQLite input row.',
        outcome: 'Zero ungrounded numbers',
        kept: true,
        xPct: 86,
        yPct: 26,
        rotateDeg: 1.5,
      },
      {
        id: 'val-3',
        source: 'Disagreement',
        text: 'Rule says Watch while AI suggests Expansion.',
        outcome: 'Routed to person',
        kept: true,
        xPct: 84,
        yPct: 72,
        rotateDeg: -1.2,
      },
    ],
    blueprintChecks: [
      { label: 'Deterministic Score', detail: 'Rule table evaluates usage, seats & fit criteria', status: 'Primary decision' },
      { label: 'Groq Second Opinion', detail: 'Bounded retry loop (max 2 retries on malformed output)', status: 'Schema checked' },
      { label: 'Number Grounding', detail: 'Rejects any percentage or count missing from input row', status: 'Zero hallucination' },
    ],
  },
  {
    id: 'route',
    stepNumber: '04',
    label: 'Route',
    headline: 'Atomic handoffs across HubSpot, Slack, and territory queues.',
    summary:
      'Rows mark Imported only after CRM acceptance, owners receive structured context, and New Business hands cleanly to AM.',
    mode: 'rollout',
    signals: [
      {
        id: 'rt-1',
        source: 'HubSpot Commit',
        text: 'Company & contact upsert accepted by CRM.',
        outcome: 'Marked Imported on accept',
        kept: true,
        xPct: 14,
        yPct: 28,
        rotateDeg: -1.2,
      },
      {
        id: 'rt-2',
        source: 'Slack Routing',
        text: 'Matched service lines + fit rationale posted live.',
        outcome: 'Owner notified',
        kept: true,
        xPct: 86,
        yPct: 30,
        rotateDeg: 1.4,
      },
      {
        id: 'rt-3',
        source: 'NB -> AM Handover',
        text: 'Closed-won context & territory tags mapped cleanly.',
        outcome: 'Zero orphan accounts',
        kept: true,
        xPct: 84,
        yPct: 74,
        rotateDeg: -1.2,
      },
    ],
    blueprintChecks: [
      { label: 'HubSpot Upsert', detail: 'Accepted by CRM before sheet state updates to Imported', status: 'Committed' },
      { label: 'Slack Alerting', detail: 'Matched 2/2 lines + rule breakdown dispatched to channel', status: 'Delivered' },
      { label: 'Handover Queue', detail: 'Account Handover rules sync owner & lifecycle stage', status: 'Synced' },
    ],
  },
  {
    id: 'measure',
    stepNumber: '05',
    label: 'Measure',
    headline: 'Every run logs test verdicts, retries, and honest boundaries.',
    summary:
      'Verified automated test suites, read-only public simulations, and transparent gap notes keep stakeholders trusting the data.',
    mode: 'metrics',
    signals: [
      {
        id: 'ms-1',
        source: 'Qualifier Suite',
        text: '14 nodes across 3 connected n8n workflows.',
        outcome: 'Passed',
        metricDelta: '9 / 9 test cases',
        kept: true,
        xPct: 14,
        yPct: 25,
        rotateDeg: -1.0,
      },
      {
        id: 'ms-2',
        source: 'Adoption Engine',
        text: 'Validator bounds retries and escalates splits.',
        outcome: 'Verified',
        metricDelta: 'Max 2 retries',
        kept: true,
        xPct: 86,
        yPct: 28,
        rotateDeg: 1.2,
      },
      {
        id: 'ms-3',
        source: 'Transparency',
        text: 'Known gaps (open demo webhook & Clay dedupe) logged.',
        outcome: 'Documented',
        metricDelta: '0 hidden issues',
        kept: true,
        xPct: 84,
        yPct: 72,
        rotateDeg: -1.0,
      },
    ],
    blueprintChecks: [
      { label: '14 Qualifier Nodes', detail: 'Deterministic gating across 3 production n8n workflows', status: '9/9 passing' },
      { label: 'Synthetic Safety', detail: 'Public Adoption prototype stays strictly read-only', status: 'Simulated label' },
      { label: 'Human Escalation', detail: 'Boundary ties & rule/AI splits route straight to a person', status: 'Audited' },
    ],
  },
];

export const PIPELINE_MODULES: PipelineModule[] = [
  {
    id: 'gtm-lead-qualifier',
    title: 'GTM Lead Qualifier',
    categoryTags: ['GTM ENGINEERING · INBOUND', 'RULES BEFORE LLM'],
    disciplines: ['marketing', 'sales'],
    status: 'live',
    statusLabel: 'Live App',
    summary:
      'Scores incoming leads and ~100-company Clay batches against published criteria across Outbound, ABM, and RevOps; only 2/2 counts as fit.',
    problem:
      'Inbound forms mixed free consumer emails, incomplete company rows, and unranked enrichment batches—causing reps to waste triage effort or sync broken records into HubSpot.',
    approach:
      'Built a 14-node deterministic scoring core across 3 n8n workflows: block free domains upstream, hold missing fields as Needs more info, enforce 2/2 multi-line fit rules (boundary ties hold for human review), and only run Groq for non-scoring context summaries.',
    result:
      'Automated intake from Clay (~100-company batches) and forms through 9 verified test cases, marking sheet rows Imported strictly after HubSpot confirms acceptance and routing matched breakdowns to Slack.',
    businessValue: [
      'Free consumer domains are blocked before reaching sales queues.',
      'Boundary cases on exact numeric thresholds route cleanly to human review.',
      'AI timeouts or malformed summaries never corrupt the deterministic fit score.',
    ],
    tradeOffs: [
      {
        title: 'Rules decide fit, never the LLM',
        detail: 'Deterministic thresholds keep scoring reproducible across batches.',
        givesUp: 'Ambiguous edge rows pause as "Needs more info" or hold for human review.',
      },
      {
        title: 'Commit-verified state sync',
        detail: 'Sheets only mark Imported after HubSpot confirms record creation.',
        givesUp: 'Requires Clay dedupe discipline (noted transparently as an open hardening task).',
      },
    ],
    workflowNodes: [
      { id: 'n1', label: 'Intake & Domain Gate', tech: 'Forms / Clay', detail: 'Blocks free email domains upstream and checks required firmographics.' },
      { id: 'n2', label: '2/2 Deterministic Scorer', tech: 'n8n Rules', detail: 'Evaluates Outbound, ABM, and RevOps rules; holds exact ties.' },
      { id: 'n3', label: 'Bounded Context Summary', tech: 'Groq LLM', detail: 'Drafts crisp SDR context without touching fit status.' },
      { id: 'n4', label: 'CRM Commit & Alert', tech: 'HubSpot + Slack', detail: 'Upserts company/contact, updates Imported flag, posts Slack card.' },
    ],
    stack: ['n8n (Docker)', 'Oracle VM', 'Cloudflare Tunnel', 'Clay', 'Google Sheets', 'HubSpot', 'Slack', 'Groq'],
    safeguards: [
      'Free email domains blocked upstream',
      'Exact threshold ties route to human review',
      'AI failures never alter the deterministic score',
      'Marked Imported only after HubSpot accepts it',
    ],
    demoUrl: SITE_META.subdomains.qualifier,
    demoNote: 'Demo mode runs rule logic in the browser and never calls live n8n webhooks.',
    documents: {
      liveApp: SITE_META.subdomains.qualifier,
    },
    metrics: [
      { label: 'Nodes', value: '14-node core' },
      { label: 'Workflows', value: '3 connected' },
      { label: 'Tests', value: '9 test cases' },
      { label: 'Batch', value: '~100 companies' },
    ],
  },
  {
    id: 'adoption-expansion-engine',
    title: 'Adoption and Expansion Engine',
    categoryTags: ['REVENUE OPS · HEALTH', 'SCHEMA-VALIDATED AI'],
    disciplines: ['revenue', 'sales'],
    status: 'prototype',
    statusLabel: 'Live Prototype',
    summary:
      'Evaluates account health from usage telemetry with deterministic rules, runs a schema-checked Groq second opinion, and escalates disagreements.',
    problem:
      'CSM and AM teams often miss early usage drops or expansion readiness—and raw LLM summaries risk inventing growth metrics not present in product telemetry.',
    approach:
      'Combined SQLite telemetry ingestion and deterministic rule scoring in Python/Streamlit with a bounded n8n + Groq second-opinion validator that verifies JSON schema, approved action enums, and exact number grounding (max 2 retries).',
    result:
      'Delivered an interactive read-only prototype on synthetic telemetry where every rule-vs-AI disagreement automatically routes into a structured human review queue.',
    businessValue: [
      'All public simulations operate read-only on synthetic usage telemetry.',
      'Validator rejects ungrounded metrics and unapproved next-best actions.',
      'Disagreements between rules and AI escalate transparently to a person.',
    ],
    tradeOffs: [
      {
        title: 'Strict numeric grounding guard',
        detail: 'Every metric cited by the AI must exist verbatim in the input SQLite row.',
        givesUp: 'Caps retries at 2; malformed outputs fall back cleanly to deterministic state.',
      },
      {
        title: 'Honest simulation boundary',
        detail: 'Results display clearly labelled simulated markers over synthetic accounts.',
        givesUp: 'Direct production telemetry write-backs require production auth hardening.',
      },
    ],
    workflowNodes: [
      { id: 'a1', label: 'Usage Telemetry Read', tech: 'SQLite / Python', detail: 'Loads seat trend, feature depth, and adoption baseline.' },
      { id: 'a2', label: 'Health Rule Engine', tech: 'Python Scorer', detail: 'Outputs deterministic tier: Healthy, Watch, At-Risk, or Expand.' },
      { id: 'a3', label: 'AI Schema Validator', tech: 'n8n + Groq', detail: 'Verifies JSON syntax, enum action, and grounded figures (<= 2 retries).' },
      { id: 'a4', label: 'Human Review Queue', tech: 'Streamlit UI', detail: 'Surfaces any rule vs. AI split for CSM verification.' },
    ],
    stack: ['Python', 'Streamlit', 'SQLite', 'n8n', 'Groq', 'Docker', 'Cloudflare Tunnel'],
    safeguards: [
      'Read-only public prototype on synthetic data',
      'Max 2 validator retries on schema failure',
      'Rule vs. AI splits escalate to a human reviewer',
    ],
    demoUrl: SITE_META.subdomains.adoption,
    demoNote: 'Public read-only demo powered by synthetic usage data.',
    documents: {
      liveApp: SITE_META.subdomains.adoption,
    },
    metrics: [
      { label: 'Mode', value: 'Read-only synthetic' },
      { label: 'Retries', value: 'Max 2 capped' },
    ],
  },
  {
    id: 'account-handover-automation',
    title: 'Account Handover Automation',
    categoryTags: ['SALES -> AM HANDOVER', 'SANITIZED ARCHITECTURE'],
    disciplines: ['sales', 'revenue'],
    status: 'template',
    statusLabel: 'Sanitized architecture',
    summary:
      'Automates the closed-won handover between New Business and Existing Business (Account Management) with deterministic ownership and territory validation.',
    problem:
      'Closed-won handoffs between New Business reps and Account Managers broke when parent-child hierarchies, territories, or kickoff context stayed trapped in private notes.',
    approach:
      'Designed an event-driven ownership and handover rule matrix evaluating segment, region, and account hierarchy to assign AM owners cleanly with structured conflict fallbacks.',
    result:
      'Standardized New Business to Existing Business transition logic into an auditable handover flow with explicit assignment rationales (shown as sanitized architecture).',
    businessValue: [
      'Eliminates orphan post-close accounts between Sales and AM teams.',
      'Preserves full deal context and territory attribution at handover.',
      'Captures assignment exceptions into a dedicated RevOps queue.',
    ],
    tradeOffs: [
      {
        title: 'Explicit exception holding',
        detail: 'Ambiguous parent-child overlaps route to manual review rather than guessing.',
        givesUp: 'Slight pause on complex multi-entity accounts in favor of clean ownership.',
      },
    ],
    workflowNodes: [
      { id: 'h1', label: 'Closed-Won Trigger', tech: 'CRM Deal Stage', detail: 'Captures closed-won transition and New Business deal context.' },
      { id: 'h2', label: 'Territory & Hierarchy Check', tech: 'Routing Matrix', detail: 'Evaluates segment, region, and parent-child account links.' },
      { id: 'h3', label: 'AM Owner Assignment', tech: 'CRM Write Gate', detail: 'Sets Existing Business owner and stamps immutable handover reason.' },
      { id: 'h4', label: 'Kickoff Notification', tech: 'Exception Queue', detail: 'Notifies incoming AM or flags edge conflicts to RevOps.' },
    ],
    stack: ['CRM Rules', 'Territory Matrix', 'Handover Workflows', 'Exception Queue'],
    safeguards: ['Presented as sanitized architecture using invented sample records'],
    documents: {},
    metrics: [
      { label: 'Scope', value: 'NB -> AM handover' },
      { label: 'Format', value: 'Sanitized template' },
    ],
  },
  {
    id: 'bob-hub',
    title: 'BoB Hub',
    categoryTags: ['REVENUE OPS · ARCHITECTURE', 'BOOK OF BUSINESS'],
    disciplines: ['revenue'],
    status: 'template',
    statusLabel: 'Sanitized architecture',
    summary:
      'Unified Book-of-Business and lifecycle hub aligning account state, renewal ownership, and GTM operating definitions without spreadsheet reconciliation.',
    problem:
      'Disconnected spreadsheets and conflicting CRM lifecycle fields left Marketing, Sales, and CS reading different definitions of active ARR and account status.',
    approach:
      'Built a centralized BoB operating model defining lifecycle triggers, shared account health definitions, and cross-functional handoff states.',
    result:
      'Consolidated core account-state logic into a repeatable template architecture ready for cross-team reporting (employer names and internal screenshots omitted).',
    businessValue: [
      'Unifies account lifecycle definitions across Marketing, Sales, and CS.',
      'Removes manual CSV reconciliation for book-of-business reviews.',
      'Surfaces stale or drifting lifecycle states automatically.',
    ],
    tradeOffs: [
      {
        title: 'Strict canonical state schema',
        detail: 'Requires teams to use shared lifecycle enums instead of ad-hoc tags.',
        givesUp: 'Freeform stage flexibility in exchange for clean cross-team reporting.',
      },
    ],
    workflowNodes: [
      { id: 'b1', label: 'Account State Registry', tech: 'CRM Data Model', detail: 'Consolidates owner, segment, and tier into canonical fields.' },
      { id: 'b2', label: 'Lifecycle Transition Gate', tech: 'Stage Rules', detail: 'Validates prerequisites before moving MQL -> SQL -> Customer.' },
      { id: 'b3', label: 'Health & Exception Feed', tech: 'Ops Queue', detail: 'Highlights missing owners, stalled renewals, and mismatched tiers.' },
    ],
    stack: ['Data Model', 'Lifecycle Stages', 'Process Architecture', 'Governance Rules'],
    safeguards: ['Sanitized architecture only; zero employer data exposed'],
    documents: {},
    metrics: [
      { label: 'Focus', value: 'Lifecycle & BoB' },
      { label: 'Format', value: 'Sanitized template' },
    ],
  },
  {
    id: 'crm-scale-audit',
    title: 'CRM Scale Audit',
    categoryTags: ['DATA HYGIENE · REVOPS', 'AUDIT ENGINE'],
    disciplines: ['revenue', 'marketing'],
    status: 'template',
    statusLabel: 'Sanitized architecture',
    summary:
      'High-volume CRM data integrity and anomaly audit engine scanning records against schema rules and outputting clean remediation queues.',
    problem:
      'Large CRM databases quietly accumulate broken associations, conflicting lifecycle stages, and duplicate company records that break attribution and routing.',
    approach:
      'Engineered an automated audit pipeline validating sample account and contact batches against schema, formatting, and association consistency checks.',
    result:
      'Turned ad-hoc database cleanup into a repeatable, categorized remediation queue prioritizing fixes by downstream routing impact.',
    businessValue: [
      'Detects malformed domains, orphan contacts, and stage drift at scale.',
      'Outputs prioritized, safe-to-review remediation batches instead of blind overwrites.',
    ],
    tradeOffs: [
      {
        title: 'Flag-first remediation',
        detail: 'Generates auditable fix queues rather than silently mutating legacy fields.',
        givesUp: 'Zero-touch auto-overwrite on sensitive historical records to preserve safety.',
      },
    ],
    workflowNodes: [
      { id: 'c1', label: 'Schema & Association Scan', tech: 'Audit Rules', detail: 'Checks domain hygiene, required fields, and contact-company links.' },
      { id: 'c2', label: 'Anomaly Classification', tech: 'Rule Engine', detail: 'Tags severity: duplicate, orphan record, or stale stage.' },
      { id: 'c3', label: 'Remediation Queue', tech: 'Clean Export', detail: 'Prepares verified review batches for RevOps sign-off.' },
    ],
    stack: ['Validation Rules', 'Automated Audits', 'Remediation Queue'],
    safeguards: ['Template architecture built from invented sample inputs'],
    documents: {},
    metrics: [
      { label: 'Focus', value: 'CRM integrity' },
      { label: 'Format', value: 'Sanitized template' },
    ],
  },
  {
    id: 'markops-proceedit',
    title: 'MarkOps',
    categoryTags: ['MARKETING OPS · PROCEEDit', 'CAMPAIGN AUTOMATION'],
    disciplines: ['marketing'],
    status: 'live',
    statusLabel: 'Delivered @ Proceedit',
    summary:
      'End-to-end Marketing Ops at Proceedit: ICP research, territory segmentation, and automated email campaign workflows in Mailchimp.',
    problem:
      'Outreach needed tighter targeting across priority markets and structured campaign tracking instead of unsegmented blasts.',
    approach:
      'Conducted primary market research for Proceedit, defined ICP traits and segmented target territories, then built, launched, and tracked multi-step Mailchimp campaigns and automated email workflows.',
    result:
      'Established segmented audience lists aligned with priority territories and automated nurture sequences with clear campaign engagement tracking.',
    businessValue: [
      'Aligned outreach messaging directly to researched ICP pain points per territory.',
      'Replaced manual follow-ups with automated Mailchimp lifecycle workflows.',
      'Enabled repeatable audience segmentation and campaign performance tracking.',
    ],
    tradeOffs: [
      {
        title: 'Segmented smaller sends over mass blasts',
        detail: 'Focused lists on validated territory segments rather than broad generic lists.',
        givesUp: 'Raw send volume in favor of relevance and cleaner audience attribution.',
      },
    ],
    workflowNodes: [
      { id: 'm1', label: 'Market & ICP Research', tech: 'Proceedit ICP', detail: 'Identified ideal customer profiles and structured regional territories.' },
      { id: 'm2', label: 'Audience Segmentation', tech: 'List Architecture', detail: 'Mapped contacts into clean territory and vertical segments.' },
      { id: 'm3', label: 'Automated Workflows', tech: 'Mailchimp', detail: 'Built trigger-based email sequences and campaign launches.' },
      { id: 'm4', label: 'Engagement Tracking', tech: 'Campaign Analytics', detail: 'Monitored opens, clicks, and segment response trends.' },
    ],
    stack: ['Market Research', 'ICP Modeling', 'Territory Segmentation', 'Mailchimp', 'Email Automation'],
    safeguards: ['Only documented Proceedit scope and Mailchimp workflow architecture included'],
    documents: {},
    metrics: [
      { label: 'Partner', value: 'Proceedit' },
      { label: 'Channel', value: 'Mailchimp Ops' },
    ],
  },
  {
    id: 'resume-automation',
    title: 'Resume Automation',
    categoryTags: ['WORKFLOW SYSTEMS · AI', 'TAILORING PIPELINE'],
    disciplines: ['revenue', 'marketing'],
    status: 'in-progress',
    statusLabel: 'Internal workflow',
    summary:
      'Applies find, score, and structured generation pipelines to rank target roles and assemble tailored CV drafts inside an internal dashboard.',
    problem:
      'Tailoring applications accurately without inventing experience takes repetitive copy-paste work across job descriptions and skill matrices.',
    approach:
      'Applied the same deterministic-filter + structured-draft pattern from GTM systems: parse target role criteria, rank fit against verified experience blocks, and output clean CV drafts.',
    result:
      'Streamlined role evaluation and grounded CV assembly inside one unified internal pipeline—while avoiding fabricated metrics or unverified claims.',
    businessValue: [
      'Filters target roles by objective stack and scope fit first.',
      'Reuses strictly verified bullet blocks rather than hallucinated claims.',
    ],
    tradeOffs: [
      {
        title: 'Strict verified-block assembly',
        detail: 'Constrains generated drafts to approved factual experience entries.',
        givesUp: 'Open-ended creative embellishment in favor of 100% factual accuracy.',
      },
    ],
    workflowNodes: [
      { id: 'r1', label: 'Role Signal Intake', tech: 'Job Parser', detail: 'Extracts required stack, GTM scope, and seniority criteria.' },
      { id: 'r2', label: 'Fit Ranking', tech: 'Match Matrix', detail: 'Scores overlap against verified skills and project blocks.' },
      { id: 'r3', label: 'Grounded CV Assembly', tech: 'Dashboard Gen', detail: 'Generates structured resume layout ready for final human review.' },
    ],
    stack: ['Python', 'Structured Ranking', 'Internal Dashboard', 'Prompt Guardrails'],
    safeguards: ['Human final review required before submitting any tailored draft'],
    documents: {},
    metrics: [
      { label: 'Pattern', value: 'Find -> Rank -> Gen' },
      { label: 'Scope', value: 'Internal workflow' },
    ],
  },
];

export const LAB_ITEMS: LabItem[] = [
  {
    id: 'outbound-engine',
    title: 'Outbound Engine',
    stage: 'In progress',
    logicSummary:
      'Signal-triggered account selection, persona enrichment, and compliant outbound routing architecture.',
    focusAreas: ['Signal triggers', 'Persona routing', 'Reply hygiene'],
  },
  {
    id: 'outreach-os',
    title: 'Outreach OS',
    stage: 'In build · Full-stack dashboard',
    logicSummary:
      'Full-stack job & startup outreach dashboard combining role discovery, tailored application generation, startup research, and structured cold emailing.',
    focusAreas: ['Job discovery', 'Tailored CVs', 'Startup research', 'Cold email ops'],
  },
  {
    id: 'social-content-studio',
    title: 'Social Content Studio',
    stage: 'Upcoming · Content Ops',
    logicSummary:
      'Social media content management and creation platform built to ideate, schedule, remix, and track distribution workflows from one hub.',
    focusAreas: ['Content calendar', 'Draft creation', 'Multi-channel scheduling'],
  },
];

export const CREATIVE_ITEMS: CreativeItem[] = [
  {
    id: 'magazine-editorial',
    title: 'Magazine',
    category: 'Editorial & Publication',
    medium: 'Print & digital layout grids, typography hierarchy & visual spreads',
    summary:
      'Designed multi-page magazine layouts combining strong grid discipline, expressive headlines, and balanced editorial pacing.',
    palettePreview: ['#3B82F6', '#22D3EE', '#0F172A'],
  },
  {
    id: 'imis-alumni-event',
    title: 'IMIS: Alumni Event',
    category: 'Event Identity & Outreach',
    medium: 'Event branding, stage visuals, invitations & social collateral',
    summary:
      'Created cohesive event artwork and promotional graphics for the IMIS Alumni gathering across print and digital touchpoints.',
    palettePreview: ['#6366F1', '#38BDF8', '#1E1B4B'],
  },
  {
    id: 'branding-and-design',
    title: 'Branding & Design',
    category: 'Visual Identity Systems',
    medium: 'Logo direction, color tokens, typography pairing & brand kits',
    summary:
      'Crafted identity foundations, digital visual systems, and crisp presentation decks uniting aesthetic craft with clarity.',
    palettePreview: ['#22D3EE', '#34D399', '#0B1324'],
  },
  {
    id: 'google-nmi-program',
    title: 'Google NMI Program',
    category: 'Growth & Brand Strategy',
    medium: 'Campaign concepts, positioning visuals & program deliverables',
    summary:
      'Growth and creative strategy deliverables built through structured campaign audits and visual storytelling.',
    palettePreview: ['#60A5FA', '#34D399', '#0F172A'],
  },
];

export const SKILL_TOOLS: SkillToolItem[] = [
  { id: 'n8n', name: 'n8n', domain: 'Workflow Orchestration', level: 'Core', levelScore: 95, note: 'Multi-workflow webhook orchestration & self-hosted Docker routing' },
  { id: 'hubspot', name: 'HubSpot', domain: 'CRM & Lifecycle', level: 'Core', levelScore: 92, note: 'Upsert pipelines, territory rules & BoB lifecycle governance' },
  { id: 'clay', name: 'Clay', domain: 'Enrichment & Scoring', level: 'Core', levelScore: 90, note: '~100-company batches, waterfall enrichment & fit gating' },
  { id: 'mailchimp', name: 'Mailchimp', domain: 'Campaign Automation', level: 'Core', levelScore: 90, note: 'ICP audience segmentation, automated email workflows & tracking' },
  { id: 'python', name: 'Python', domain: 'Rules & Audit Engines', level: 'Strong', levelScore: 86, note: 'Telemetry scoring rules, schema validators & Streamlit prototypes' },
  { id: 'groq', name: 'Groq / LLMs', domain: 'Guardrailed AI', level: 'Strong', levelScore: 85, note: 'JSON-validated second opinions with strict numeric grounding' },
  { id: 'sqlite', name: 'SQLite', domain: 'Telemetry Storage', level: 'Strong', levelScore: 84, note: 'Lightweight state & customer telemetry persistence' },
  { id: 'slack', name: 'Slack Webhooks', domain: 'Sales Routing', level: 'Core', levelScore: 92, note: 'Structured account breakdown alerts & exception escalations' },
  { id: 'cloudflare', name: 'Cloudflare Workers & Tunnels', domain: 'Edge & Infra', level: 'Applied', levelScore: 82, note: 'Static asset hosting, API rate-limiting & secure tunnel routing' },
  { id: 'react-ts', name: 'TypeScript & React', domain: 'Dashboards & Playables', level: 'Applied', levelScore: 82, note: 'Interactive GTM dashboards, playables & GSAP motion systems' },
];

export const CERTIFICATES: CertificateItem[] = [
  {
    id: 'cert-revops-hubspot',
    title: 'Revenue Operations & CRM Architecture',
    focus: 'HubSpot Lifecycle · Territory Handover · Audit Governance',
    statusNote: 'Credential record ready for verified issuer badge & certificate ID',
    highlights: ['BoB Lifecycle Architecture', 'NB-to-AM Handover Governance', 'Scale Audit Patterns'],
  },
  {
    id: 'cert-n8n-ai',
    title: 'Deterministic GTM Automation & AI Guardrails',
    focus: 'n8n · Groq Schema Validation · Grounded Scoring',
    statusNote: 'Credential record ready for verified issuer badge & certificate ID',
    highlights: ['14-Node Qualifier Core', 'Bounded Retry Validator', 'Commit-Verified CRM Sync'],
  },
  {
    id: 'cert-nmi-marketing',
    title: 'Google NMI Program & MarkOps Strategy',
    focus: 'Market Research · ICP Segmentation · Mailchimp Automation',
    statusNote: 'Credential record ready for verified issuer badge & certificate ID',
    highlights: ['Google NMI Program', 'Proceedit ICP & Territories', 'Mailchimp Campaign Flows'],
  },
  {
    id: 'cert-cloud-edge',
    title: 'Self-Hosted Workflow Infrastructure',
    focus: 'Docker · Oracle VM · Cloudflare Tunnels & Workers',
    statusNote: 'Credential record ready for verified issuer badge & certificate ID',
    highlights: ['Private Webhook Tunnels', 'Worker Asset Routing', 'SQLite Telemetry Store'],
  },
];

export const DASHBOARD_FOUNDATION = {
  views: ['Hiring Manager', 'Engineer'] as const,
  sections: [
    'Skills and Revenue Systems Focus',
    'Tool Matrix',
    'Pipeline and Production Projects',
    'Experience Timeline',
  ],
} as const;
