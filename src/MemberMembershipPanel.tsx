import {useEffect,useState} from 'react';
import {membershipLabel,membershipLabels,requestMembershipChange,type MembershipIdentity,type MembershipStatus} from './lib/member-membership';
type History={from:MembershipStatus;to:MembershipStatus;effectiveOn:string;reason:string;recordedAt:string;actorId:string|null};
export function MemberMembershipPanel({member,role,onExpired,onChanged}:{member:MembershipIdentity;role:'GUILD_LEADER'|'OFFICER'|'CLERK';onExpired:()=>void;onChanged:()=>Promise<void>}){
 const [history,setHistory]=useState<History[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[status,setStatus]=useState<MembershipStatus>('ACTIVE');
 const [reload,setReload]=useState(0);
 useEffect(()=>{
   let current=true;setLoading(true);setHistory([]);setError('');
   void fetch('/api/management/members/'+member.id+'/membership',{credentials:'same-origin',cache:'no-store'}).then(async res=>{
     if(res.status===401)onExpired();if(!res.ok)throw Error('Membership history unavailable');
     return res.json() as Promise<{history:History[]}>;
   }).then(data=>{if(current)setHistory(data.history);}).catch(e=>{if(current)setError(e instanceof Error?e.message:'Could not load membership history');}).finally(()=>{if(current)setLoading(false);});
   return()=>{current=false;};
 },[member.id,member.version,onExpired,reload]);
 async function change(){
   setBusy(true);setError('');setNotice('');
   try{if(await requestMembershipChange(member,status,onExpired)){setNotice('Membership updated. Saved performance has been retained.');setReload(v=>v+1);await onChanged();}}
   catch(e){setError(e instanceof Error?e.message:'Membership change failed');}
   finally{setBusy(false);}
 }
 const canChange=role!=='CLERK'&&(member.memberStatus!=='REMOVED'||role==='GUILD_LEADER');
 return <details className="roster-card officer-secondary"><summary>Membership management · {membershipLabel(member.memberStatus)}</summary>
 <p className="roster-note">Record confirmed changes only. Former members are excluded from current roster exports and bulk encounter review. Prior performance is retained.</p>
 {error&&<p role="alert" className="roster-error">{error}</p>}{notice&&<p role="status" className="roster-success">{notice}</p>}
 {canChange&&<div className="roster-row-actions"><label className="roster-field">New membership status<select value={status} disabled={busy} onChange={e=>setStatus(e.target.value as MembershipStatus)}>{Object.entries(membershipLabels).filter(([key])=>key!=='REMOVED'||role==='GUILD_LEADER').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><button type="button" disabled={busy||loading||!!error||(status===member.memberStatus&&history.length>0)} onClick={()=>void change()}>Record confirmed change</button></div>}
 <h3>Membership history</h3>{loading?<p>Loading membership history…</p>:history.length?<div className="roster-table-wrap"><table><thead><tr><th>Effective date (Manila)</th><th>Status change</th><th>Reason</th></tr></thead><tbody>{history.map((item,i)=><tr key={item.recordedAt+':'+i}><td>{item.effectiveOn}</td><td>{membershipLabel(item.from)} → {membershipLabel(item.to)}</td><td>{item.reason}</td></tr>)}</tbody></table></div>:<p className="roster-note">No dated membership transitions recorded. Do not assume a departure or return date from earlier edits.</p>}
 </details>;
}
