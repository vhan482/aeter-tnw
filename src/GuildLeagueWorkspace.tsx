import {useEffect,useState} from 'react';
import './guild-league.css';
import {LeagueExportPreview} from './LeagueExportPreview';
import {LeagueNotableMentions} from './LeagueNotableMentions';

type Match={id:string;opponentGuild:string;occurredAt:string;stage:string|null;result:string|null};
export function GuildLeagueView({onExpired}:{onExpired:()=>void}){
  const [matches,setMatches]=useState<Match[]>([]);
  const [error,setError]=useState('');
  const [refreshKey,setRefreshKey]=useState(0);
  const [notableVersion,setNotableVersion]=useState(0);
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
      <p>Upload Main/Sub XLSX or combined CSV exports, save shared match records, and review class and individual performance.</p>
    </header>
    {error&&<div className="roster-card"><p className="phase-error" role="alert">{error}</p><button type="button" onClick={()=>setRefreshKey(v=>v+1)}>Retry match list</button></div>}
    <LeagueNotableMentions onExpired={onExpired} version={notableVersion}/>
    <LeagueExportPreview matches={matches} onExpired={onExpired}
      onMatchCreated={match=>{setMatches(old=>[match,...old.filter(m=>m.id!==match.id)]);setNotableVersion(v=>v+1);}}/>
  </div>;
}
