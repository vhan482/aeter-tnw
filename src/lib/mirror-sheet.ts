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
 const headers=cells[0]??[];
 if(cells.length>MAX_MIRROR_ROWS+1||headers.length<3||headers.length>5||
    headers.some(h=>typeof h!=='string'||!mirrorHeaders.some(known=>known===h))||
    new Set(headers).size!==headers.length||!['Player','Rank','Displayed Damage'].every(h=>headers.includes(h)))
   throw Error('Expected Player, Rank and Displayed Damage; Session ID and Source Reference are optional (200 rows max)');
 const out:MirrorSheetRow[]=[];
 for(let i=1;i<cells.length;i++){
   const r=cells[i];if(r.every(v=>v==null||v===''))continue;
   if(r.length!==headers.length)throw Error('Row '+(i+1)+': expected '+headers.length+' columns');
   function str(h:string,max:number,allowEmpty=false,allowNumber=false){
     const j=headers.indexOf(h),value=j<0?undefined:r[j];let s=value==null&&allowEmpty?'':typeof value==='string'?value:allowNumber&&typeof value==='number'&&Number.isSafeInteger(value)?String(value):null;
     if(s===null)throw Error('Row '+(i+1)+': use plain text/whole numbers, no formulas');
     if(csv)s=unescapeCsv(s);
     s=s.trim().normalize('NFC');
     if((!allowEmpty&&!s)||s.length>max||/[\x00-\x1f\x7f]/.test(s))throw Error('Row '+(i+1)+': invalid '+h);
     return s;
   }
   const id=str('Session ID',36,true),player=str('Player',128),rank=str('Rank',3,true,true),damageRaw=str('Displayed Damage',32,false,true),sourceReference=str('Source Reference',255,true);
   if(id&&id!==sessionId)throw Error('Row '+(i+1)+': session does not match the selected Mirror World session');
   if(!validRank(rank)||!validDamage(damageRaw)||(sourceReference&&sourceReference.length<3))throw Error('Row '+(i+1)+': invalid rank, displayed damage or source');
   out.push({sessionId,player,rank,damageRaw,sourceReference});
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
 const xmlParts=new Map<string,string>();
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
   if(method===0){actual=content.length;if((name.endsWith('.xml')||name.endsWith('.rels')))text=decoder.decode(content);}
   else{
     if(typeof DecompressionStream==='undefined')throw Error('This browser cannot safely inspect XLSX. Use CSV instead.');
     const reader=new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat)).getReader(),xml=new TextDecoder('utf-8',{fatal:true});
     try{for(;;){const chunk=await reader.read();if(chunk.done)break;actual+=chunk.value.length;if(actual>plain||actual>max-total)bad();if((name.endsWith('.xml')||name.endsWith('.rels')))text+=xml.decode(chunk.value,{stream:true});}if((name.endsWith('.xml')||name.endsWith('.rels')))text+=xml.decode();}
     finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
   }
   if(actual!==plain||/<!DOCTYPE|<!ENTITY/i.test(text))bad();
   if(name.endsWith('.xml')||name.endsWith('.rels'))xmlParts.set(name,text);
   total+=plain;p+=46+nl+xl+cl;
 }
 if(p!==e||!names.has('[Content_Types].xml')||!names.has('xl/workbook.xml'))bad();
 return xmlParts;
}
/** Restricted namespace-aware fallback for ordinary text-only XLSX worksheets.
 * Only consumes XML already bounded and checked by the ZIP preflight. */
export function readMirrorXml(parts:Map<string,string>):unknown[][]{
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const relNs='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const pkgNs='http://schemas.openxmlformats.org/package/2006/relationships';
 const fail=()=>{throw Error('Unsupported spreadsheet layout. Export as UTF-8 CSV and try again.');};
 function xml(path:string,root:string,namespace:string){
   const source=parts.get(path);if(source===undefined)throw Error('Required workbook XML is missing; use CSV instead');
   const d=new DOMParser().parseFromString(source,'application/xml');
   if(d.getElementsByTagName('parsererror').length||d.documentElement.localName!==root||d.documentElement.namespaceURI!==namespace)fail();
   return d;
 }
 const wb=xml('xl/workbook.xml','workbook',ns),sheets=wb.getElementsByTagNameNS(ns,'sheet');
 if(sheets.length!==1)fail();
 const relationships=xml('xl/_rels/workbook.xml.rels','Relationships',pkgNs);
 const sheetId=sheets[0].getAttributeNS(relNs,'id');
 const relations=Array.from(relationships.getElementsByTagNameNS(pkgNs,'Relationship'));
 const rel=relations.filter(e=>e.getAttribute('Id')===sheetId);
 if(rel.length!==1||rel[0].getAttribute('TargetMode')==='External'||rel[0].getAttribute('Type')!==relNs+'/worksheet')fail();
 const target=rel[0].getAttribute('Target')??'';
 const path=target.startsWith('/')?target.slice(1):'xl/'+target;
 if(!/^xl\/worksheets\/[A-Za-z0-9_-]+\.xml$/.test(path))fail();
 const sheet=xml(path,'worksheet',ns);
 const stringParts=(node:Element)=>Array.from(node.children).filter(e=>e.namespaceURI===ns&&(e.localName==='t'||e.localName==='r')).map(e=>e.localName==='t'?e.textContent??'':Array.from(e.children).filter(t=>t.namespaceURI===ns&&t.localName==='t').map(t=>t.textContent??'').join('')).join('');
 const shared=parts.has('xl/sharedStrings.xml')?Array.from(xml('xl/sharedStrings.xml','sst',ns).getElementsByTagNameNS(ns,'si'),stringParts):[];
 const data=sheet.getElementsByTagNameNS(ns,'sheetData');if(data.length!==1)fail();
 const cells:unknown[][]=[],seen=new Set<string>();
 let width=0;
 for(const cell of Array.from(data[0].getElementsByTagNameNS(ns,'c'))){
   if(cell.getElementsByTagNameNS(ns,'f').length)throw Error('Formulas are not accepted; use plain values');
   const value=cell.getElementsByTagNameNS(ns,'v')[0]?.textContent??'';
   const inline=cell.getElementsByTagNameNS(ns,'is')[0];
   if(!value&&!inline)continue;
   const ref=cell.getAttribute('r')??'',m=/^([A-E])([1-9][0-9]{0,2})$/.exec(ref);
   if(!m||seen.has(ref))throw Error('Spreadsheet exceeds the supported five columns or 200 data rows');
   const row=Number(m[2])-1,col=m[1].charCodeAt(0)-65;
   if(row>MAX_MIRROR_ROWS)fail();seen.add(ref);width=Math.max(width,col+1);
   const type=cell.getAttribute('t')??'n';
   let result:string|number;
   if(type==='inlineStr'&&inline)result=stringParts(inline);
   else if(type==='s'&&/^\d+$/.test(value)&&Number(value)<shared.length)result=shared[Number(value)];
   else if(type==='str')result=value;
   else if(type==='n'&&/^\d+$/.test(value)&&Number.isSafeInteger(Number(value)))result=Number(value);
   else throw Error('Use plain text or whole numbers in the spreadsheet');
   while(cells.length<=row)cells.push([]);
   cells[row][col]=result;
 }
 return cells.map(row=>Array.from({length:width},(_,i)=>row[i]??''));
}
export async function readMirrorSheet(file:File,sessionId:string){
 if(!file.size||file.size>2*1024*1024||!/\.(csv|xlsx)$/i.test(file.name))throw Error('Select CSV or XLSX up to 2 MiB');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.csv$/i.test(file.name))return parseMirrorCsv(bytes,sessionId);
 const parts=await checkMirrorXlsx(bytes);
 const {default:ExcelJS}=await import('exceljs'),wb=new ExcelJS.Workbook();
 try{await wb.xlsx.load(bytes.buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);}
 catch{ return parseMirrorSheetCells(readMirrorXml(parts),sessionId); }
 const sheet=wb.worksheets[0];
 if(wb.worksheets.length!==1||!sheet||sheet.rowCount>MAX_MIRROR_ROWS+1||sheet.columnCount>5)throw Error('Expected one worksheet with at most five columns and 200 data rows');
 return parseMirrorSheetCells(Array.from({length:sheet.rowCount},(_,i)=>Array.from({length:sheet.columnCount},(_,j)=>sheet.getRow(i+1).getCell(j+1).value)),sessionId);
}
export async function downloadMirrorSheet(rows:MirrorSheetRow[],sessionId:string,format:'csv'|'xlsx'){
 let blob:Blob;
 if(format==='csv')blob=new Blob([encodeMirrorCsv(rows)],{type:'text/csv;charset=utf-8'});
 else{
   const {default:ExcelJS}=await import('exceljs'),wb=new ExcelJS.Workbook(),sheet=wb.addWorksheet('Mirror World');
   sheet.addRows(rows.length?mirrorSheetCells(rows):[['Player','Rank','Displayed Damage','Source Reference']]);sheet.getRow(1).font={bold:true};
   (rows.length?[38,30,10,22,60]:[30,10,22,60]).forEach((width,i)=>{sheet.getColumn(i+1).width=width;});
   const buffer=await wb.xlsx.writeBuffer();blob=new Blob([buffer as unknown as ArrayBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='mirror-world-'+sessionId+'.'+format;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
