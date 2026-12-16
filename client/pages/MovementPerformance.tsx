import { useMemo, useState } from 'react';
import { ArrowDownToLine, CheckCircle2, Clock3, MapPinned, Route, AlertTriangle, CalendarDays } from 'lucide-react';
import { POD_GROUPS, POD_META } from '../data/movementPerformance2026';
import { SAUDI_PATHS } from '../data/saudiOperationalMap';
import { getFilteredRows, MONTHS, MONTH_LABEL, REGIONS, summarize, summarizeRules, type RegionDirection } from '../lib/movementPerformance';

const num=(n:number, decimals=0)=>n.toLocaleString('en-US',{maximumFractionDigits:decimals,minimumFractionDigits:decimals});
const pct=(v:number|null)=>v===null?'N/A':`${num(v,1)}%`;
const hrs=(v:number|null)=>v===null?'N/A':`${num(v,1)} h`;
const panel='rounded-2xl border border-slate-200 bg-white shadow-sm';
const heading='font-bold text-slate-900 text-base sm:text-lg';
const purple='#4F008C';
const teal='#00A6A6';
const red='#E73960';
const LABELS:Record<string,[number,number]>={North:[165,88],West:[139,258],Central:[278,275],East:[436,285],South:[261,416]};

// Export the displayed aggregates locally; no external service or raw POD data is used.
type MetricSummary=ReturnType<typeof summarize>;
type ChartRow={label:string;stats:MetricSummary};
const download=(blob:Blob,filename:string)=>{
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),30000);
};
const csvCell=(v:string|number)=>'"'+String(v).replace(/"/g,'""')+'"';
const saveCsv=(name:string,header:string[],rows:(string|number)[][])=>{
  download(new Blob(['\uFEFF'+[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),name+'.csv');
};
const excludedLabel=(s:MetricSummary)=>s.approvedExcluded===s.excluded&&s.excluded>0?`${s.excluded} accepted exclusions`:`${s.excluded} excluded`+(s.approvedExcluded?` (${s.approvedExcluded} accepted)`:'');
const metricHeader=['Movements','Assessed','Met','Breached','Excluded','Accepted breach exclusions (of excluded)','Compliance %','Average SLA hours','Excess hours','Distance km'];
const metricValues=(s:MetricSummary)=>
  [s.movements,s.assessed,s.passed,s.breached,s.excluded,s.approvedExcluded,s.compliance===null?'N/A':s.compliance.toFixed(2),s.averageHours===null?'N/A':s.averageHours.toFixed(2),s.excessHours.toFixed(2),s.distanceKm.toFixed(1)];
const drawText=(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,size=16,color='#1e293b',bold=false)=>{
  ctx.font=`${bold?'700':'400'} ${size}px Arial, sans-serif`;ctx.fillStyle=color;ctx.fillText(value,x,y);
};
function saveChart(name:string,title:string,scope:string[],height:number,draw:(ctx:CanvasRenderingContext2D)=>void,width=1000){
  const canvas=document.createElement('canvas');canvas.width=width*2;canvas.height=height*2;
  const ctx=canvas.getContext('2d');if(!ctx){window.alert('Image export is not available in this browser. Use CSV instead.');return;}
  ctx.scale(2,2);ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle=purple;ctx.fillRect(0,0,width,12);
  drawText(ctx,title,32,50,29,purple,true);scope.forEach((line,i)=>drawText(ctx,line,32,77+i*19,14,'#475569'));
  ctx.save();ctx.translate(32,120);draw(ctx);ctx.restore();
  drawText(ctx,'stc COW Management · POD-based SLA performance · Accepted breaches excluded',32,height-18,13,'#64748b');
  canvas.toBlob(blob=>{if(blob)download(blob,name+'.png');else window.alert('Image export failed. Use CSV instead.');},'image/png');
}
function drawRates(ctx:CanvasRenderingContext2D,items:ChartRow[]){
  items.forEach(({label,stats:s},i)=>{
    const y=i*104;drawText(ctx,label,0,y+20,19,'#1e293b',true);ctx.textAlign='right';drawText(ctx,pct(s.compliance),936,y+20,23,purple,true);ctx.textAlign='left';
    const counts=[s.passed,s.breached,s.pending,s.excluded],colors=[teal,red,'#fbbf24','#cbd5e1'];
    ctx.fillStyle='#f1f5f9';ctx.fillRect(0,y+33,936,16);let x=0;
    counts.forEach((n,j)=>{const w=s.movements?936*n/s.movements:0;ctx.fillStyle=colors[j];ctx.fillRect(x,y+33,w,16);x+=w;});
    const parts=[[`${s.movements} movements · ${s.assessed} assessed`,'#475569'],[`${s.passed} met`,teal],[`${s.breached} breached`,red],[excludedLabel(s),'#64748b'],...(s.pending?[[`${s.pending} pending data`,'#a16207']]:[])];
    let tx=0;for(const [label,color] of parts){drawText(ctx,label,tx,y+75,15,color,true);tx+=ctx.measureText(label).width+26;}
  });
}
function drawMap(ctx:CanvasRenderingContext2D,stats:Record<string,MetricSummary>,region:string){
  ctx.save();ctx.translate(0,12);ctx.scale(.98,.98);
  const max=Math.max(1,...Object.values(stats).map(s=>s.movements));
  SAUDI_PATHS.forEach(p=>{
    const count=stats[p.region].movements,alpha=count?0.20+0.66*count/max:0.055;
    const path=new Path2D(p.d);ctx.fillStyle=`rgba(79,0,140,${alpha})`;ctx.fill(path,'evenodd');
    ctx.strokeStyle=region===p.region?purple:'#fff';ctx.lineWidth=region===p.region?2.5:1.4;ctx.stroke(path);
  });
  REGIONS.forEach(r=>{
    const [x,y]=LABELS[r];ctx.fillStyle=region===r?purple:'#fff';ctx.fillRect(x-40,y-22,80,44);
    ctx.strokeStyle=region===r?purple:'#d8c4e8';ctx.lineWidth=1.2;ctx.strokeRect(x-40,y-22,80,44);
    ctx.textAlign='center';drawText(ctx,r,x,y-4,11,region===r?'#fff':purple,true);drawText(ctx,String(stats[r].movements),x,y+13,17,region===r?'#fff':'#1e293b',true);ctx.textAlign='left';
  });ctx.restore();
  drawText(ctx,'Operational region',625,25,18,purple,true);
  REGIONS.forEach((r,i)=>{const s=stats[r],y=65+i*74;drawText(ctx,r,625,y,18,'#1e293b',true);drawText(ctx,`${s.movements} movements  ·  ${pct(s.compliance)} SLA`,625,y+25,16,'#475569');});
  drawText(ctx,'Boundary data: Highcharts / Natural Earth',0,522,13,'#64748b');
}
function ChartExport({label,onPng,onCsv}:{label:string;onPng:()=>void;onCsv:()=>void}){
  return <div className="inline-flex items-center gap-1 shrink-0" aria-label={`Export ${label}`}>
    <button type="button" onClick={onPng} aria-label={`Export ${label} as PNG`} title="Download high-resolution PNG" className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"><ArrowDownToLine size={13}/>PNG</button>
    <button type="button" onClick={onCsv} aria-label={`Export ${label} as CSV`} title="Download chart data as CSV" className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><ArrowDownToLine size={13}/>CSV</button>
  </div>;
}

function Select({label,value,onChange,options}:{label:string;value:string;onChange:(v:string)=>void;options:{value:string;label:string}[]}){
  return <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600 min-w-0">{label}<select value={value} onChange={e=>onChange(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-violet-400 focus:outline-none min-w-0">{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
function RateBar({pass,breach,excluded=0,pending=0}:{pass:number;breach:number;excluded?:number;pending?:number}){
  const n=pass+breach+excluded+pending;if(!n)return <div className="h-2 rounded-full bg-slate-100"/>;
  return <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100" aria-label={`${pass} met, ${breach} breached, ${excluded} excluded`+(pending?`, ${pending} pending data`:'')}>
    <span style={{width:`${pass/n*100}%`,backgroundColor:teal}}/><span style={{width:`${breach/n*100}%`,backgroundColor:red}}/><span style={{width:`${pending/n*100}%`,backgroundColor:'#fbbf24'}}/><span style={{width:`${excluded/n*100}%`,backgroundColor:'#cbd5e1'}}/>
  </div>;
}
function RegionMap({direction,region,onSelect,stats}:{direction:RegionDirection;region:string;onSelect:(r:string)=>void;stats:Record<string,ReturnType<typeof summarize>>}){
  const max=Math.max(1,...Object.values(stats).map(s=>s.movements));
  const shade=(r:string)=>{const count=stats[r]?.movements||0;const a=count?0.20+0.66*count/max:0.055;return `rgba(79,0,140,${a})`;};
  return <svg className="w-full max-h-[475px]" viewBox="0 0 595 500" aria-label={`Saudi Arabia movement volumes by ${direction} region`} role="img">
    <title>Kingdom of Saudi Arabia operational movement regions</title>
    <g>{SAUDI_PATHS.map(p=><path key={p.key} d={p.d} fill={shade(p.region)} fillRule="evenodd" stroke={region===p.region?purple:'#fff'} strokeWidth={region===p.region?2.5:1.4} className="cursor-pointer transition-colors" onClick={()=>onSelect(region===p.region?'all':p.region)}><title>{p.name} • {p.region} operational region: {stats[p.region].movements} movements</title></path>)}</g>
    {REGIONS.map(r=>{const [x,y]=LABELS[r];const s=stats[r];return <g key={r} role="button" tabIndex={0} aria-label={`${r}: ${s.movements} movements. Filter region`} onClick={()=>onSelect(region===r?'all':r)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(region===r?'all':r)}}} className="cursor-pointer outline-none">
      <rect x={x-40} y={y-22} width={80} height={44} rx={9} fill={region===r?purple:'#fff'} stroke={region===r?purple:'#d8c4e8'} strokeWidth={1.2}/><text x={x} y={y-4} fontSize={11} fontWeight={700} textAnchor="middle" fill={region===r?'#fff':'#4F008C'}>{r}</text><text x={x} y={y+13} fontSize={17} fontWeight={800} textAnchor="middle" fill={region===r?'#fff':'#1e293b'}>{s.movements}</text></g>})}
  </svg>
}

export default function MovementPerformance(){
  const [month,setMonth]=useState('all'); const [plan,setPlan]=useState('all'); const [vendor,setVendor]=useState('all');const [region,setRegion]=useState('all');const [direction,setDirection]=useState<RegionDirection>('destination');
  const rows=useMemo(()=>getFilteredRows({month,plan,vendor,region,direction}),[month,plan,vendor,region,direction]);
  const allRegionRows=useMemo(()=>getFilteredRows({month,plan,vendor,region:'all',direction}),[month,plan,vendor,direction]);
  const total=useMemo(()=>summarize(rows),[rows]); const rules=useMemo(()=>summarizeRules(rows),[rows]);
  const monthStats=MONTHS.filter(m=>month==='all'||month===m).map(m=>({month:m,...summarize(rows.filter(r=>r.month===m))}));
  const regionStats=Object.fromEntries(REGIONS.map(r=>[r,summarize(allRegionRows.filter(x=>x[direction]===r))]));
  const vendors=Array.from(new Set(POD_GROUPS.map(r=>r.vendor))).sort();
  const vendorStats=vendors.map(v=>({vendor:v,...summarize(rows.filter(r=>r.vendor===v))}));
  const period=month==='all'?'October – November 2026':MONTH_LABEL[month];
  const cards=[{label:'Total movements',value:num(total.movements),note:`${num(total.distanceKm,1)} km travelled`,Icon:Route,color:purple},{label:'SLA assessed',value:num(total.assessed),note:excludedLabel(total)+(total.pending?` · ${total.pending} pending data`:''),Icon:Clock3,color:'#64748b'},{label:'SLA compliance',value:pct(total.compliance),note:`${total.passed} movements within SLA`,Icon:CheckCircle2,color:teal},{label:'SLA breaches (after approval)',value:num(total.breached),note:`${num(total.excessHours,1)} hours above target`,Icon:AlertTriangle,color:red},{label:'Average SLA time',value:hrs(total.averageHours),note:'Assessed movements only',Icon:CalendarDays,color:'#7c3aed'}];
  function reset(){setMonth('all');setPlan('all');setVendor('all');setRegion('all');setDirection('destination')}
  const filterContext=[period,plan==='all'?'All relocation types':plan,vendor==='all'?'All vendors':vendor,direction==='destination'?'Destination (arrivals)':'Origin (departures)',region==='all'?'All regions':region];
  const filenameSuffix=[month,plan,vendor,direction,region].join('-').toLowerCase();
  const contextLines=[filterContext.slice(0,3).join('  ·  '),filterContext.slice(3).join('  ·  ')];
  const contextHeader=['Period','Relocation filter','Vendor filter','Region basis','Region filter'];
  const chartCsv=(name:string,column:string,chartRows:ChartRow[],map=false)=>{
    const context=map?[...filterContext.slice(0,4),'All regions (map scope)']:filterContext;
    const hasPending=chartRows.some(({stats})=>stats.pending>0);
    saveCsv(name+'-'+filenameSuffix,[...contextHeader,column,...metricHeader,...(hasPending?['Pending data']:[])],chartRows.map(({label,stats})=>[...context,label,...metricValues(stats),...(hasPending?[stats.pending]:[])]));
  };
  const monthChart=monthStats.map(s=>({label:MONTH_LABEL[s.month],stats:s}));
  const vendorChart=vendorStats.map(s=>({label:s.vendor,stats:s}));
  const regionalChart=REGIONS.map(r=>({label:r,stats:regionStats[r]}));
  function exportRates(name:string,title:string,items:ChartRow[]){
    saveChart(name+'-'+filenameSuffix,title,contextLines,160+items.length*104,ctx=>drawRates(ctx,items));
  }
  function exportCsv(){
    const hasPending=total.pending>0;
    saveCsv('movement-sla-performance-'+filenameSuffix,[...contextHeader,'Plan','Distance band','Target hours',...metricHeader,...(hasPending?['Pending data']:[])],[...rules.map(r=>[...filterContext,r.plan,r.band,r.targetHours,...metricValues(r),...(hasPending?[r.pending]:[])]),[...filterContext,'Total','','',...metricValues(total),...(hasPending?[total.pending]:[])]]);
  }
  function exportScorecardImage(){
    const columns=[['Relocation / radius',0],['Target',270],['Total',355],['Assess.',420],['Met',490],['Breach',550],['Excl.',625],['SLA %',725],['Avg h',850],['Overrun h',930]] as const;
    saveChart('sla-scorecard-'+filenameSuffix,'Contractual SLA scorecard',contextLines,570,ctx=>{
      ctx.fillStyle=purple;ctx.fillRect(0,0,1080,36);
      columns.forEach(([label,x])=>drawText(ctx,label,x+8,23,13,'#fff',true));
      const lines=[...rules.map(r=>({label:`${r.plan} · ${r.band}`,target:'<'+r.targetHours+' h',stats:r})),{label:'Total',target:'—',stats:total}];
      lines.forEach(({label,target,stats:s},i)=>{
        const y=36+i*42;ctx.fillStyle=i===lines.length-1?'#eee4f5':i%2?'#f8fafc':'#fff';ctx.fillRect(0,y,1080,42);
        const values=[label,target,String(s.movements),String(s.assessed),String(s.passed),String(s.breached),String(s.excluded),pct(s.compliance),s.averageHours===null?'N/A':num(s.averageHours,1),s.assessed?num(s.excessHours,1):'N/A'];
        values.forEach((v,j)=>drawText(ctx,v,columns[j][1]+8,y+26,13,j===4?teal:j===5?red:'#1e293b',i===lines.length-1||j===7));
      });
    },1144);
  }
  return <main className="h-full w-full overflow-y-auto bg-[#f5f3f8] text-slate-800">
    <div className="relative overflow-hidden bg-gradient-to-br from-[#3c006e] via-[#4F008C] to-[#6c1ba0] text-white px-4 sm:px-8 py-6 sm:py-8">
      <div className="max-w-[1500px] mx-auto flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-violet-200">stc COW Management</p><h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">Movement SLA Performance</h1><p className="text-violet-100 text-sm mt-2">{period} · POD-based contractual SLA assessment</p></div><button type="button" onClick={exportCsv} className="inline-flex items-center gap-2 rounded-lg bg-white text-[#4F008C] px-4 py-2.5 text-sm font-bold shadow-sm hover:bg-violet-50"><ArrowDownToLine size={16}/>Export KPI CSV</button></div>
    </div>
    <div className="max-w-[1500px] mx-auto space-y-5 px-4 sm:px-8 py-5">
      <section className={`${panel} p-4 grid grid-cols-2 md:grid-cols-5 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] gap-3 items-end`} aria-label="Performance filters">
        <Select label="Period" value={month} onChange={setMonth} options={[{value:'all',label:'Oct – Nov 2026'},...MONTHS.map(m=>({value:m,label:MONTH_LABEL[m]}))]}/>
        <Select label="Relocation type" value={plan} onChange={setPlan} options={[{value:'all',label:'All types'},{value:'Planned',label:'Planned'},{value:'Unplanned',label:'Unplanned'}]}/>
        <Select label="Vendor" value={vendor} onChange={setVendor} options={[{value:'all',label:'All vendors'},...vendors.map(v=>({value:v,label:v}))]}/>
        <Select label="Region basis" value={direction} onChange={v=>setDirection(v as RegionDirection)} options={[{value:'destination',label:'Destination (to)'},{value:'origin',label:'Origin (from)'}]}/>
        <Select label="Operational region" value={region} onChange={setRegion} options={[{value:'all',label:'All regions'},...REGIONS.map(r=>({value:r,label:r}))]}/>
        <button onClick={reset} className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold hover:bg-slate-50">Reset</button>
      </section>
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3" aria-label="Performance indicators">
        {cards.map(({label,value,note,Icon,color})=><div key={label} className={`${panel} p-4 border-t-4 min-w-0`} style={{borderTopColor:color}}><div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600"><Icon size={17} style={{color}}/>{label}</div><div className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-2" style={{color}}>{value}</div><p className="text-xs text-slate-500 mt-1">{note}</p></div>)}
      </section>
      <section className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-5">
        <article className={`${panel} p-4 sm:p-5`}><div className="flex items-start justify-between flex-wrap gap-3"><div><h2 className={heading}><MapPinned className="inline mr-2 text-violet-700" size={19}/>Kingdom movement distribution</h2><p className="text-xs text-slate-500 mt-1">All regions under the selected period, type and vendor. Select a region to filter results.</p></div><div className="rounded-lg bg-violet-50 text-violet-800 flex p-1 gap-1 text-xs font-semibold"><button type="button" aria-pressed={direction==='destination'} className={`px-3 py-1.5 rounded-md ${direction==='destination'?'bg-white shadow text-[#4F008C]':''}`} onClick={()=>setDirection('destination')}>Arrivals</button><button type="button" aria-pressed={direction==='origin'} className={`px-3 py-1.5 rounded-md ${direction==='origin'?'bg-white shadow text-[#4F008C]':''}`} onClick={()=>setDirection('origin')}>Departures</button></div><ChartExport label="Kingdom movement distribution" onPng={()=>saveChart("kingdom-movement-"+filenameSuffix,"Kingdom movement distribution",[contextLines[0],filterContext[3]+"  ·  All regions (map scope)"],680,ctx=>drawMap(ctx,regionStats,region))} onCsv={()=>chartCsv("kingdom-movement","Operational region",regionalChart,true)}/></div>
          <RegionMap direction={direction} region={region} onSelect={setRegion} stats={regionStats}/>
          <div className="flex justify-between items-center text-xs text-slate-500"><div className="flex items-center gap-2"><span>Low</span><span className="w-20 h-2 rounded-full bg-gradient-to-r from-[#f0e7f6] to-[#4F008C]"/><span>High volume</span></div><span>Boundary data: Highcharts / Natural Earth</span></div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4">{REGIONS.map(r=><button key={r} onClick={()=>setRegion(region===r?'all':r)} aria-pressed={region===r} className={`text-left rounded-lg border px-3 py-2 ${region===r?'border-violet-700 bg-violet-50':'border-slate-200 bg-slate-50 hover:bg-violet-50'}`}><div className="text-xs text-slate-600">{r}</div><div className="text-lg font-bold text-[#4F008C]">{regionStats[r].movements}</div><div className="text-xs text-slate-500">{pct(regionStats[r].compliance)} SLA</div></button>)}</div>
        </article>
        <article className={`${panel} p-4 sm:p-5`}><div className="flex flex-wrap items-start justify-between gap-2"><h2 className={heading}>Monthly service credit assessment</h2><ChartExport label="monthly service credit assessment" onPng={()=>exportRates("monthly-sla","Monthly service credit assessment",monthChart)} onCsv={()=>chartCsv("monthly-sla","Movement month",monthChart)}/></div><p className="text-xs text-slate-500 mt-1">Net breaches after accepted exclusions. Financial credit amounts are not supplied.</p><div className="space-y-5 mt-5">{monthStats.map(s=><div key={s.month} className="rounded-xl border border-slate-200 p-4"><div className="flex justify-between gap-2 items-center"><div><div className="font-bold text-slate-800">{MONTH_LABEL[s.month]}</div><p className="text-xs text-slate-500 mt-1">{s.movements} movements · {s.assessed} assessed</p></div><div className="text-xl font-extrabold text-[#4F008C]">{pct(s.compliance)}</div></div><div className="mt-3"><RateBar pass={s.passed} breach={s.breached} excluded={s.excluded} pending={s.pending}/></div><div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs font-semibold"><span style={{color:teal}}>{s.passed} met</span><span style={{color:red}}>{s.breached} breached</span><span className="text-slate-500">{excludedLabel(s)}</span>{s.pending>0&&<span className="text-amber-700">{s.pending} pending data</span>}</div></div>)}</div>
          <div className="mt-5 border-t border-slate-100 pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-sm text-slate-900">Vendor SLA performance</h3><ChartExport label="vendor SLA performance" onPng={()=>exportRates("vendor-sla","Vendor SLA performance",vendorChart)} onCsv={()=>chartCsv("vendor-sla","Vendor",vendorChart)}/></div><div className="space-y-3 mt-3">{vendorStats.map(s=><div key={s.vendor}><div className="flex justify-between text-xs font-semibold mb-1"><span>{s.vendor} <span className="text-slate-400">({s.assessed} assessed)</span></span><span>{pct(s.compliance)}</span></div><RateBar pass={s.passed} breach={s.breached} excluded={s.excluded} pending={s.pending}/></div>)}</div></div>
          <div className="mt-5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900"><strong>{total.missingBpm} movements lack a BPM request timestamp.</strong> The reported POD duration is used for this assessment. Accepted breaches are excluded from this assessment. Monetary service credit rates are not available.</div>
        </article>
      </section>
      <section className={`${panel} overflow-hidden`}><div className="p-4 sm:p-5 flex flex-wrap justify-between items-start gap-2"><div><h2 className={heading}>Contractual SLA scorecard</h2><p className="text-xs text-slate-500 mt-1">All eight BPM relocation SLAs · monthly service credit applicability: Yes · {total.approvedExcluded} accepted breaches excluded</p></div><ChartExport label="contractual SLA scorecard" onPng={exportScorecardImage} onCsv={exportCsv}/><div className="flex gap-3 text-xs"><span className="text-teal-700 font-semibold">● Met</span><span className="text-rose-600 font-semibold">● Breached</span><span className="text-slate-500">● Excluded</span></div></div><div className="overflow-x-auto"><table className="min-w-[1000px] w-full text-sm text-left"><thead className="bg-[#4F008C] text-white text-xs"><tr>{['Relocation','Radius','Target','Movements','Assessed','Met','Breached','Excluded','Compliance','Avg SLA','Overrun'].map(h=><th key={h} className="px-3 py-3 whitespace-nowrap font-semibold">{h}</th>)}</tr></thead><tbody>{rules.map((r,i)=><tr key={r.plan+r.band} className={`border-b border-slate-100 ${i===4?'border-t-2 border-t-violet-200':''} ${r.assessed===0?'bg-slate-50 text-slate-500':'bg-white'}`}><td className="px-3 py-3 font-semibold">{r.plan}</td><td className="px-3 py-3 whitespace-nowrap">{r.band}</td><td className="px-3 py-3 whitespace-nowrap font-bold">{'<'}{r.targetHours} h</td><td className="px-3 py-3 tabular-nums">{r.movements}</td><td className="px-3 py-3 tabular-nums">{r.assessed}</td><td className="px-3 py-3 font-semibold text-teal-700">{r.passed}</td><td className="px-3 py-3 font-semibold text-rose-600">{r.breached}</td><td className="px-3 py-3" title={excludedLabel(r)}>{r.excluded}{r.pending>0&&<div className="text-xs text-amber-700">{r.pending} pending data</div>}</td><td className="px-3 py-3 min-w-[130px]"><span className="font-bold">{pct(r.compliance)}</span><div className="mt-1"><RateBar pass={r.passed} breach={r.breached}/></div></td><td className="px-3 py-3 whitespace-nowrap">{hrs(r.averageHours)}</td><td className="px-3 py-3 whitespace-nowrap">{r.assessed?hrs(r.excessHours):'N/A'}</td></tr>)}</tbody><tfoot className="bg-violet-50 text-[#4F008C] font-bold"><tr><td className="px-3 py-3" colSpan={3}>Total</td><td className="px-3 py-3">{total.movements}</td><td className="px-3 py-3">{total.assessed}</td><td className="px-3 py-3">{total.passed}</td><td className="px-3 py-3">{total.breached}</td><td className="px-3 py-3" title={excludedLabel(total)}>{total.excluded}</td><td className="px-3 py-3">{pct(total.compliance)}</td><td className="px-3 py-3 whitespace-nowrap">{hrs(total.averageHours)}</td><td className="px-3 py-3 whitespace-nowrap">{total.assessed?hrs(total.excessHours):'N/A'}</td></tr></tfoot></table></div></section>
      <section className={`${panel} p-4 sm:p-5`}><h2 className={heading}>Calculation basis</h2><div className="grid md:grid-cols-2 gap-3 text-xs text-slate-600 mt-3"><p><strong>Source:</strong> {POD_META.source}, {POD_META.sheet}. Movement month is taken from the moved date/time; the 75 POD records are separate from the historical dashboard.</p><p><strong>Compliance:</strong> met ÷ assessed. Explicit exclusions and breaches marked Accepted in the final management comments column are excluded from assessment. Durations equal to the target breach the strict threshold unless accepted.</p><p><strong>Actual SLA:</strong> cached POD “SLA” duration (column AB in the revised workbook), not the separate 75% KPI allowance. Accepted breaches are waived from KPI and service-credit breach counts; monetary service credit rates are not supplied.</p><p><strong>Regions:</strong> POD origin/destination labels. The SVG groups the 13 geographical provinces into five operational regions; North is separate because the POD records North destinations.</p></div></section>
    </div>
  </main>;
}
