import { describe, expect, it } from 'vitest';
import { getFilteredRows, summarize, summarizeRules, REGIONS } from './movementPerformance';
const filters={month:'all',plan:'all',vendor:'all',region:'all',direction:'destination' as const};
describe('October–November 2026 POD SLA',()=>{
  it('reconciles all included and excluded movements',()=>{
    const total=summarize(getFilteredRows(filters));
    expect(total).toMatchObject({movements:75,assessed:62,passed:62,breached:0,excluded:13,approvedExcluded:13,pending:0,missingBpm:33});
    expect(total.compliance).toBe(100);
    expect(total.excessHours).toBe(0);
  });
  it('assigns records by moved month and reports no unplanned observations',()=>{
    expect(summarize(getFilteredRows({...filters,month:'2026-10'}))).toMatchObject({movements:39,passed:31,breached:0,excluded:8,approvedExcluded:8,compliance:100});
    expect(summarize(getFilteredRows({...filters,month:'2026-11'}))).toMatchObject({movements:36,passed:31,breached:0,excluded:5,approvedExcluded:5,compliance:100});
    expect(summarize(getFilteredRows({...filters,plan:'Unplanned'})).compliance).toBeNull();
  });
  it('shows all eight targets, including empty SLA groups',()=>{
    const rules=summarizeRules(getFilteredRows(filters));
    expect(rules.map(r=>r.targetHours)).toEqual([24,40,54,72,16,24,30,40]);
    expect(rules.map(r=>r.breached)).toEqual([0,0,0,0,0,0,0,0]);
    expect(rules.map(r=>r.approvedExcluded)).toEqual([12,0,1,0,0,0,0,0]);
    expect(rules.slice(4).every(r=>r.compliance===null)).toBe(true);
  });
  it('reconciles regional movements in either direction',()=>{
    expect(REGIONS.map(region=>summarize(getFilteredRows({...filters,region})).movements)).toEqual([36,10,23,4,2]);
    expect(REGIONS.map(region=>summarize(getFilteredRows({...filters,region,direction:'origin'})).movements)).toEqual([34,11,25,5,0]);
  });
});
