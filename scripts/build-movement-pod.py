"""Generate only aggregate metrics from a Movement POD workbook (no IDs, dates/times, locations or remarks)."""
import argparse, collections, datetime as dt, json, re
from pathlib import Path
import openpyxl

RULES = [("Planned", "0–200 km", 24), ("Planned", ">200–500 km", 40), ("Planned", ">500–1,000 km", 54), ("Planned", ">1,000 km", 72), ("Unplanned", "0–200 km", 16), ("Unplanned", ">200–500 km", 24), ("Unplanned", ">500–1,000 km", 30), ("Unplanned", ">1,000 km", 40)]
BANDS = [r[1] for r in RULES[:4]]
REGIONS = {x.lower():x for x in ["Central", "East", "West", "South", "North"]}
TARGETS = {(kind, band): hours for kind, band, hours in RULES}

def month_of(value):
    if isinstance(value, dt.datetime): return value.strftime('%Y-%m')
    for fmt in ('%d/%m/%Y', '%Y/%m/%d', '%Y-%m-%d'):
        try: return dt.datetime.strptime(str(value).split()[0], fmt).strftime('%Y-%m')
        except (ValueError, IndexError): pass
    raise ValueError(f'Invalid moved date: {value}')

def hours(value):
    if isinstance(value, dt.timedelta): return value.total_seconds()/3600
    if isinstance(value, dt.time): return (value.hour*3600+value.minute*60+value.second+value.microsecond/1e6)/3600
    if isinstance(value, (float,int)) and not isinstance(value,bool): return value*24
    return None

def distance(value):
    m = re.fullmatch(r'(\d+(?:\.\d+)?)(KM|M)?', str(value).upper().strip().replace(' ', '').replace(',', ''))
    if not m: raise ValueError(f'Invalid distance: {value}')
    return float(m[1])/(1000 if m[2]=='M' else 1)

def band_of(km): return BANDS[0 if km<=200 else 1 if km<=500 else 2 if km<=1000 else 3]
def outcome(elapsed, target, excluded, accepted=False):
    if excluded: return 'excluded'
    if elapsed is None or elapsed < 0: return 'pending'
    if elapsed >= target: return 'excluded' if accepted else 'breached'
    return 'passed'

def main():
    parser=argparse.ArgumentParser(); parser.add_argument('workbook'); parser.add_argument('output'); args=parser.parse_args()
    wb=openpyxl.load_workbook(args.workbook, read_only=True, data_only=True); sheet=wb.active; rows=list(sheet.values)
    h={str(x).strip():i for i,x in enumerate(rows[1]) if x is not None}; groups={}; seen=set(); count=0; outside=0
    for r in rows[2:]:
        if not r[h['COWs ID']]: continue
        key=(r[h['COWs ID']], str(r[h['Moved Date/Time']]), str(r[h['From Location']]), str(r[h['To Location']]))
        if key in seen: raise ValueError('Duplicate movement row; validate source before refreshing.')
        seen.add(key)
        month=month_of(r[h['Moved Date/Time']]);
        if month not in ('2026-10','2026-11'): outside+=1; continue
        count+=1
        plan_raw=re.sub(r'[^a-z]','',str(r[h['"Planned"']]).lower()); plan={'planned':'Planned','unplanned':'Unplanned'}.get(plan_raw)
        origin=REGIONS.get(str(r[h['Region from']]).lower().strip()); destination=REGIONS.get(str(r[h['Region to']]).lower().strip())
        if not plan or not origin or not destination: raise ValueError('Unmapped plan type or operational region')
        vendor=str(r[h['Vendor']]).strip().title(); km=distance(r[h['Distance']]); band=band_of(km)
        target=TARGETS[(plan,band)]; status=str(r[h['Include / Exclude ? KPI']]).lower().strip()
        if status not in ('included','excluded'): raise ValueError('Unexpected KPI inclusion value')
        elapsed=hours(r[h['SLA']]); accepted=str(r[h['REGION/COW MANAGEMENT COMMENTS WITH ACCEPT OR REJECT']]).strip().casefold()=='accepted'
        approved_breach=accepted and elapsed is not None and elapsed>=target
        result=outcome(elapsed,target,status=='excluded',accepted)
        k=(month,plan,band,origin,destination,vendor)
        if k not in groups: groups[k]={'month':month,'plan':plan,'band':band,'origin':origin,'destination':destination,'vendor':vendor,'movements':0,'passed':0,'breached':0,'excluded':0,'pending':0,'approvedExcluded':0,'actualHours':0,'excessHours':0,'distanceKm':0,'missingBpm':0}
        g=groups[k];g['movements']+=1;g[result]+=1;g['distanceKm']+=km
        if approved_breach: g['approvedExcluded']+=1
        if result in ('passed','breached'):
            g['actualHours']+=elapsed;g['excessHours']+=max(elapsed-target,0)
        bpm=r[h['Request Date/Time in BPM']]
        if bpm is None or str(bpm).strip().lower() in ('','na','n/a'):g['missingBpm']+=1
    data=sorted(groups.values(),key=lambda g:(g['month'],g['plan'],g['band'],g['origin'],g['destination'],g['vendor']))
    for g in data:
        assert g['movements']==sum(g[x] for x in ('passed','breached','excluded','pending'))
        assert g['approvedExcluded']<=g['excluded']
        for k in ('actualHours','excessHours','distanceKm'):g[k]=round(g[k],6)
    assert count==sum(g['movements'] for g in data)
    rules=[{'plan':p,'band':b,'targetHours':t} for p,b,t in RULES]
    meta={'source':Path(args.workbook).name,'sheet':sheet.title.strip(),'months':['2026-10','2026-11'],'records':count,'outOfPeriod':outside}
    Path(args.output).write_text('// Generated from the POD workbook. Only aggregated metrics are retained.\nexport const SLA_RULES = '+json.dumps(rules,ensure_ascii=False,indent=2)+';\nexport const POD_META = '+json.dumps(meta,ensure_ascii=False,indent=2)+';\nexport const POD_GROUPS = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    for month in (*meta['months'],'ALL'):
        rows=[g for g in data if month=='ALL' or g['month']==month]; print(month,{k:round(sum(g[k] for g in rows),2) for k in ['movements','passed','breached','excluded','approvedExcluded','pending','distanceKm','missingBpm','actualHours','excessHours']})
    assert outcome(24,24,False)=='breached' and outcome(23.999,24,False)=='passed' and outcome(None,24,False)=='pending' and outcome(25,24,True)=='excluded'
    assert outcome(24,24,False,True)=='excluded' and outcome(25,24,False,True)=='excluded' and outcome(23,24,False,True)=='passed' and outcome(None,24,False,True)=='pending'
    assert [band_of(x) for x in (0,200,200.01,500,500.01,1000,1000.01)]==[BANDS[0],BANDS[0],BANDS[1],BANDS[1],BANDS[2],BANDS[2],BANDS[3]]

if __name__=='__main__':main()
