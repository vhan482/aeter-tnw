import {useEffect,useState} from 'react';
import './guild-league.css';
import {OpponentRegistry} from './OpponentRegistry';
import {LeagueExportPreview} from './LeagueExportPreview';

type Match={id:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null};
export function GuildLeagueView({onExpired}:{onExpired:()=>void}){
  const [view,setView]=useState<'matches'|'opponents'>('matches');
  const [matches,setMatches]=useState<Match[]>([]);
  const [error,setError]=useState('');
  const [refreshKey,setRefreshKey]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    setError('');
    void fetch('/api/management/league/matches',{credentials:'same-origin',cache:'no-store'}).then(async response=>{
      if(response.status===401)onExpired();
      if(!response.ok)throw new Error('Unable to load match metadata');
      const data=await response.json() as {matches:Match[]};
      if(!cancelled)setMatches(data.matches);
    }).catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:'Unable to load match metadata');});
    return ()=>{cancelled=true;};
  },[onExpired,refreshKey]);
  return <div className="guild-league">
    <header className="phase-header">
      <span className="roster-eyebrow">GUILD COMMAND CENTER / PERFORMANCE</span>
      <h1>Guild League</h1>
      <p>Review recent battles, recognize standout players and compare guild performance.</p>
    </header>
    {error&&<div className="roster-card"><p className="phase-error" role="alert">{error}</p><button type="button" onClick={()=>setRefreshKey(v=>v+1)}>Retry match list</button></div>}
    <div className="member-performance-tabs" role="group" aria-label="Guild League sections"><button type="button" aria-pressed={view==='matches'} onClick={()=>setView('matches')}>Battle results</button><button type="button" aria-pressed={view==='opponents'} onClick={()=>setView('opponents')}>Opponent Intelligence</button></div>
    <div hidden={view!=='matches'}><LeagueExportPreview matches={matches} onExpired={onExpired}
      onMatchCreated={match=>setMatches(old=>[match,...old.filter(m=>m.id!==match.id)])}/></div>
    {view==='opponents'&&<div className="league-export-preview"><OpponentRegistry onExpired={onExpired}/></div>}
  </div>;
}
