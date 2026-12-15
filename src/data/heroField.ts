export interface BurstSignalTag {
  id: string;
  label: string;
  angleDeg: number;
  distancePx: number;
}

export interface AmbientSignalTerm {
  id: string;
  label: string;
  icon: 'pulse' | 'chip' | 'target' | 'bolt' | 'layers' | 'spark' | 'clock' | 'db';
}

export const AMBIENT_DRIFT_TERMS: AmbientSignalTerm[] = [
  { id: 'signal-detection', label: 'Signal Detection', icon: 'pulse' },
  { id: 'deterministic-agents', label: 'Deterministic Agents', icon: 'chip' },
  { id: 'icp-fit', label: 'ICP Fit Models', icon: 'target' },
  { id: 'playbook-orch', label: 'Playbook Orchestration', icon: 'layers' },
  { id: 'auto-enrich', label: 'Auto-Enrichment', icon: 'spark' },
  { id: 'intent-scoring', label: 'Intent Scoring', icon: 'target' },
  { id: 'realtime-triggers', label: 'Real-Time Triggers', icon: 'bolt' },
  { id: 'buying-windows', label: 'Buying Windows', icon: 'clock' },
  { id: 'crm-hygiene', label: 'CRM Hygiene', icon: 'db' },
  { id: 'clicks', label: 'clicks', icon: 'pulse' },
  { id: 'watch', label: 'watch', icon: 'pulse' },
  { id: 'pricing-visit', label: 'pricing_visit', icon: 'bolt' },
  { id: 'usage-drop', label: 'usage_drop', icon: 'bolt' },
  { id: 'mql-fit', label: 'mql_fit 2/2', icon: 'chip' },
  { id: 'crm-sync', label: 'crm_sync', icon: 'db' },
  { id: 'seat-spike', label: 'seat_spike', icon: 'spark' },
  { id: 'renewal-risk', label: 'renewal_risk', icon: 'clock' },
  { id: 'owner-handover', label: 'owner_handover', icon: 'layers' },
];

export const BURST_SIGNAL_TAGS: BurstSignalTag[] = [
  { id: 'b-signal', label: 'Signal Detection', angleDeg: -158, distancePx: 210 },
  { id: 'b-agents', label: 'Deterministic Agents', angleDeg: -124, distancePx: 215 },
  { id: 'b-icp', label: 'ICP Fit Models', angleDeg: -82, distancePx: 205 },
  { id: 'b-triggers', label: 'Real-Time Triggers', angleDeg: -36, distancePx: 215 },
  { id: 'b-intent', label: 'Intent Scoring', angleDeg: 14, distancePx: 210 },
  { id: 'b-enrich', label: 'Auto-Enrichment', angleDeg: 52, distancePx: 198 },
  { id: 'b-crm', label: 'CRM Hygiene', angleDeg: 118, distancePx: 202 },
  { id: 'b-mql', label: 'mql_fit 2/2', angleDeg: 152, distancePx: 206 },
  { id: 'b-clicks', label: 'clicks · watch', angleDeg: -18, distancePx: 225 },
  { id: 'b-windows', label: 'Buying Windows', angleDeg: 86, distancePx: 212 },
];
