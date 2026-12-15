export interface BurstSignalTag {
  id: string;
  label: string;
  angleDeg: number;
  distancePx: number;
}

export const AMBIENT_DRIFT_TERMS: string[] = [
  'clicks',
  'watch',
  'pricing_visit',
  'usage_drop',
  'mql_fit 2/2',
  'crm_sync',
  'seat_spike',
  'renewal_risk',
  'intent_surge',
  'schema_valid',
  'hubspot_upsert',
  'owner_handover',
];

export const BURST_SIGNAL_TAGS: BurstSignalTag[] = [
  { id: 'clicks', label: 'clicks', angleDeg: -154, distancePx: 185 },
  { id: 'watch', label: 'watch', angleDeg: -116, distancePx: 196 },
  { id: 'pricing_visit', label: 'pricing_visit', angleDeg: -72, distancePx: 190 },
  { id: 'usage_drop', label: 'usage_drop', angleDeg: -32, distancePx: 184 },
  { id: 'mql_fit', label: 'mql_fit 2/2', angleDeg: 18, distancePx: 192 },
  { id: 'crm_sync', label: 'crm_sync', angleDeg: 54, distancePx: 178 },
  { id: 'seat_spike', label: 'seat_spike', angleDeg: 122, distancePx: 182 },
  { id: 'renewal_risk', label: 'renewal_risk', angleDeg: 156, distancePx: 186 },
  { id: 'intent_surge', label: 'intent_surge', angleDeg: -92, distancePx: 205 },
  { id: 'owner_route', label: 'owner_handover', angleDeg: 88, distancePx: 194 },
];
