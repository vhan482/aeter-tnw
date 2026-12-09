/** Only exact, already-reviewed source labels are candidates. No identity write. */
export type SourceSummary={opponentGuild:unknown;rowCount:unknown;actualCount:unknown;pairs:unknown};
export type Candidate={kind:'candidate';label:string}|{kind:'review';reason:'invalid-metadata'|'invalid-rows'|'guild-mismatch'};
function canonicalLabel(value:unknown):value is string{
 return typeof value==='string'&&value.length>0&&value.length<=128&&value===value.trim()&&value===value.normalize('NFC')&&!/[\u0000-\u001f\u007f]/.test(value);
}
export function classifyOpponentSource(source:SourceSummary):Candidate{
 const label=source.opponentGuild;
 if(!canonicalLabel(label)||label.toLowerCase()==='aeternum')return {kind:'review',reason:'invalid-metadata'};
 if(typeof source.rowCount!=='number'||!Number.isInteger(source.rowCount)||source.rowCount<4||source.rowCount>2000||source.actualCount!==source.rowCount||!Array.isArray(source.pairs)||source.pairs.length!==4)return {kind:'review',reason:'invalid-rows'};
 const expected=new Set([JSON.stringify(['Aeternum','MAIN']),JSON.stringify(['Aeternum','SUB']),JSON.stringify([label,'MAIN']),JSON.stringify([label,'SUB'])]);
 for(const pair of source.pairs){
  if(!Array.isArray(pair)||pair.length!==2||!canonicalLabel(pair[0])||(pair[1]!=='MAIN'&&pair[1]!=='SUB'))return {kind:'review',reason:'invalid-rows'};
  if(!expected.delete(JSON.stringify(pair)))return {kind:'review',reason:'guild-mismatch'};
 }
 return expected.size?{kind:'review',reason:'guild-mismatch'}:{kind:'candidate',label};
}
/** Similar-looking case variants are flagged, never merged. */
export function countCaseVariantGroups(labels:Iterable<string>):number{
 const groups=new Map<string,Set<string>>();
 for(const label of labels){const key=label.toLowerCase();const group=groups.get(key)??new Set<string>();group.add(label);groups.set(key,group);}
 return [...groups.values()].filter(g=>g.size>1).length;
}
