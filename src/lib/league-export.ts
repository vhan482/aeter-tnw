import {parseCsv,supportedExportName,isCsvName} from './native-csv';
// Native scoreboard preview only. Never saves records or resolves identities.
export const exportHeaders=['Guild','Player','Job','Kill','Assist','Player Damage','Building Damage','Heal','Endure','Deaths','Revive','Monster','Flag Repair','Boss Kill','Boss Damage'] as const;
export type ExportMetric=typeof exportHeaders[number] extends infer T ? Exclude<T,'Guild'|'Player'|'Job'> : never;
export type ExportBattlefield='MAIN'|'SUB';
export type ExportRow={field:ExportBattlefield;guild:string;player:string;job:string;row:number;metrics:Record<string,number|null>;anomalies?:MetricAnomaly[]};
const MAX_BYTES=2*1024*1024;

export type AnomalyAction='exclude'|'recover';
export type MetricAnomaly={metric:ExportMetric;raw:number;suggested:number|null;action:AnomalyAction};
export const MAX_ANOMALIES=200;
const damageMetrics:readonly ExportMetric[]=['Player Damage','Building Damage','Boss Damage','Heal','Endure'];
export function anomalyKey(row:ExportRow,metric:ExportMetric){return row.field+':'+row.row+':'+metric;}
export function workbookAnomalies(rows:ExportRow[]){
  return rows.flatMap(row=>(row.anomalies??[]).map(anomaly=>({row,anomaly,key:anomalyKey(row,anomaly.metric)})));
}
/** Only safe negative integers are reviewable. Recovery is hypothetical, never automatic. */
function negativeAnomaly(value:unknown,metric:ExportMetric):MetricAnomaly|null{
  const n=typeof value==='string'&&/^-\d+$/.test(value)?Number(value):value;
  if(typeof n!=='number'||!Number.isSafeInteger(n)||n>=0)return null;
  return {metric,raw:n,suggested:damageMetrics.includes(metric)&&n>=-2147483648?n+4294967296:null,action:'exclude'};
}
/** Recalculate only from the parsed source, never from a client-supplied replacement value. */
export function resolveAnomalies(rows:ExportRow[],choices:Record<string,AnomalyAction>):ExportRow[]{
  const items=workbookAnomalies(rows);
  if(items.length>MAX_ANOMALIES||Object.keys(choices).length!==items.length)throw new Error('Review all unusual values before saving');
  for(const {anomaly,key} of items){
    const choice=Object.prototype.hasOwnProperty.call(choices,key)?choices[key]:undefined;
    if(choice!=='exclude'&&(choice!=='recover'||anomaly.suggested===null))throw new Error('Invalid review decision for '+key);
  }
  return rows.map(row=>{
    if(!row.anomalies?.length)return row;
    const metrics={...row.metrics};
    const anomalies=row.anomalies.map(a=>{
      const action=choices[anomalyKey(row,a.metric)];
      metrics[a.metric]=action==='recover'?a.suggested:null;
      return {...a,action};
    });
    return {...row,metrics,anomalies};
  });
}

const MAX_ROWS=1000;
function textCell(value:unknown,label:string):string{
  if(typeof value!=='string'||!value.trim()||value.length>128)throw new Error(label+': expected a nonempty text value');
  return value.trim().normalize('NFC');
}
function metricCell(value:unknown,label:string):number|null{
  if(value===null||value===undefined||value==='')return null;
  if(typeof value==='string'&&/^\d+$/.test(value))value=Number(value);
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error(label+': expected a nonnegative safe integer or blank');
  return value;
}
export function parseExportRows(field:ExportBattlefield,rows:unknown[][],reviewNegatives=false):ExportRow[]{
  if(rows.length>MAX_ROWS+1)throw new Error(field+': too many rows');
  const header=rows[0]??[];
  if(header.length!==exportHeaders.length||exportHeaders.some((h,i)=>header[i]!==h))
    throw new Error(field+': expected exact 15-column Guild League header');
  const result:ExportRow[]=[];const seen=new Set<string>();
  for(let i=1;i<rows.length;i++){
    const cells=rows[i];if(cells.every(v=>v===null||v===undefined||v===''))continue;
    const label=field+' row '+(i+1);
    if(cells.length>15)throw new Error(label+': unexpected extra columns');
    const guild=textCell(cells[0],label+' Guild'),player=textCell(cells[1],label+' Player'),job=textCell(cells[2],label+' Job');
    const key=JSON.stringify([guild,player]);if(seen.has(key))throw new Error(label+': duplicate guild/player');seen.add(key);
    const metrics:Record<string,number|null>={};
    const anomalies:MetricAnomaly[]=[];
    for(let j=3;j<15;j++){
      const metric=exportHeaders[j] as ExportMetric;
      const anomaly=reviewNegatives?negativeAnomaly(cells[j],metric):null;
      if(anomaly){anomalies.push(anomaly);metrics[metric]=null;}
      else metrics[metric]=metricCell(cells[j],label+' '+metric);
    }
    result.push({field,guild,player,job,row:i+1,metrics,...(anomalies.length?{anomalies}:{})});
  }
  if(!result.length)throw new Error(field+': no player rows');
  return result;
}

function validateLeagueRows(result:ExportRow[]):ExportRow[]{
  if(workbookAnomalies(result).length>MAX_ANOMALIES)throw new Error('Too many unusual values; check the original export');
  const guilds=new Set(result.map(r=>r.guild));
  if(guilds.size!==2||!guilds.has('Aeternum'))throw new Error('Expected Aeternum and exactly one opponent guild');
  for(const field of ['MAIN','SUB'] as const)if(new Set(result.filter(r=>r.field===field).map(r=>r.guild)).size!==2)throw new Error(field+': both guilds must be present');
  return result;
}
export function parseLeagueCsv(bytes:Uint8Array):ExportRow[]{
  const cells=parseCsv(bytes,2*MAX_ROWS+1,16);
  const header=cells[0]??[];
  if(header.length!==16||header[0]!=='Battlefield'||exportHeaders.some((h,i)=>header[i+1]!==h))throw Error('League CSV requires Battlefield followed by the exact 15 export columns');
  const groups:{MAIN:unknown[][];SUB:unknown[][]}={MAIN:[[...exportHeaders]],SUB:[[...exportHeaders]]};
  const indices:{MAIN:number[];SUB:number[]}={MAIN:[1],SUB:[1]};
  for(let i=1;i<cells.length;i++){
    const record=cells[i];if(record.every(v=>v===''))continue;
    const field=record[0].trim().toUpperCase();
    if(field!=='MAIN'&&field!=='SUB')throw Error('CSV record '+(i+1)+': Battlefield must be MAIN or SUB');
    if(record.length!==16)throw Error('CSV record '+(i+1)+': expected 16 columns, including blank metrics');
    groups[field].push(record.slice(1));indices[field].push(i+1);
  }
  const result=(['MAIN','SUB'] as const).flatMap(field=>parseExportRows(field,groups[field],true).map(r=>({...r,row:indices[field][r.row-1]})));
  return validateLeagueRows(result);
}
export async function readLeagueExport(file:File):Promise<ExportRow[]>{
  if(!supportedExportName(file.name)||file.size===0||file.size>MAX_BYTES)throw new Error('Select a nonempty CSV or XLSX file up to 2 MiB');
  if(isCsvName(file.name))return parseLeagueCsv(new Uint8Array(await file.arrayBuffer()));
  const {default:ExcelJS}=await import('exceljs');
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load((await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const result:ExportRow[]=[];
  for(const [name,field] of [['Main','MAIN'],['Sub','SUB']] as const){
    const sheet=wb.getWorksheet(name);
    if(!sheet||sheet.rowCount>MAX_ROWS+1||sheet.columnCount>15)throw new Error(name+': missing worksheet or unsupported dimensions');
    const rows:unknown[][]=[];
    for(let i=1;i<=sheet.rowCount;i++)rows.push(Array.from({length:15},(_,j)=>sheet.getRow(i).getCell(j+1).value));
    result.push(...parseExportRows(field,rows,true));
  }
  return validateLeagueRows(result);
}
export function lineup(rows:ExportRow[],field:ExportBattlefield|'ALL',opponent:string){
  const scope=rows.filter(r=>(field==='ALL'||r.field===field)&&(r.guild==='Aeternum'||r.guild===opponent));
  const totals=[scope.filter(r=>r.guild==='Aeternum').length,scope.filter(r=>r.guild===opponent).length];
  const groups=new Map<string,[number,number]>();
  for(const r of scope){const pair=groups.get(r.job)??[0,0];pair[r.guild==='Aeternum'?0:1]++;groups.set(r.job,pair);}
  return {totals,classes:[...groups].map(([job,[own,other]])=>({job,own,other}))};
}

export const performanceMetrics=exportHeaders.slice(3) as readonly ExportMetric[];
export type MetricBucket={entries:number;known:number;total:bigint};
export function classPerformance(rows:ExportRow[],field:ExportBattlefield|'ALL',opponent:string,metric:ExportMetric){
  const groups=new Map<string,[MetricBucket,MetricBucket]>();
  const empty=():MetricBucket=>({entries:0,known:0,total:0n});
  for(const row of rows){
    if((field!=='ALL'&&row.field!==field)||(row.guild!=='Aeternum'&&row.guild!==opponent))continue;
    const pair=groups.get(row.job)??[empty(),empty()];
    const b=pair[row.guild==='Aeternum'?0:1];b.entries++;
    const value=row.metrics[metric];
    if(value!==null&&value!==undefined){b.known++;b.total+=BigInt(value);}
    groups.set(row.job,pair);
  }
  return [...groups].map(([job,[own,other]])=>({job,own,other}));
}
export function metricDisplay(b:MetricBucket,average:boolean):string{
  if(!b.known)return '—';
  if(!average)return b.total.toLocaleString('en-US');
  const scaled=(b.total*100n+BigInt(b.known)/2n)/BigInt(b.known);
  return (scaled/100n).toLocaleString('en-US')+'.'+String(scaled%100n).padStart(2,'0');
}

/** Peer cohort: same battlefield and class; own-guild average excludes the
 * selected entry. Missing observations never enter the denominator. */
export function playerPeerMetrics(rows:ExportRow[],player:ExportRow,metric:ExportMetric){
  const own:MetricBucket={entries:0,known:0,total:0n};
  const other:MetricBucket={entries:0,known:0,total:0n};
  for(const r of rows){
    if(r.field!==player.field||r.job!==player.job)continue;
    if(r.guild===player.guild&&r.player===player.player)continue;
    const bucket=r.guild===player.guild?own:other;
    bucket.entries++;
    const value=r.metrics[metric];
    if(value!==null&&value!==undefined){bucket.known++;bucket.total+=BigInt(value);}
  }
  return {own,other};
}
export function comparePlayerMetric(a:ExportRow,b:ExportRow,metric:ExportMetric,ascending=false){
  const x=a.metrics[metric],y=b.metrics[metric];
  if(x==null&&y!=null)return 1;
  if(y==null&&x!=null)return -1;
  if(x!=null&&y!=null&&x!==y)return ascending?x-y:y-x;
  return a.player.localeCompare(b.player)||a.guild.localeCompare(b.guild)||a.field.localeCompare(b.field);
}

/** User-confirmed display terminology; source keys and original XLSX remain unchanged. */
export function exportMetricLabel(key:string):string{
  return key==='Endure'?'Damage Taken':key;
}
