import {parseCsv,supportedExportName,isCsvName} from './native-csv';
// Exact native roster export. Id is a source row identifier, not a character identity.
export const memberHeaders=['Id','Player','Lv.','Class','Title','Gender','Position','Gear Score','Weekly','Weekly Contribution','Total Contribution'] as const;
export type MemberExportRow={row:number;sourceId:number;player:string;level:number|null;job:string|null;title:string|null;gender:string|null;position:string|null;gearScore:number|null;weekly:number|null;weeklyContribution:number|null;totalContribution:number|null};
export const MAX_MEMBER_ROWS=1000;
export function parseMemberRows(cells:unknown[][]):MemberExportRow[]{
  const header=cells[0]??[];
  if(cells.length>MAX_MEMBER_ROWS+1||![11,12].includes(header.length)||memberHeaders.some((h,i)=>header[i]!==h)||(header.length===12&&header[11]!=='Online Status'))throw Error('Expected Members export headers (Online Status optional) and at most 1,000 rows');
  const seen=new Set<string>(),ids=new Set<number>(),out:MemberExportRow[]=[];
  const blank=(v:unknown)=>v===null||v===undefined||v==='';
  for(let i=1;i<cells.length;i++){
    const c=cells[i];if(c.every(blank))continue;
    const label='Members row '+(i+1);
    if(c.length>header.length)throw Error(label+': unexpected extra columns');
    const text=(j:number,required=false):string|null=>{
      const v=c[j];if(blank(v)&&!required)return null;
      if(typeof v!=='string'||!v.trim()||v.length>128)throw Error(label+' '+memberHeaders[j]+': expected text');
      return v.trim().normalize('NFC');
    };
    const num=(j:number,required=false):number|null=>{
      let v=c[j];if(blank(v)&&!required)return null;
      if(typeof v==='string'&&/^\d+$/.test(v))v=Number(v);
      if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw Error(label+' '+memberHeaders[j]+': expected a nonnegative whole number or blank');
      return v;
    };
    const sourceId=num(0,true)!,player=text(1,true)!;
    if(seen.has(player)||ids.has(sourceId))throw Error(label+': duplicate player or source Id');
    seen.add(player);ids.add(sourceId);
    out.push({row:i+1,sourceId,player,level:num(2),job:text(3),title:text(4),gender:text(5),position:text(6),gearScore:num(7),weekly:num(8),weeklyContribution:num(9),totalContribution:num(10)});
  }
  if(!out.length)throw Error('No member records found');
  return out;
}

export function parseMemberCsv(bytes:Uint8Array):MemberExportRow[]{
  const cells=parseCsv(bytes,MAX_MEMBER_ROWS+1,12);
  for(let i=1;i<cells.length;i++)if(cells[i].some(v=>v!=='')&&cells[i].length!==cells[0].length)throw Error('Members CSV record '+(i+1)+': unexpected column count');
  return parseMemberRows(cells);
}
export async function readMemberWorkbook(file:File){
  if(!supportedExportName(file.name)||file.size===0||file.size>2*1024*1024)throw Error('Select a CSV or XLSX file up to 2 MiB');
  if(isCsvName(file.name))return parseMemberCsv(new Uint8Array(await file.arrayBuffer()));
  const {default:ExcelJS}=await import('exceljs');
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load((await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const sheet=wb.getWorksheet('Members');
  if(wb.worksheets.length!==1||!sheet||sheet.rowCount>MAX_MEMBER_ROWS+1||![11,12].includes(sheet.columnCount))throw Error('Expected one Members worksheet with 11 or 12 columns');
  return parseMemberRows(Array.from({length:sheet.rowCount},(_,i)=>Array.from({length:sheet.columnCount},(_,j)=>sheet.getRow(i+1).getCell(j+1).value)));
}

export type Resolution={kind:'new'|'left'|'rename';previous:string|null;current:string|null};
export type ResolutionChange={kind:Resolution['kind']|'clear';previous:string|null;current:string|null};
export type MemberChangeStatus='continuing'|'unreviewed'|'new'|'left'|'renamed';
export const knownGearScore=(row:MemberExportRow|null|undefined)=>row?.gearScore!=null&&row.gearScore>0?row.gearScore:null;
export function applyResolution(current:MemberExportRow[],baseline:MemberExportRow[],existing:Resolution[],change:ResolutionChange):Resolution[]{
  const now=new Set(current.map(r=>r.player)),before=new Set(baseline.map(r=>r.player));
  const oldValid=change.previous!==null&&before.has(change.previous)&&!now.has(change.previous);
  const newValid=change.current!==null&&now.has(change.current)&&!before.has(change.current);
  if(change.kind==='clear'){
    if(!existing.some(r=>r.previous===change.previous&&r.current===change.current))throw Error('Decision no longer exists');
    return existing.filter(r=>r.previous!==change.previous||r.current!==change.current);
  }
  if(!((change.kind==='new'&&newValid&&change.previous===null)||(change.kind==='left'&&oldValid&&change.current===null)||(change.kind==='rename'&&oldValid&&newValid)))throw Error('Select unmatched names from the two snapshots');
  const overlaps=(r:Resolution)=>(change.previous!==null&&r.previous===change.previous)||(change.current!==null&&r.current===change.current);
  if(existing.some(r=>overlaps(r)&&r.kind==='rename'&&(r.previous!==change.previous||r.current!==change.current)))throw Error('Undo the existing rename first');
  return [...existing.filter(r=>!overlaps(r)),{kind:change.kind,previous:change.previous,current:change.current}];
}
export function compareMemberSnapshots(current:MemberExportRow[],baseline:MemberExportRow[],resolutions:Resolution[]=[]){
  const prior=new Map(baseline.map(r=>[r.player,r]));
  const now=new Set(current.map(r=>r.player));
  const byCurrent=new Map(resolutions.filter(r=>r.current!==null).map(r=>[r.current!,r]));
  const byPrevious=new Map(resolutions.filter(r=>r.previous!==null).map(r=>[r.previous!,r]));
  return [...current.map(r=>{
    const resolution=byCurrent.get(r.player),before=prior.get(resolution?.kind==='rename'?resolution.previous!:r.player);
    const previous=knownGearScore(before),score=knownGearScore(r);
    const delta=previous!==null&&score!==null?score-previous:null;
    const status:MemberChangeStatus=resolution?.kind==='rename'?'renamed':before?'continuing':resolution?.kind==='new'?'new':'unreviewed';
    return {player:r.player,current:r,previous:before??null,delta,percent:delta!==null&&previous!==null?delta/previous*100:null,status};
  }),...baseline.filter(r=>!now.has(r.player)&&byPrevious.get(r.player)?.kind!=='rename').map(r=>({player:r.player,current:null,previous:r,delta:null,percent:null,status:(byPrevious.get(r.player)?.kind==='left'?'left':'unreviewed') as MemberChangeStatus}))];
}
