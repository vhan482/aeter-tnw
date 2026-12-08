import {useMemo,useState} from 'react';
import {normalizeOcrName,type RosterIdentity} from './lib/mirror-ocr';
import {membershipLabel} from './lib/member-membership';
import {nameSuggestions} from './lib/mirror-batch';
export function MirrorMemberPicker({name,memberId,roster,disabled,onChoose}:{name:string;memberId:string;roster:RosterIdentity[];disabled:boolean;onChoose:(id:string)=>void}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const current=roster.find(m=>m.id===memberId);
 const results=useMemo(()=>{
  if(!open)return [];
  const q=normalizeOcrName(query),suggestions=new Set(q?[]:nameSuggestions(name,roster));
  const needle=q||normalizeOcrName(name);
  const hits=roster.flatMap(m=>{
   const names=[m.characterName,...(m.aliases??[])].map(normalizeOcrName);
   const score=names.some(n=>n===needle)?0:names.some(n=>n.startsWith(needle))?1:names.some(n=>n.includes(needle))?2:!q&&suggestions.has(m.characterName)?3:!q?4:99;
   return score===99?[]:[{m,score}];
  }).sort((a,b)=>a.score-b.score||a.m.characterName.localeCompare(b.m.characterName)||a.m.id.localeCompare(b.m.id));
  return hits;
 },[open,query,name,roster]);
 return <div className="mirror-member-picker">
  <button type="button" aria-expanded={open} disabled={disabled} onClick={()=>{setOpen(v=>!v);setQuery('');}}>{current?current.characterName:memberId?'Unavailable member':'Find member'}</button>
  {open&&<div className="mirror-member-options">
    <label className="roster-field">Search registry names or aliases<input autoFocus value={query} maxLength={128} disabled={disabled} onChange={e=>setQuery(e.target.value)} placeholder="Type a character name"/></label>
    <small>{query?results.length+' matches':'Suggestions first; type to search all loaded members'}</small>
    <div className="mirror-member-results">{results.slice(0,20).map(({m,score})=><button type="button" key={m.id} disabled={disabled} aria-pressed={m.id===memberId} onClick={()=>{onChoose(m.id);setOpen(false);}}><strong>{m.characterName}</strong><small>{membershipLabel(m.memberStatus)} · {m.membershipEligibility??'eligibility unknown'}{!query&&score===3?' · Similar name, verify':''}</small></button>)}</div>
    {!results.length&&<small>No matching registry member. Try another spelling.</small>}
    {results.length>20&&<small>First 20 shown; narrow your search.</small>}
    <button type="button" disabled={disabled||!memberId} onClick={()=>{onChoose('');setOpen(false);}}>Clear match</button>
    <button type="button" onClick={()=>setOpen(false)}>Close</button>
  </div>}
 </div>;
}
