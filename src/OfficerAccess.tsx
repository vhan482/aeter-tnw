import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import RosterWorkspace from './RosterWorkspace';
import {StrategicRoster} from './StrategicRoster';
import './officer-access.css';

type Role = 'GUILD_LEADER' | 'OFFICER' | 'CLERK' | 'ROSTER_EDITOR';
type ProvisionableRole=Exclude<Role,'GUILD_LEADER'>;
type RosterScope='ALL'|'MAIN'|'SUB';
const scopeLabels:Record<RosterScope,string>={ALL:'All battlefields',MAIN:'Main only',SUB:'Sub only'};
const scopeOptions=(['ALL','MAIN','SUB'] as const).map(s=><option key={s} value={s}>{scopeLabels[s]}</option>);
const roleLabels:Record<Role,string>={GUILD_LEADER:'Guild Leader',OFFICER:'Officer',CLERK:'Clerk',ROSTER_EDITOR:'Roster Editor'};
type Officer = {
  id: string; username: string; displayName: string; role: Role;
  rosterScope:RosterScope;
  mustChangePassword: boolean;
};
type OfficerListItem = Officer & { active: boolean };
type ApiError = { error?: string };
async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as ApiError;
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

type IssuedCredential={username:string;temporaryPassword:string};
function OfficerManager({ onClose,officerId }: { onClose: () => void;officerId:string }) {
  const [items, setItems] = useState<OfficerListItem[]>([]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<ProvisionableRole>('OFFICER');
  const [rosterScope,setRosterScope]=useState<RosterScope>('ALL');
  const [access,setAccess]=useState<{item:OfficerListItem;role:ProvisionableRole;rosterScope:RosterScope}|null>(null);
  const [issued,setIssued]=useState<IssuedCredential|null>(null);
  const [addOpen,setAddOpen]=useState(false);
  const [listLoading,setListLoading]=useState(true);
  const [reveal,setReveal]=useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function reload() {
    const data = await api<{ officers: OfficerListItem[] }>('/api/officers');
    setItems(data.officers);
  }
  useEffect(() => {
    let active = true;
    void api<{ officers: OfficerListItem[] }>('/api/officers')
      .then(data => { if (active) setItems(data.officers); })
      .catch(e => { if (active) setNotice(e instanceof Error ? e.message : 'Cannot load officers'); }).finally(()=>{if(active)setListLoading(false);});
    return () => { active = false; };
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault(); setBusy(true); setNotice('');
    try {
      const result=await api<IssuedCredential&{id:string}>('/api/officers',{method:'POST',body:JSON.stringify({username,displayName,role,rosterScope:role==='ROSTER_EDITOR'?rosterScope:'ALL'})});
      setIssued(result);setReveal(false);setUsername('');setDisplayName('');setAddOpen(false);
      setNotice('Officer created. Share the temporary password privately; first sign-in requires a change.');
      try{await reload();}catch{setNotice('Account created, but list refresh failed. Close and reopen after saving the credential.');}
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Creation failed'); }
    finally { setBusy(false); }
  }
  async function updateAccess(e:FormEvent){
    e.preventDefault();if(!access||busy||issued)return;
    if(!window.confirm('Change access and sign this account out everywhere?'))return;
    setBusy(true);setNotice('');
    try{
      await api('/api/officers/'+access.item.id+'/access',{method:'PUT',body:JSON.stringify({role:access.role,rosterScope:access.role==='ROSTER_EDITOR'?access.rosterScope:'ALL',expectedRole:access.item.role,expectedRosterScope:access.item.rosterScope})});
      setAccess(null);await reload();setNotice('Access updated. The user must sign in again.');
    }catch(e){setNotice(e instanceof Error?e.message:'Access update failed');}finally{setBusy(false);}
  }
  async function disable(item: OfficerListItem) {
    if (!window.confirm(`Disable ${item.username} and revoke their sessions?`)) return;
    setBusy(true); setNotice('');
    try {
      await api(`/api/officers/${item.id}/disable`, { method: 'POST' });
      await reload(); setNotice('Officer disabled and sessions revoked.');
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Disable failed'); }
    finally { setBusy(false); }
  }
  async function reset(item: OfficerListItem) {
    if (!window.confirm(`Reset ${item.username}'s password and sign them out everywhere?`)) return;
    setBusy(true); setNotice('');
    try {
      const result=await api<IssuedCredential>(`/api/officers/${item.id}/reset-password`,{method:'POST',body:JSON.stringify({})});
      setIssued(result);setReveal(false);setNotice('Password reset. All previous sessions revoked.');
      try{await reload();}catch{setNotice('Password reset, but list refresh failed. Close and reopen after saving the credential.');}
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Reset failed'); }
    finally { setBusy(false); }
  }
  async function copyPassword(){
    if(!issued)return;
    try{await navigator.clipboard.writeText(issued.temporaryPassword);setNotice('Temporary password copied. Share privately; clear your clipboard after use.');}
    catch{setReveal(true);setNotice('Clipboard unavailable. Copy the displayed password manually.');}
  }
  return <div className="officer-overlay" role="dialog" aria-modal="true" aria-label="Manage officers">
    <section className="officer-modal">
      <div className="officer-row">
        <div><h2>Officer access</h2><p>Only the Guild Leader can provision accounts. There is no public registration.</p></div>
        <button type="button" disabled={busy} onClick={()=>{if(!issued||window.confirm('Close and discard the one-time password display?'))onClose();}}>Close</button>
      </div>
      {notice && <p role="status" className="officer-notice">{notice}</p>}
      {issued&&<section className="officer-issued" aria-label="New temporary credential">
        <h3>Temporary password issued</h3><p>Copy this password now. It cannot be retrieved after dismissal. The officer must replace it at first sign-in.</p>
        <label>Username<input readOnly value={issued.username}/></label>
        <label>Temporary password<input readOnly type={reveal?'text':'password'} value={issued.temporaryPassword} autoComplete="off" spellCheck={false}/></label>
        <div className="officer-actions"><button type="button" onClick={()=>setReveal(v=>!v)}>{reveal?'Hide':'Show'} password</button><button type="button" onClick={()=>void copyPassword()}>Copy password</button><button type="button" className="officer-primary" onClick={()=>{setIssued(null);setReveal(false);setNotice('Temporary password display cleared.');}}>Done</button></div>
      </section>}
      <h3>Authorized accounts</h3>
      {listLoading&&<p role="status">Loading accounts…</p>}
      {!listLoading&&!items.length&&<p>No accounts loaded.</p>}
      <div className="officer-list">
        {items.map(item=><div key={item.id} className="officer-account">
          <div><strong>{item.displayName}</strong><small>@{item.username} · {roleLabels[item.role]}{item.role==='ROSTER_EDITOR'?' · '+scopeLabels[item.rosterScope]:''} · {!item.active?'Disabled':item.mustChangePassword?'Awaiting password setup':'Active'}</small></div>
          {item.active&&item.id!==officerId&&<div className="officer-actions">
            {item.role!=='GUILD_LEADER'&&<button disabled={busy||!!issued} onClick={()=>setAccess({item,role:item.role as ProvisionableRole,rosterScope:item.rosterScope})}>Change access</button>}
            <button disabled={busy||!!issued} onClick={()=>void reset(item)}>Reset & generate password</button>
            <button disabled={busy||!!issued} onClick={()=>void disable(item)}>Disable</button>
          </div>}
        </div>)}
      </div>
      {access&&<form className="officer-grid" onSubmit={e=>void updateAccess(e)}>
        <h3>Change access — {access.item.displayName}</h3>
        <label>Role<select value={access.role} disabled={busy} onChange={e=>setAccess({...access,role:e.target.value as ProvisionableRole,rosterScope:'ALL'})}><option value="OFFICER">Officer</option><option value="CLERK">Clerk</option><option value="ROSTER_EDITOR">Roster Editor</option></select></label>
        {access.role==='ROSTER_EDITOR'&&<label>Editing scope<select value={access.rosterScope} disabled={busy} onChange={e=>setAccess({...access,rosterScope:e.target.value as RosterScope})}>{scopeOptions}</select></label>}
        <p className="officer-grid-note">Main/Sub editors can edit only their assigned battlefield in existing formations. Reserves and formation settings remain read-only. Changing access signs the account out.</p>
        <button type="submit" className="officer-primary" disabled={busy||!!issued}>Save access</button><button type="button" disabled={busy} onClick={()=>setAccess(null)}>Cancel</button>
      </form>}
      <button type="button" className="officer-primary" disabled={busy||!!issued} aria-expanded={addOpen} onClick={()=>setAddOpen(v=>!v)}>{addOpen?'Close new account':'+ Add officer'}</button>
      {addOpen&&<form onSubmit={e => {if(!busy&&!issued)void add(e);}} className="officer-grid">
        <label>Login username<input value={username} autoComplete="off" required minLength={3} maxLength={32} onChange={e=>setUsername(e.target.value)} /></label>
        <label>Display name<input value={displayName} required maxLength={80} onChange={e=>setDisplayName(e.target.value)} /></label>
        <label>Role<select value={role} onChange={e=>{setRole(e.target.value as ProvisionableRole);setRosterScope('ALL');}}>
          <option value="OFFICER">Officer</option><option value="CLERK">Clerk</option><option value="ROSTER_EDITOR">Roster Editor — Strategic Command only</option>
        </select></label>
        {role==='ROSTER_EDITOR'&&<><label>Editing scope<select value={rosterScope} onChange={e=>setRosterScope(e.target.value as RosterScope)}>{scopeOptions}</select></label><p className="officer-grid-note">Strategic Command only. Main/Sub scopes edit existing formations only; other battlefields and reserves are read-only. All scope may create formations. No archive, member management or account administration.</p></>}
        <p className="officer-grid-note">A secure temporary password is generated automatically. New accounts are locked to the password-change screen until setup is complete.</p>
        <button disabled={busy||!!issued} type="submit" className="officer-primary">Create officer & generate password</button>
      </form>}
    </section>
  </div>;
}

function RosterEditorWorkspace({officer,onSignOut,onChangePassword,onExpired}:{officer:Officer;onSignOut:()=>void;onChangePassword:()=>void;onExpired:()=>void}){
  const dirty=useRef(false);
  const onDirtyChange=useCallback((value:boolean)=>{dirty.current=value;},[]);
  function leave(action:()=>void){if(!dirty.current||window.confirm('Discard unsaved formation changes?'))action();}
  return <div className="roster-shell">
    <aside className="roster-sidebar">
      <div className="roster-brand"><span className="roster-mark">⚔</span><div><strong>AETERNUM</strong><small>Guild Operations</small></div></div>
      <span className="roster-section-label">MANAGEMENT</span>
      <nav className="roster-primary-nav" aria-label="Guild navigation">
        <button type="button" className="roster-nav-active" aria-current="page">◇ <span>Strategic Command</span></button>
      </nav>
      <div className="roster-side-foot"><details className="roster-account"><summary><strong>{officer.displayName}</strong><small>My account</small></summary><div className="roster-account-actions">
        <small>Roster Editor · {scopeLabels[officer.rosterScope]} · @{officer.username}</small>
        <button onClick={()=>leave(onChangePassword)}>Change password</button>
        <button onClick={()=>leave(onSignOut)}>Sign out</button>
      </div></details></div>
    </aside>
    <main className="roster-main"><StrategicRoster officer={officer} onExpired={onExpired} onDirtyChange={onDirtyChange}/></main>
  </div>;
}

export default function OfficerAccess() {
  const [phase, setPhase] = useState<'loading'|'guest'|'officer'>('loading');
  const [officer, setOfficer] = useState<Officer | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [changeOpen,setChangeOpen]=useState(false);
  const [showPasswords,setShowPasswords]=useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [manage, setManage] = useState(false);

  useEffect(() => {
    let active = true;
    void api<{ officer: Officer }>('/api/auth/me').then(data => {
      if (active) { setOfficer(data.officer); setPhase('officer'); }
    }).catch(() => { if (active) setPhase('guest'); });
    return () => { active = false; };
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const data = await api<{officer:Officer}>('/api/auth/login', {
        method:'POST', body: JSON.stringify({username,password})
      });
      setPassword(''); setOfficer(data.officer); setPhase('officer');
    } catch(e) {setError(e instanceof Error ? e.message : 'Sign-in failed');}
    finally {setBusy(false);}
  }
  async function change(e: FormEvent) {
    e.preventDefault();if(busy)return;
    if(newPassword!==confirmPassword){setError('New passwords do not match.');return;}
    if(newPassword===currentPassword){setError('Choose a password different from your current password.');return;}
    setBusy(true); setError('');
    try {
      const data=await api<{officer:Officer}>('/api/auth/change-password', {
        method:'POST', body:JSON.stringify({currentPassword,newPassword})
      });
      setCurrentPassword('');setNewPassword('');setConfirmPassword('');setShowPasswords(false);setChangeOpen(false);setOfficer(data.officer);
    } catch(e) {setError(e instanceof Error?e.message:'Password change failed');}
    finally {setBusy(false);}
  }
  const expireSession = useCallback(() => {
    setOfficer(null);setManage(false);setChangeOpen(false);setCurrentPassword('');setNewPassword('');setConfirmPassword('');setShowPasswords(false);setPhase('guest');
    setError('Session expired. Sign in again.');
  }, []);
  async function logout() {
    setBusy(true);setError('');
    try {
      await api('/api/auth/logout',{method:'POST'});
      setOfficer(null);setManage(false);setChangeOpen(false);setCurrentPassword('');setNewPassword('');setConfirmPassword('');setShowPasswords(false);setPhase('guest');
    }catch(e){setError(e instanceof Error?e.message:'Unable to sign out');}
    finally{setBusy(false);}
  }
  if (phase==='loading') return <main className="officer-auth-shell"><section className="officer-auth-card"><h1>Aeternum</h1><p>Checking officer session…</p></section></main>;
  if (phase==='guest' || !officer) return <main className="officer-auth-shell"><section className="officer-auth-card">
    <div className="officer-emblem">⚔</div><h1>Aeternum</h1><p>Guild Operations · Officer Access</p>
    <p className="officer-caption">Only accounts approved by guild leadership may sign in.</p>
    <form onSubmit={e=>void login(e)}>
      <label>Username<input autoFocus autoComplete="username" value={username} required
        onChange={e=>setUsername(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} required
        onChange={e=>setPassword(e.target.value)} /></label>
      {error && <p role="alert" className="officer-error">{error}</p>}
      <button className="officer-primary" disabled={busy} type="submit">{busy?'Signing in…':'Sign in'}</button>
    </form>
    <small>Accounts are provisioned by the Guild Leader. No public registration.</small>
  </section></main>;
  if (officer.mustChangePassword||changeOpen) return <main className="officer-auth-shell"><section className="officer-auth-card">
    <h1>{officer.mustChangePassword?'Set your password':'Change password'}</h1><p>{officer.mustChangePassword?'First sign-in: replace your temporary password before accessing guild data.':'Choose a new password. Other sessions will be signed out.'}</p>
    <form onSubmit={e=>void change(e)}>
      <label>{officer.mustChangePassword?'Temporary password':'Current password'}<input autoComplete="current-password" type={showPasswords?'text':'password'} value={currentPassword}
        onChange={e=>setCurrentPassword(e.target.value)} maxLength={128} required /></label>
      <label>New password (at least 12 characters)<input autoComplete="new-password" type={showPasswords?'text':'password'} value={newPassword}
        onChange={e=>setNewPassword(e.target.value)} minLength={12} maxLength={128} required /></label>
      <label>Confirm new password<input autoComplete="new-password" type={showPasswords?'text':'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={12} maxLength={128} required/></label>
      <label className="officer-show-password"><input type="checkbox" checked={showPasswords} onChange={e=>setShowPasswords(e.target.checked)}/>Show passwords</label>
      {error&&<p role="alert" className="officer-error">{error}</p>}
      <button type="submit" disabled={busy||newPassword.length<12||newPassword!==confirmPassword||!currentPassword} className="officer-primary">{busy?'Changing…':officer.mustChangePassword?'Set password & continue':'Save new password'}</button>
    </form>
    {!officer.mustChangePassword&&<button type="button" disabled={busy} onClick={()=>{setChangeOpen(false);setCurrentPassword('');setNewPassword('');setConfirmPassword('');setShowPasswords(false);setError('');}}>Back to workspace</button>}
    <button type="button" onClick={()=>void logout()} disabled={busy}>Sign out</button>
  </section></main>;
  return <>
    {officer.role==='ROSTER_EDITOR'?<RosterEditorWorkspace key={officer.id} officer={officer} onSignOut={()=>void logout()} onChangePassword={()=>{setError('');setChangeOpen(true);}} onExpired={expireSession}/>:<RosterWorkspace key={officer.id} officer={{...officer,role:officer.role}} onSignOut={()=>void logout()} onManageOfficers={()=>setManage(true)} onChangePassword={()=>{setError('');setChangeOpen(true);}} onExpired={expireSession} />}
    {error && <div className="officer-global-error" role="alert">{error}</div>}
    {manage && officer.role==='GUILD_LEADER' && <OfficerManager officerId={officer.id} onClose={()=>setManage(false)} />}
  </>;
}
