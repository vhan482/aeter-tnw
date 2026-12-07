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

export async function readMemberWorkbook(file:File){
  if(!/\.xlsx$/i.test(file.name)||file.size===0||file.size>2*1024*1024)throw Error('Select an XLSX workbook up to 2 MiB');
  const {default:ExcelJS}=await import('exceljs');
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load((await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const sheet=wb.getWorksheet('Members');
  if(wb.worksheets.length!==1||!sheet||sheet.rowCount>MAX_MEMBER_ROWS+1||![11,12].includes(sheet.columnCount))throw Error('Expected one Members worksheet with 11 or 12 columns');
  return parseMemberRows(Array.from({length:sheet.rowCount},(_,i)=>Array.from({length:sheet.columnCount},(_,j)=>sheet.getRow(i+1).getCell(j+1).value)));
}
export function compareMemberSnapshots(current:MemberExportRow[],baseline:MemberExportRow[]){
  const prior=new Map(baseline.map(r=>[r.player,r]));
  const now=new Set(current.map(r=>r.player));
  return [...current.map(r=>{
    const before=prior.get(r.player),previous=before?.gearScore??null;
    const delta=previous!==null&&r.gearScore!==null?r.gearScore-previous:null;
    return {player:r.player,current:r,previous:before??null,delta,percent:delta!==null&&previous!==null&&previous>0?delta/previous*100:null};
  }),...baseline.filter(r=>!now.has(r.player)).map(r=>({player:r.player,current:null,previous:r,delta:null,percent:null}))];
}
