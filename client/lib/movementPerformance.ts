import { POD_GROUPS, SLA_RULES } from '../data/movementPerformance2026.ts';
export type PodGroup = typeof POD_GROUPS[number];
export const REGIONS = ['Central','East','West','South','North'] as const;
export const MONTHS = ['2026-10','2026-11'] as const;
export const MONTH_LABEL: Record<string,string> = {'2026-10':'October 2026','2026-11':'November 2026'};
export type RegionDirection = 'destination' | 'origin';
export const EMPTY_TOTALS = {movements:0,passed:0,breached:0,excluded:0,pending:0,approvedExcluded:0,actualHours:0,excessHours:0,distanceKm:0,missingBpm:0};
export function summarize(rows: PodGroup[]) {
  const s = rows.reduce((sum,row)=>{ for(const key of Object.keys(EMPTY_TOTALS) as (keyof typeof EMPTY_TOTALS)[]) sum[key]+=row[key]; return sum; }, {...EMPTY_TOTALS});
  const assessed=s.passed+s.breached;
  return {...s, assessed, included:assessed+s.pending, compliance:assessed?s.passed/assessed*100:null, averageHours:assessed?s.actualHours/assessed:null};
}
export function summarizeRules(rows: PodGroup[]) {
  return SLA_RULES.map(rule=>({...rule,...summarize(rows.filter(row=>row.plan===rule.plan && row.band===rule.band))}));
}
export function getFilteredRows(filters:{month:string;plan:string;vendor:string;region:string;direction:RegionDirection}) {
  return POD_GROUPS.filter(row=>(filters.month==='all'||row.month===filters.month)&&(filters.plan==='all'||row.plan===filters.plan)&&(filters.vendor==='all'||row.vendor===filters.vendor)&&(filters.region==='all'||row[filters.direction]===filters.region));
}
