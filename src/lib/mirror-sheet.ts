import {parseCsv} from './native-csv';
import {validRank,validDamage,MAX_MIRROR_ROWS} from './mirror-batch';
export const mirrorHeaders=['Session ID','Player','Rank','Displayed Damage','Source Reference'] as const;
export type MirrorSheetRow={sessionId:string;player:string;rank:string;damageRaw:string;sourceReference:string};
const formulaLike=(s:string)=>/^\s*[=+\-@]|^[\t\r\n']/.test(s);
const escapeCsv=(s:string)=>'"'+(formulaLike(s)?"'"+s:s).replaceAll('"','""')+'"';
const unescapeCsv=(s:string)=>s.startsWith("'")&&formulaLike(s.slice(1))?s.slice(1):s;
export function mirrorSheetCells(rows:MirrorSheetRow[]){return [[...mirrorHeaders],...rows.map(r=>[r.sessionId,r.player,r.rank,r.damageRaw,r.sourceReference])];}
export function encodeMirrorCsv(rows:MirrorSheetRow[]){return '\uFEFF'+mirrorSheetCells(rows).map(row=>row.map(escapeCsv).join(',')).join('\r\n')+'\r\n';}
export function parseMirrorSheetCells(cells:unknown[][],sessionId:string,csv=false):MirrorSheetRow[]{
 if(cells.length>MAX_MIRROR_ROWS+1||cells[0]?.length!==5||mirrorHeaders.some((h,i)=>cells[0][i]!==h))throw Error('Expected exact Mirror World five-column template, at most 200 rows');
 const out:MirrorSheetRow[]=[];
 for(let i=1;i<cells.length;i++){
   const r=cells[i];if(r.every(v=>v==null||v===''))continue;
   if(r.length!==5)throw Error('Row '+(i+1)+': expected five columns');
   function str(j:number,max:number,allowEmpty=false,allowNumber=false){
     const value=r[j];let s=value==null&&allowEmpty?'':typeof value==='string'?value:allowNumber&&typeof value==='number'&&Number.isSafeInteger(value)?String(value):null;
     if(s===null)throw Error('Row '+(i+1)+': use plain text/whole numbers, no formulas');
     if(csv)s=unescapeCsv(s);
     s=s.trim().normalize('NFC');
     if((!allowEmpty&&!s)||s.length>max||/[\x00-\x1f\x7f]/.test(s))throw Error('Row '+(i+1)+': invalid '+mirrorHeaders[j]);
     return s;
   }
   const id=str(0,36),player=str(1,128),rank=str(2,3,true,true),damageRaw=str(3,32,false,true),sourceReference=str(4,255);
   if(id!==sessionId)throw Error('Row '+(i+1)+': session does not match the selected Mirror World session');
   if(!validRank(rank)||!validDamage(damageRaw)||sourceReference.length<3)throw Error('Row '+(i+1)+': invalid rank, displayed damage or source');
   out.push({sessionId:id,player,rank,damageRaw,sourceReference});
 }
 if(!out.length)throw Error('No candidate rows found');
 return out;
}
export function parseMirrorCsv(bytes:Uint8Array,sessionId:string){return parseMirrorSheetCells(parseCsv(bytes,MAX_MIRROR_ROWS+1,5),sessionId,true);}

/** Browser archive preflight. Check local/central consistency and actual streamed
 * expansion before ExcelJS parses any workbook. No server upload or macro execution. */
export async function checkMirrorXlsx(bytes:Uint8Array){
 const bad=()=>{throw Error('Invalid or oversized Mirror World XLSX archive');};
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=(p:number)=>v.getUint16(p,true),u32=(p:number)=>v.getUint32(p,true);
 if(bytes.length<22||bytes.length>2*1024*1024||u32(0)!==0x04034b50)bad();
 let e=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){e=p;break;}}
 if(e<0)bad();
 const count=u16(e+10),start=u32(e+16),size=u32(e+12),max=16*1024*1024;
 if(u16(e+4)||u16(e+6)||u16(e+8)!==count||!count||count>128||start+size!==e)bad();
 const decoder=new TextDecoder('utf-8',{fatal:true}),names=new Set<string>(),ranges:[number,number][]=[];
 const extra=(from:number,len:number)=>{const end=from+len;while(from<end){if(from+4>end)bad();const type=u16(from),n=u16(from+2);if(type===1||type===0x7075||from+4+n>end)bad();from+=4+n;}};
 let p=start,total=0;
 for(let i=0;i<count;i++){
   if(p+46>e||u32(p)!==0x02014b50)bad();
   const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),plain=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),offset=u32(p+42);
   if(!nl||p+46+nl+xl+cl>e||u16(p+34)||flags&0x2041||![0,8].includes(method)||plain>max-total||offset+30>start)bad();
   const name=decoder.decode(bytes.subarray(p+46,p+46+nl));
   if(!/^[A-Za-z0-9_./\[\]-]+$/.test(name)||name.startsWith('/')||name.split('/').includes('..')||names.has(name))bad();
   names.add(name);extra(p+46+nl,xl);
   if(u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method)bad();
   const ln=u16(offset+26),lx=u16(offset+28),begin=offset+30+ln+lx,finish=begin+compressed;
   if(ln!==nl||begin>start||finish>start||decoder.decode(bytes.subarray(offset+30,offset+30+ln))!==name)bad();
   extra(offset+30+ln,lx);
   if(!(flags&8)&&(u32(offset+18)!==compressed||u32(offset+22)!==plain))bad();
   if(ranges.some(([a,b])=>offset<b&&finish>a))bad();ranges.push([offset,finish]);
   const content=bytes.slice(begin,finish);
   let actual=0,text='';
   if(method===0){actual=content.length;if(name.endsWith('.xml'))text=decoder.decode(content);}
   else{
     if(typeof DecompressionStream==='undefined')throw Error('This browser cannot safely inspect XLSX. Use CSV instead.');
     const reader=new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat)).getReader(),xml=new TextDecoder('utf-8',{fatal:true});
     try{for(;;){const chunk=await reader.read();if(chunk.done)break;actual+=chunk.value.length;if(actual>plain||actual>max-total)bad();if(name.endsWith('.xml'))text+=xml.decode(chunk.value,{stream:true});}if(name.endsWith('.xml'))text+=xml.decode();}
     finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
   }
   if(actual!==plain||/<!DOCTYPE|<!ENTITY/i.test(text))bad();
   total+=plain;p+=46+nl+xl+cl;
 }
 if(p!==e||!names.has('[Content_Types].xml')||!names.has('xl/workbook.xml'))bad();
}
export async function readMirrorSheet(file:File,sessionId:string){
 if(!file.size||file.size>2*1024*1024||!/\.(csv|xlsx)$/i.test(file.name))throw Error('Select CSV or XLSX up to 2 MiB');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.csv$/i.test(file.name))return parseMirrorCsv(bytes,sessionId);
 await checkMirrorXlsx(bytes);
 const {default:ExcelJS}=await import('exceljs'),wb=new ExcelJS.Workbook();
 await wb.xlsx.load(bytes.buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);
 const sheet=wb.getWorksheet('Mirror World');
 if(wb.worksheets.length!==1||!sheet||sheet.rowCount>MAX_MIRROR_ROWS+1||sheet.columnCount!==5)throw Error('Expected a single Mirror World worksheet with five columns');
 return parseMirrorSheetCells(Array.from({length:sheet.rowCount},(_,i)=>Array.from({length:5},(_,j)=>sheet.getRow(i+1).getCell(j+1).value)),sessionId);
}
export async function downloadMirrorSheet(rows:MirrorSheetRow[],sessionId:string,format:'csv'|'xlsx'){
 let blob:Blob;
 if(format==='csv')blob=new Blob([encodeMirrorCsv(rows)],{type:'text/csv;charset=utf-8'});
 else{
   const {default:ExcelJS}=await import('exceljs'),wb=new ExcelJS.Workbook(),sheet=wb.addWorksheet('Mirror World');
   sheet.addRows(mirrorSheetCells(rows));sheet.getRow(1).font={bold:true};
   [38,30,10,22,60].forEach((width,i)=>{sheet.getColumn(i+1).width=width;});
   const buffer=await wb.xlsx.writeBuffer();blob=new Blob([buffer as unknown as ArrayBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='mirror-world-'+sessionId+'.'+format;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
