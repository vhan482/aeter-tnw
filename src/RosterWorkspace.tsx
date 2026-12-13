import { useEffect, useMemo, useState, useRef, type FormEvent } from 'react';
import './roster-workspace.css';
import './workspace-buttons.css';
import './officer-first.css';
import {ClassBadge,classAccent} from './ClassBadge';
import {StrategicRoster} from './StrategicRoster';
import {TacticalBoard} from './TacticalBoard';
import { MirrorWorldView } from './MirrorWorldWorkspace';
import {DuplicateEnrollmentReview} from './DuplicateEnrollmentReview';
import {RegistrySnapshotSync,type RegistrySyncPlan} from './RegistrySnapshotSync';
import {RegistryClassComposition} from './RegistryClassComposition';
import {knownGearScore} from './lib/member-export';
import {emptyRegistryFilters,filterRegistry,registryOptions,registryFields,unknownFilter,type RegistryFilters} from './lib/registry-filters';
import {RivalWhalePanel,whaleRequest} from './RegistryWhalePanel';
import type {WhaleIdentity} from './lib/league-whales';
import {MemberMembershipPanel} from './MemberMembershipPanel';
import {membershipLabels,isFormer,type MembershipStatus} from './lib/member-membership';
import {MemberPerformanceProfile} from './MemberPerformanceProfile';
import {MemberMirrorProfile} from './MemberMirrorProfile';
import {MemberPvpOverview} from './MemberPvpOverview';
import {MemberGrowthView} from './MemberGrowthWorkspace';
import { GuildLeagueView } from './GuildLeagueWorkspace';

type Role = 'GUILD_LEADER' | 'OFFICER' | 'CLERK';
type Officer = { id:string; username:string; displayName:string; role:Role };
type Status = MembershipStatus;
type Member = {
  id:string; characterName:string; jobClass:string|null; guildRole:string|null; combatRole:string|null;
  memberStatus:Status; joinedOn:string|null; legacyId:string|null; version:number;
};
type MemberBody = Omit<Member,'id'|'legacyId'|'version'>;
type LegacyCandidate = MemberBody & { legacyId:string };
const initial: MemberBody = {
  characterName:'',jobClass:null,guildRole:null,combatRole:null,memberStatus:'ACTIVE',joinedOn:null
};
const labels:Record<Status,string>=membershipLabels;
const roles=['DPS','Tank','Healer','Support','Flex'];
async function call<T>(path:string,options:RequestInit={},onExpired?:()=>void):Promise<T>{
  const res=await fetch(path,{
    credentials:'same-origin',cache:'no-store',...options,
    headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}
  });
  if(res.status===401)onExpired?.();
  if(!res.ok){
    const body=await res.json().catch(()=>({})) as {error?:string};
    throw new Error(body.error||`Request failed (${res.status})`);
  }
  return res.status===204 ? undefined as T : res.json() as Promise<T>;
}
function clean(value:string):string|null{return value.trim()||null;}
function legacyRoster():LegacyCandidate[]{
  // Reads only on a deliberate user action; never imports or deletes the original data automatically.
  const raw=localStorage.getItem('tnw-guild-ops-v1');
  if(!raw) return [];
  const obj=JSON.parse(raw) as {Members?:unknown};
  if(!Array.isArray(obj.Members))throw new Error('Legacy browser Members list was not found');
  if(obj.Members.length>250)throw new Error('More than 250 members; split and review outside this one-time import');
  return obj.Members.map((entry:unknown,index:number)=>{
    if(!entry || typeof entry!=='object')throw new Error(`Invalid legacy row ${index+1}`);
    const row=entry as Record<string,unknown>;
    const field=(key:string)=>typeof row[key]==='string'?String(row[key]).trim():'';
    const status:Record<string,Status>={'Active':'ACTIVE','Inactive':'INACTIVE','On Leave':'ON_LEAVE','Left':'LEFT','Removed':'REMOVED'};
    const characterName=field('Character Name'), legacyId=field('Member ID');
    if(!characterName||!legacyId)throw new Error(`Missing member name or legacy ID in row ${index+1}`);
    if(!status[field('Status')] && field('Status'))throw new Error(`Unknown status for ${characterName}`);
    return {
      legacyId,characterName,jobClass:clean(field('Class')),
      guildRole:clean(field('Guild Rank')),combatRole:clean(field('Role')),
      memberStatus:status[field('Status')]||'ACTIVE',
      joinedOn:clean(field('Joined Date'))
    };
  });
}
function memberPayload(member:MemberBody):MemberBody {
  return {
    characterName:member.characterName.trim(),jobClass:member.jobClass,
    guildRole:member.guildRole,combatRole:member.combatRole,
    memberStatus:member.memberStatus,joinedOn:member.joinedOn
  };
}
function Field({title,value,onChange}:{title:string;value:string|null;onChange:(s:string)=>void}) {
  return <label className="roster-field"><span>{title}</span>
    <input value={value??''} onChange={e=>onChange(e.target.value)} maxLength={128}/></label>;
}
export default function RosterWorkspace({officer,onSignOut,onManageOfficers,onChangePassword,onExpired}:{
  officer:Officer;onSignOut:()=>void;onManageOfficers:()=>void;onChangePassword:()=>void;onExpired:()=>void
}){
  const [section,setSection]=useState<'members'|'growth'|'mirror'|'league'|'planner'|'tactical'>('members');
  const plannerDirty=useRef(false);
  const tacticalDirty=useRef(false);
  function navigate(next:typeof section){if(section==='planner'&&next!=='planner'&&plannerDirty.current&&!window.confirm('Discard unsaved formation changes?'))return;if(section==='tactical'&&next!=='tactical'&&tacticalDirty.current&&!window.confirm('Discard unsaved tactical strategy changes on both battlefields?'))return;setSection(next);}
  const [members,setMembers]=useState<Member[]>([]);
  const [total,setTotal]=useState(0);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [advanced,setAdvanced]=useState(false);
  const [profileTab,setProfileTab]=useState<'overview'|'league'|'mirror'>('overview');
  const [filters,setFilters]=useState<RegistryFilters>({...emptyRegistryFilters,status:'current'});
  const [registryPage,setRegistryPage]=useState(0);
  function changeFilter<K extends keyof RegistryFilters>(key:K,value:RegistryFilters[K]){setFilters(old=>({...old,[key]:value}));setRegistryPage(0);}
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [editing,setEditing]=useState(false);
  const [form,setForm]=useState<MemberBody>(initial);
  const [adding,setAdding]=useState(false);
  const [legacy,setLegacy]=useState<LegacyCandidate[]|null>(null);
  const [showImport,setShowImport]=useState(false);
  const [approval,setApproval]=useState(false);
  const [syncPlan,setSyncPlan]=useState<RegistrySyncPlan|null>(null);
  const [syncRefresh,setSyncRefresh]=useState(0);
  const [duplicateOriginal,setDuplicateOriginal]=useState<string|null>(null);
  const [whaleNames,setWhaleNames]=useState<Set<string>>(new Set());
  const [whaleReady,setWhaleReady]=useState(false),[whaleBusy,setWhaleBusy]=useState(false),[whaleError,setWhaleError]=useState(''),[whaleVersion,setWhaleVersion]=useState(0),[whaleReload,setWhaleReload]=useState(0);
  const isWhale=(m:Member)=>whaleNames.has(m.characterName.trim().normalize('NFC'));
  useEffect(()=>{
    if(section!=='members')return;
    let cancelled=false;setWhaleReady(false);setWhaleError('');
    void whaleRequest<{tags:WhaleIdentity[]}>('/registry-whales',onExpired).then(data=>{if(!cancelled){setWhaleNames(new Set(data.tags.map(t=>t.player)));setWhaleReady(true);}}).catch(e=>{if(!cancelled)setWhaleError(e.message);});
    return ()=>{cancelled=true;};
  },[section,onExpired,whaleReload,syncRefresh]);
  async function toggleRegistryWhale(m:Member){
    if(!whaleReady||whaleBusy)return;
    setWhaleBusy(true);setWhaleError('');
    try{
      const result=await whaleRequest<WhaleIdentity&{marked:boolean}>('/registry-whales/'+m.id,onExpired,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({marked:!isWhale(m)})});
      setWhaleNames(old=>{const next=new Set(old);if(result.marked)next.add(result.player);else next.delete(result.player);return next;});
      setWhaleVersion(v=>v+1);
    }catch(e){setWhaleError(e instanceof Error?e.message:'Unable to update whale tag');}
    finally{setWhaleBusy(false);}
  }
  const observations=useMemo(()=>new Map((syncPlan?.entries??[]).filter(r=>r.state==='matched'&&r.memberId).map(r=>[r.memberId!,r.row])),[syncPlan]);
  const membershipCandidates=syncPlan?.snapshot?members.filter(m=>isFormer(m.memberStatus)?observations.has(m.id):!observations.has(m.id)):[];
  const mergeOriginal=membershipCandidates.find(m=>m.id===duplicateOriginal&&!isFormer(m.memberStatus));
  const mergeCandidates=members.filter(m=>m.memberStatus==='ACTIVE'&&syncPlan?.entries.some(e=>e.memberId===m.id&&e.state==='matched'&&!e.reason));
  const selected=members.find(m=>m.id===selectedId)||null;
  const filtered=useMemo(()=>filterRegistry(members,observations,whaleReady?filters:{...filters,whale:''},whaleNames),[members,observations,filters,whaleNames,whaleReady]);
  const filterOptions=useMemo(()=>({job:registryOptions(members,observations,'job'),role:registryOptions(members,observations,'role'),position:registryOptions(members,observations,'position')}),[members,observations]);
  const page=Math.min(registryPage,Math.max(0,Math.ceil(filtered.length/25)-1));
  const shown=filtered.slice(page*25,(page+1)*25);
  const filtering=Object.keys(emptyRegistryFilters).some(k=>filters[k as keyof RegistryFilters]!== (k==='status'?'current':emptyRegistryFilters[k as keyof RegistryFilters]));

  // Registry filters cover the entire loaded roster, not merely its first API page.
  async function fetchRegistry(){
    const first=await call<{members:Member[];total:number}>('/api/management/members?limit=250',{},onExpired);
    const all=[...first.members],seen=new Set(all.map(m=>m.id));
    let offset=250,total=first.total;
    while(offset<total&&offset<=10000){
      const next=await call<{members:Member[];total:number}>('/api/management/members?limit=250&offset='+offset,{},onExpired);
      for(const m of next.members)if(!seen.has(m.id)){seen.add(m.id);all.push(m);}
      total=next.total;
      if(next.members.length<250)break;
      offset+=250;
    }
    return {members:all,total};
  }
  async function loadMembers(keepSelected=true) {
    const data=await fetchRegistry();
    setMembers(data.members);setTotal(data.total);setSyncRefresh(v=>v+1);
    if(!keepSelected)setSelectedId(null);
    else setSelectedId(old=>old && data.members.some(m=>m.id===old)?old:null);
  }
  useEffect(()=>{
    let mounted=true;
    void fetchRegistry()
      .then(data=>{if(mounted){setMembers(data.members);setTotal(data.total);}})
      .catch(e=>{if(mounted)setError(e instanceof Error?e.message:'Could not load guild roster');})
      .finally(()=>{if(mounted)setLoading(false);});
    return ()=>{mounted=false;};
  },[onExpired,section]);

  async function exportCurrentMembers(){
    setBusy(true);setError('');setMessage('');
    try{
      const data=await fetchRegistry();
      if(data.total>data.members.length)throw Error('Current roster is incomplete; reload before exporting.');
      const current=data.members.filter(m=>!isFormer(m.memberStatus)&&m.memberStatus in membershipLabels);
      const quote=(s:string)=>'"'+(/^[\s]*[=+\-@]|^[\t\r\n']/.test(s)?"'"+s:s).replaceAll('"','""')+'"';
      const cells=[['Player','Class','Combat Role','Guild Rank','Membership','Joined On'],...current.map(m=>[m.characterName,m.jobClass??'',m.combatRole??'',m.guildRole??'',labels[m.memberStatus]??m.memberStatus,m.joinedOn??''])];
      const url=URL.createObjectURL(new Blob(['\uFEFF'+cells.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download='aeternum-current-members.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setMessage('Exported '+current.length+' current member profiles. Former members excluded.');
    }catch(e){setError(e instanceof Error?e.message:'Roster export failed');}finally{setBusy(false);}
  }
  function edit(member:Member){
    setSelectedId(member.id);setForm({
      characterName:member.characterName,jobClass:member.jobClass,
      guildRole:member.guildRole,combatRole:member.combatRole,
      memberStatus:member.memberStatus,joinedOn:member.joinedOn
    });setEditing(true);setAdding(false);setError('');setMessage('');
  }
  function startNew(){
    setAdding(true);setEditing(false);setProfileTab('overview');setForm({...initial});setError('');setMessage('');
  }
  async function submitMember(e:FormEvent){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    try{
      if(editing&&selected){
        await call(`/api/management/members/${selected.id}`,{
          method:'PATCH',body:JSON.stringify({...memberPayload(form),version:selected.version})
        },onExpired);
      } else {
        const data=await call<{member:Member}>('/api/management/members',{
          method:'POST',body:JSON.stringify(memberPayload(form))
        },onExpired);
        setSelectedId(data.member.id);
      }
      setAdding(false);setEditing(false);await loadMembers();
      setMessage('Member saved.');
    }catch(e){setError(e instanceof Error?e.message:'Unable to save member');}
    finally{setBusy(false);}
  }
  function previewLegacy(){
    setError('');setMessage('');
    try{
      const rows=legacyRoster();
      if(!rows.length){setError('No browser-local Members records found on this device.');return;}
      const names=rows.map(r=>r.characterName.toLocaleLowerCase()),ids=rows.map(r=>r.legacyId);
      if(new Set(names).size!==names.length||new Set(ids).size!==ids.length)throw new Error('Duplicate character names or IDs in browser roster. Resolve before import.');
      setLegacy(rows);setShowImport(true);setApproval(false);
    }catch(e){setError(e instanceof Error?e.message:'Cannot preview legacy roster');}
  }
  async function importLegacy(){
    if(!legacy||!approval||total!==0)return;
    if(!window.confirm(`Import ${legacy.length} member profiles into the empty server roster? This will not import Gear, Attendance, Performance or Evidence.`))return;
    setBusy(true);setError('');setMessage('');
    try{
      const result=await call<{imported:number}>('/api/management/roster-import',{
        method:'POST',body:JSON.stringify({members:legacy})
      },onExpired);
      await loadMembers(false);setShowImport(false);setLegacy(null);setApproval(false);
      setMessage(`Imported ${result.imported} roster profiles. Original browser data remains unchanged. Review names before continuing.`);
    }catch(e){setError(e instanceof Error?e.message:'Import rejected');}
    finally{setBusy(false);}
  }
  return <div className="roster-shell">
    <aside className="roster-sidebar">
      <div className="roster-brand"><span className="roster-mark">⚔</span><div><strong>AETERNUM</strong><small>Guild Operations</small></div></div>
      <span className="roster-section-label">MANAGEMENT</span>
      <nav className="roster-primary-nav" aria-label="Guild navigation">
      <button type="button" aria-current={section==='members'||section==='growth'?'page':undefined} className={section==='members'||section==='growth'?'roster-nav-active':'roster-nav-muted'} onClick={()=>{if(section!=='members'&&section!=='growth')navigate('members');}}>▦ <span>Members</span></button>
      <button type="button" aria-current={section==='mirror'?'page':undefined} className={section==='mirror'?'roster-nav-active':'roster-nav-muted'}
        onClick={()=>navigate('mirror')}>⚒ <span>Mirror World</span></button>
      <button type="button" aria-current={section==='league'?'page':undefined} className={section==='league'?'roster-nav-active':'roster-nav-muted'}
        onClick={()=>navigate('league')}>⚑ <span>Guild League</span></button>
      <button type="button" aria-current={section==='planner'?'page':undefined} className={section==='planner'?'roster-nav-active':'roster-nav-muted'} onClick={()=>navigate('planner')}>◇ <span>Strategic Command</span></button>
      <button type="button" aria-current={section==='tactical'?'page':undefined} className={section==='tactical'?'roster-nav-active':'roster-nav-muted'} onClick={()=>navigate('tactical')}>▧ <span>Tactical Whiteboard</span></button>
      <div className="roster-nav-muted roster-upcoming">◈ <span>Guild Siege — upcoming</span></div>
      </nav>
      <div className="roster-side-foot">
        <details className="roster-account"><summary><strong>{officer.displayName}</strong><small>My account</small></summary><div className="roster-account-actions"><small>{officer.role==='GUILD_LEADER'?'Guild Leader':officer.role==='OFFICER'?'Officer':'Clerk'} · @{officer.username}</small>
        {officer.role==='GUILD_LEADER'&&<button onClick={onManageOfficers}>Manage officer accounts</button>}
        <button onClick={onChangePassword}>Change password</button>
        <button onClick={onSignOut}>Sign out</button>
        </div></details>
      </div>
    </aside>
    <main className="roster-main">
      {(section==='members'||section==='growth')&&<nav className="roster-member-views" aria-label="Members workspace">
        <button type="button" aria-pressed={section==='members'} onClick={()=>{if((editing||adding)&&!window.confirm('Discard unsaved member changes?'))return;setSelectedId(null);setAdding(false);setEditing(false);setSection('members');}}>Member Registry</button>
        <button type="button" aria-pressed={section==='growth'} onClick={()=>navigate('growth')}>Guild Dossier</button>
      </nav>}
      {section==='members'?<>
      <header className="roster-top">
        <div><span className="roster-eyebrow">GUILD COMMAND CENTER / ROSTER</span><h1>Member Registry</h1>
          <p>Explore your guild members, classes and recorded performance.</p></div>
      </header>
      {error&&<div className="roster-error" role="alert">{error}<button onClick={()=>setError('')}>Dismiss</button></div>}
      {message&&<div className="roster-success" role="status">{message}<button onClick={()=>setMessage('')}>Dismiss</button></div>}
      <div hidden={!!selected||adding||editing}>
      <RegistryClassComposition members={members} observations={observations} total={total} loading={loading} snapshotAvailable={!!syncPlan?.snapshot} selectedClass={filters.status==='ACTIVE'?filters.job:null} onClass={key=>{setFilters({...emptyRegistryFilters,status:'ACTIVE',job:key});setRegistryPage(0);}}/>
      <RegistrySnapshotSync onExpired={onExpired} onPlan={setSyncPlan} onSynced={()=>loadMembers()} refreshToken={syncRefresh}/>
      {syncPlan?.snapshot&&membershipCandidates.length>0&&<details className="roster-card officer-secondary"><summary>Review possible membership changes ({membershipCandidates.length})</summary><p className="roster-note">Compare the latest Dossier with the registry. A missing exact match does not prove departure; the source may be partial or the player may have renamed. A former member appearing in a snapshot does not prove rejoining. For a renamed character that was already enrolled, use Changed name / merge. Otherwise review the profile for confirmed membership changes.</p><div className="roster-table-wrap"><table><thead><tr><th>Player</th><th>Current status</th><th>Snapshot observation</th><th></th></tr></thead><tbody>{membershipCandidates.map(m=><tr key={m.id}><td>{m.characterName}</td><td>{labels[m.memberStatus]}</td><td>{observations.has(m.id)?'Present in latest snapshot':'No exact registry match in latest snapshot'}</td><td><button type="button" onClick={()=>{setSelectedId(m.id);setAdding(false);setEditing(false);setProfileTab('overview');}}>Review profile</button>{officer.role==='GUILD_LEADER'&&!isFormer(m.memberStatus)&&<button type="button" disabled={busy} onClick={()=>setDuplicateOriginal(m.id)}>Changed name / merge</button>}</td></tr>)}</tbody></table></div>{mergeOriginal&&syncPlan.snapshot&&<DuplicateEnrollmentReview key={mergeOriginal.id+':'+syncPlan.snapshot.id} original={mergeOriginal} candidates={mergeCandidates} snapshotId={syncPlan.snapshot.id} onExpired={onExpired} onClose={()=>setDuplicateOriginal(null)} onApplied={async()=>{await loadMembers();setMessage('Duplicate enrollment corrected. Original member history and assignments retained.');}}/>}</details>}
      </div>
      <div className="roster-layout registry-wide">
        <section className="roster-card roster-registry" hidden={!!selected||adding||editing}>
          <div className="roster-card-title"><div><h2>Guild roster</h2><p>Find current or former members and open their performance profiles. Current members shown by default.</p></div><div className="roster-row-actions"><button type="button" disabled={busy||loading} onClick={()=>void exportCurrentMembers()}>Export current members</button><button onClick={startNew}>+ Add member</button></div></div>
          <div className="registry-filters">
            <label className="roster-field registry-filter-search">Search member<input value={filters.search} onChange={e=>changeFilter('search',e.target.value)} placeholder="Search character name…" /></label>
            <label className="roster-field">Class<select value={filters.job} onChange={e=>changeFilter('job',e.target.value)}><option value="">All classes</option>{filterOptions.job.map(value=><option key={value} value={value}>{value===unknownFilter?'Unknown class':value.slice(6)}</option>)}</select></label>
            <label className="roster-field">Sort by<select value={filters.sort} onChange={e=>changeFilter('sort',e.target.value)}><option value="name">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="gr-desc">Highest GR</option><option value="gr-asc">Lowest GR</option></select></label>
          </div>
          <button type="button" aria-expanded={advanced} aria-controls="registry-advanced" onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide additional filters':'More filters'}{filters.role||filters.position||filters.status!=='current'||filters.score||filters.whale||filters.snapshotOnly?' · Active':''}</button>
          <div id="registry-advanced" hidden={!advanced} className="registry-advanced">
            {(['role','position'] as const).map(field=><label key={field} className="roster-field">{field==='role'?'Combat role':'Guild position'}<select value={filters[field]} onChange={e=>changeFilter(field,e.target.value)}><option value="">All</option>{filterOptions[field].map(value=><option key={value} value={value}>{value===unknownFilter?'Unknown / unassigned':value.slice(6)}</option>)}</select></label>)}
            <label className="roster-field">Status<select value={filters.status} onChange={e=>changeFilter('status',e.target.value)}><option value="current">Current members</option><option value="former">Former members</option><option value="">All statuses</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
            <label className="roster-field">Dossier GR<select value={filters.score} onChange={e=>changeFilter('score',e.target.value)}><option value="">All scores</option><option value="known">Known GR</option><option value="unknown">Unknown / zero GR</option></select></label>
            <label className="roster-field">Whale designation<select disabled={!whaleReady} value={filters.whale} onChange={e=>changeFilter('whale',e.target.value)}><option value="">All members</option><option value="marked">Marked whales</option><option value="unmarked">Not marked</option></select></label>

          {syncPlan?.snapshot&&<label className="roster-check"><input type="checkbox" checked={filters.snapshotOnly} onChange={e=>changeFilter('snapshotOnly',e.target.checked)}/>Only profiles present in latest Dossier</label>}

          </div>
          {whaleError&&<p role="alert" className="roster-error">{whaleError}</p>}
          <div className="roster-row-actions"><small className="roster-note">{whaleReady?members.filter(isWhale).length+' marked whales · manual designation': 'Whale tags unavailable or loading'}</small><button type="button" disabled={whaleBusy} onClick={()=>{setWhaleReload(v=>v+1);setWhaleVersion(v=>v+1);}}>Refresh tags</button></div>
          <div className="registry-filter-summary"><span>{filtered.length} of {members.length} loaded members{total>members.length?' (partial roster)':''}</span><button type="button" disabled={!filtering} onClick={()=>{setFilters({...emptyRegistryFilters,status:'current'});setRegistryPage(0);}}>Reset filters</button></div>
          {loading?<p>Loading roster…</p>:<div className="roster-table-wrap"><table><thead><tr>
            <th>Character</th><th>Class / combat role</th><th>Status</th><th>Dossier GR</th><th></th>
          </tr></thead><tbody>
            {shown.map(member=>{const {job,position}=registryFields(member,observations);return <tr key={member.id} className={selectedId===member.id?'registry-class-row roster-highlight':'registry-class-row'} style={classAccent(job)}>
              <td><div className="registry-character"><ClassBadge job={job}/><div><strong>{member.characterName}</strong>{whaleReady&&isWhale(member)&&<span className="registry-whale-label">🐋 Whale</span>}<small>{position??'Guild rank unknown'}</small></div></div></td>
              <td><span className="registry-job-name">{job??'—'}</span><small>{member.combatRole||'—'}</small></td>
              <td><span className="roster-status">{labels[member.memberStatus]}</span></td>
              <td>{knownGearScore(observations.get(member.id))?.toLocaleString()??'—'}{syncPlan?.snapshot&&<small>{observations.has(member.id)?'Recorded in Dossier':'Not recorded'}</small>}</td>
              <td><button onClick={()=>{setSelectedId(member.id);setEditing(false);setAdding(false);setProfileTab('overview');}}>View</button></td>
            </tr>;})}
            {!filtered.length&&<tr><td colSpan={5} className="roster-empty">No matching registry profiles. Review Dossier enrollment or adjust filters.</td></tr>}
          </tbody></table></div>}
          {!loading&&filtered.length>0&&<div className="registry-filter-summary"><button type="button" disabled={page===0} onClick={()=>setRegistryPage(page-1)}>Previous</button><span>{page*25+1}–{Math.min((page+1)*25,filtered.length)} of {filtered.length}</span><button type="button" disabled={(page+1)*25>=filtered.length} onClick={()=>setRegistryPage(page+1)}>Next</button></div>}
          {total>members.length&&<p className="roster-note">Loaded {members.length} of {total} records. Refresh after concurrent roster changes; filtering applies only to loaded records.</p>}
          {total===0&&<div className="roster-import-trigger"><p>Have members in the old browser prototype?</p><button onClick={previewLegacy}>Preview browser roster import</button></div>}
        </section>
        <section className="roster-card roster-details" hidden={!selected&&!adding&&!editing}>
          <button type="button" disabled={busy||whaleBusy} onClick={()=>{if((editing||adding)&&!window.confirm('Discard unsaved member changes?'))return;setSelectedId(null);setAdding(false);setEditing(false);setProfileTab('overview');}}>← Back to members</button>
          {(adding||editing)?<>
            <div className="roster-card-title"><h2>{editing?'Edit member':'New member'}</h2><button onClick={()=>{setEditing(false);setAdding(false);}}>Cancel</button></div>
            <form className="roster-form" onSubmit={e=>void submitMember(e)}>
              <label className="roster-field">Character name<input required minLength={1} maxLength={128} value={form.characterName}
                onChange={e=>setForm({...form,characterName:e.target.value})}/></label>
              <Field title="Class / job" value={form.jobClass} onChange={v=>setForm({...form,jobClass:clean(v)})}/>
              <label className="roster-field">Combat role<select value={form.combatRole??''} onChange={e=>setForm({...form,combatRole:clean(e.target.value)})}>
                <option value="">Unknown</option>{roles.map(r=><option key={r} value={r}>{r}</option>)}</select></label>
              <Field title="In-game guild rank (not login role)" value={form.guildRole} onChange={v=>setForm({...form,guildRole:clean(v)})}/>
              <label className="roster-field">Status<select disabled={editing||officer.role==='CLERK'} value={form.memberStatus} onChange={e=>setForm({...form,memberStatus:e.target.value as Status})}>
                {Object.entries(labels).filter(([k])=>k!=='REMOVED'||officer.role==='GUILD_LEADER'||form.memberStatus==='REMOVED').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>{editing&&<small>Use Membership management to record a dated status change.</small>}</label>
              <label className="roster-field">Joined on<input type="date" value={form.joinedOn??''} onChange={e=>setForm({...form,joinedOn:clean(e.target.value)})}/></label>
              <button type="submit" className="roster-primary" disabled={busy}>{busy?'Saving…':'Save member'}</button>
            </form>
          </>:selected?<>
            <div className="registry-profile-head">
              <div className="registry-profile-summary">
                <div className="registry-profile-identity" style={classAccent(registryFields(selected,observations).job)}><ClassBadge job={registryFields(selected,observations).job}/><div><h2>{selected.characterName}</h2><p><span className="registry-job-name">{registryFields(selected,observations).job??'Class unknown'}</span> · {selected.combatRole||'Role unknown'}</p></div></div>
                <div className="roster-profile-facts"><span>Membership: <b>{labels[selected.memberStatus]}</b></span><span>Guild rank: <b>{observations.get(selected.id)?.position??selected.guildRole??'—'}</b></span><span>Joined: <b>{selected.joinedOn||'Unknown'}</b></span></div>
                <div className="roster-row-actions registry-whale-actions"><button type="button" onClick={()=>edit(selected)}>Edit member</button><button type="button" className="registry-whale-toggle" disabled={!whaleReady||whaleBusy} aria-pressed={whaleReady&&isWhale(selected)} onClick={()=>void toggleRegistryWhale(selected)}>{!whaleReady?'Whale tag unavailable':isWhale(selected)?'🐋 Whale · unmark':'Mark whale'}</button><small className="roster-note">Shared across League matches.</small></div>
              </div>
              <div className="member-performance-gr"><small>Latest Dossier GR</small><strong>{knownGearScore(observations.get(selected.id))?.toLocaleString()??'—'}</strong><span>{observations.has(selected.id)&&syncPlan?.snapshot?new Date(syncPlan.snapshot.capturedAt??syncPlan.snapshot.createdAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'}):'No matched latest observation'}</span></div>
            </div>
            <div className="registry-profile-management">
              <MemberMembershipPanel key={selected.id} member={selected} role={officer.role} onExpired={onExpired} onChanged={()=>loadMembers()}/>
              <details className="registry-record-details"><summary>Record details</summary><p className="roster-note">Record version: {selected.version}. Member identities are linked by stable member ID.</p></details>
            </div>
            <div className="member-performance-tabs profile-navigation" role="group" aria-label="Member profile sections">{([["overview","Overview"],["league","Guild League"],["mirror","Mirror World"]] as const).map(([key,label])=><button type="button" key={key} aria-pressed={profileTab===key} onClick={()=>setProfileTab(key)}>{label}</button>)}</div>
            {profileTab==='overview'&&<><MemberMirrorProfile key={selected.id+':pve:'+whaleVersion} memberId={selected.id} onExpired={onExpired} compact onOpen={()=>setProfileTab('mirror')}/><MemberPvpOverview key={selected.id+':pvp:'+whaleVersion} memberId={selected.id} combatRole={selected.combatRole} onExpired={onExpired} onOpen={()=>setProfileTab('league')}/></>}
            {profileTab==='league'&&<MemberPerformanceProfile key={selected.id+":"+whaleVersion} memberId={selected.id} characterName={selected.characterName} combatRole={selected.combatRole} onExpired={onExpired}/>}
            {profileTab==='mirror'&&<MemberMirrorProfile key={selected.id+':'+whaleVersion} memberId={selected.id} onExpired={onExpired}/>}
          </>:<div className="roster-empty-details"><div>◇</div><h2>Select a guild member</h2><p>View their current Dossier GR, saved League performance or edit roster details.</p></div>}
        </section>
      </div>
      {!selected&&!adding&&!editing&&<details className="roster-card officer-secondary"><summary>Manage rival whale tags</summary><RivalWhalePanel onExpired={onExpired} onChanged={()=>setWhaleVersion(v=>v+1)}/></details>}
      {showImport&&legacy&&<div className="roster-import-overlay" role="dialog" aria-modal="true" aria-label="Review browser roster import">
        <div className="roster-import-modal">
          <div className="roster-card-title"><div><h2>Review legacy roster import</h2><p>{legacy.length} member profiles from this browser only</p></div>
            <button onClick={()=>{setShowImport(false);setApproval(false);}}>Close</button></div>
          <p>This imports <b>names, class, combat role, in-game rank, status and join date</b> only into an <b>empty server roster</b>. It does not upload gear, attendance, performance, notes, screenshots or passwords. It will never delete the browser records.</p>
          <div className="roster-preview-list"><table><thead><tr><th>Legacy ID</th><th>Character</th><th>Class</th><th>Status</th></tr></thead><tbody>
            {legacy.map(m=><tr key={m.legacyId}><td>{m.legacyId}</td><td>{m.characterName}</td><td>{m.jobClass||'—'}</td><td>{labels[m.memberStatus]}</td></tr>)}
          </tbody></table></div>
          <label className="roster-check"><input type="checkbox" checked={approval} onChange={e=>setApproval(e.target.checked)}/>
            I reviewed these {legacy.length} member identities and understand that other browser records are not imported.</label>
          <div className="roster-row-actions"><button disabled={!approval||busy||total!==0} className="roster-primary" onClick={()=>void importLegacy()}>Confirm roster-only import</button>
            <button onClick={()=>{setShowImport(false);setApproval(false);}}>Cancel</button></div>
        </div>
      </div>}
      </>:section==='growth'?<MemberGrowthView onExpired={onExpired}/>:
      section==='mirror'?<MirrorWorldView officer={officer} onExpired={onExpired}/>:
 section==='tactical'?<TacticalBoard members={members} onExpired={onExpired} canEdit={officer.role!=='CLERK'} onDirtyChange={v=>{tacticalDirty.current=v;}}/>:
 section==='planner'?<StrategicRoster officer={officer} onExpired={onExpired} onDirtyChange={v=>{plannerDirty.current=v;}}/>:<GuildLeagueView onExpired={onExpired}/>}
    </main>
  </div>;
}
