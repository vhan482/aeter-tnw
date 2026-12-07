/** Bounded UTF-8 comma-separated records. No type inference or formula evaluation. */
export function parseCsv(bytes:Uint8Array,maxRows:number,maxColumns:number):string[][]{
  if(!bytes.length||bytes.length>2*1024*1024)throw Error('Select a nonempty CSV up to 2 MiB');
  let text:string;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('CSV must use UTF-8 encoding');}
  if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text))throw Error('Invalid control character in CSV');
  const rows:string[][]=[];let row:string[]=[],value='',state:'start'|'plain'|'quoted'|'closed'='start';
  const pushCell=()=>{row.push(value);if(row.length>maxColumns)throw Error('CSV contains too many columns');value='';state='start';};
  const pushRow=()=>{pushCell();rows.push(row);if(rows.length>maxRows)throw Error('CSV contains too many records');row=[];};
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(state==='quoted'){
      if(ch==='"'){if(text[i+1]==='"'){value+='"';i++;}else state='closed';}
      else value+=ch;
    }else if(ch===',')pushCell();
    else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;pushRow();}
    else if(ch==='"'&&state==='start')state='quoted';
    else if(ch==='"'||state==='closed')throw Error('Malformed CSV quoting');
    else{value+=ch;state='plain';}
  }
  if(state==='quoted')throw Error('Unclosed quoted CSV field');
  if(row.length||value.length||state!=='start')pushRow();
  if(!rows.length)throw Error('CSV has no records');
  return rows;
}
export const supportedExportName=(name:string)=>/\.(csv|xlsx)$/i.test(name);
export const isCsvName=(name:string)=>/\.csv$/i.test(name);
