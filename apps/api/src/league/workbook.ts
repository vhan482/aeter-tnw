import {parseCsv,supportedExportName,isCsvName} from '../ops/native-csv.js';
import ExcelJS from 'exceljs';
import {inflateRawSync} from 'node:zlib';
// Native scoreboard validation; parsing does not resolve internal identities.
export const exportHeaders=['Guild','Player','Job','Kill','Assist','Player Damage','Building Damage','Heal','Endure','Deaths','Revive','Monster','Flag Repair','Boss Kill','Boss Damage'] as const;
export type ExportMetric=typeof exportHeaders[number] extends infer T ? Exclude<T,'Guild'|'Player'|'Job'> : never;
export type ExportBattlefield='MAIN'|'SUB';
export type ExportRow={field:ExportBattlefield;guild:string;player:string;job:string;row:number;metrics:Record<string,number|null>;anomalies?:MetricAnomaly[]};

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

export const MAX_WORKBOOK_BYTES=2*1024*1024;
const MAX_EXPANDED=16*1024*1024;

/** Limit actual decompressed ZIP data before passing the workbook to ExcelJS.
 * Accept normal single-disk XLSX ZIP archives, not encrypted/ZIP64 archives.
 */
export function checkWorkbookZip(data:Buffer){
  const bad=()=>{throw new Error('Invalid or oversized XLSX archive');};
  if(data.length<22||data.length>MAX_WORKBOOK_BYTES||data.readUInt32LE(0)!==0x04034b50)bad();
  let e=-1;
  for(let p=data.length-22;p>=Math.max(0,data.length-65557);p--){
    if(data.readUInt32LE(p)===0x06054b50&&p+22+data.readUInt16LE(p+20)===data.length){e=p;break;}
  }
  if(e<0)bad();
  const count=data.readUInt16LE(e+10),start=data.readUInt32LE(e+16),size=data.readUInt32LE(e+12);
  if(data.readUInt16LE(e+4)||data.readUInt16LE(e+6)||data.readUInt16LE(e+8)!==count||!count||count>128||start+size!==e)bad();
  const checkExtra=(from:number,length:number)=>{
    const end=from+length;
    while(from<end){
      if(from+4>end)bad();
      const type=data.readUInt16LE(from),n=data.readUInt16LE(from+2);
      if(type===0x0001||type===0x7075||from+4+n>end)bad();
      from+=4+n;
    }
  };
  let p=start,expanded=0;
  const names=new Set<string>(),ranges:[number,number][]=[];
  for(let i=0;i<count;i++){
    if(p+46>e||data.readUInt32LE(p)!==0x02014b50)bad();
    const flags=data.readUInt16LE(p+8),method=data.readUInt16LE(p+10),compressed=data.readUInt32LE(p+20),plain=data.readUInt32LE(p+24);
    const nl=data.readUInt16LE(p+28),xl=data.readUInt16LE(p+30),cl=data.readUInt16LE(p+32),offset=data.readUInt32LE(p+42);
    if(!nl||p+46+nl+xl+cl>e||data.readUInt16LE(p+34)||flags&0x2041||![0,8].includes(method)||plain>MAX_EXPANDED-expanded||offset+30>start)bad();
    const rawName=data.subarray(p+46,p+46+nl),name=rawName.toString('utf8');
    if(!/^[A-Za-z0-9_./\[\]-]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||names.has(name))bad();
    names.add(name);
    checkExtra(p+46+nl,xl);
    if(data.readUInt32LE(offset)!==0x04034b50||data.readUInt16LE(offset+6)!==flags||data.readUInt16LE(offset+8)!==method)bad();
    const ln=data.readUInt16LE(offset+26),lx=data.readUInt16LE(offset+28),begin=offset+30+ln+lx,finish=begin+compressed;
    if(ln!==nl||begin>start||finish>start||!data.subarray(offset+30,offset+30+ln).equals(rawName))bad();
    checkExtra(offset+30+ln,lx);
    if(!(flags&8)&&(data.readUInt32LE(offset+18)!==compressed||data.readUInt32LE(offset+22)!==plain))bad();
    if(ranges.some(([a,b])=>offset<b&&finish>a))bad();
    ranges.push([offset,finish]);
    const bytes=data.subarray(begin,finish);
    const content=method===0?bytes:inflateRawSync(bytes,{maxOutputLength:Math.max(1,plain)});
    if(content.length!==plain)bad();
    if(name.endsWith('.xml')&&/<!DOCTYPE|<!ENTITY/i.test(content.toString('utf8')))bad();
    expanded+=plain;
    p+=46+nl+xl+cl;
  }
  if(p!==e||!names.has('[Content_Types].xml')||!names.has('xl/workbook.xml'))bad();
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
export async function parseWorkbook(data:Buffer,filename='league.xlsx'):Promise<ExportRow[]>{
  if(!supportedExportName(filename))throw Error('Use CSV or XLSX');
  if(isCsvName(filename))return parseLeagueCsv(data);
  checkWorkbookZip(data);
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(data as unknown as Parameters<typeof wb.xlsx.load>[0]);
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
