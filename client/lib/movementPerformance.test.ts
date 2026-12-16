import { describe, expect, it } from 'vitest';
import { getFilteredRows, summarize, summarizeRules, REGIONS } from './movementPerformance';
const filters={month:'all',plan:'all',vendor:'all',region:'all',direction:'destination' as const};
describe('October–November 2026 POD SLA',()=>{
  it('reconciles all included and excluded movements',()=>{
    const total=summarize(getFilteredRows(filters));
    expect(total).toMatchObject({movements:75,assessed:74,passed:61,breached:13,excluded:1,unassessed:0,missingBpm:33});
    expect(total.compliance).toBeCloseTo(82.4324,3);
  });
  it('assigns records by moved month and reports no unplanned observations',()=>{
    expect(summarize(getFilteredRows({...filters,month:'2026-10'}))).toMatchObject({movements:39,passed:31,breached:8,excluded:0});
    expect(summarize(getFilteredRows({...filters,month:'2026-11'}))).toMatchObject({movements:36,passed:30,breached:5,excluded:1});
    expect(summarize(getFilteredRows({...filters,plan:'Unplanned'})).compliance).toBeNull();
  });
  it('shows all eight targets, including empty SLA groups',()=>{
    const rules=summarizeRules(getFilteredRows(filters));
    expect(rules.map(r=>r.targetHours)).toEqual([24,40,54,72,16,24,30,40]);
    expect(rules.map(r=>r.breached)).toEqual([12,0,1,0,0,0,0,0]);
    expect(rules.slice(4).every(r=>r.compliance===null)).toBe(true);
  });
  it('reconciles regional movements in either direction',()=>{
    expect(REGIONS.map(region=>summarize(getFilteredRows({...filters,region})).movements)).toEqual([36,10,23,4,2]);
    expect(REGIONS.map(region=>summarize(getFilteredRows({...filters,region,direction:'origin'})).movements)).toEqual([34,11,25,5,0]);
  });
});
