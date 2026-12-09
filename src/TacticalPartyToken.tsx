import type {Party} from './lib/strategic-roster';
import type {PartyToken} from './lib/tactical-parties';
import {partyColor} from './lib/tactical-parties';
export function TacticalPartyToken({token,party,selected,interactive}:{token:PartyToken;party:Party|undefined;selected:boolean;interactive:boolean}){
 const {x,y}=token.at,c=party?partyColor(party):'#f87171';
 const label=party?.name??'Unknown party';
 return <g transform={`translate(${x} ${y})`} data-annotation-id={interactive?token.id:undefined} pointerEvents={interactive?'auto':'none'}>
 <title>{(party?.raid?party.raid+' / ':'')+label+(party?' · '+party.memberIds.length+'/'+party.capacity:'')}</title>
 <rect x="-.05" y="-.025" width=".10" height=".05" rx=".006" fill="#142132" stroke={c} strokeWidth={selected?.004:.0025}/>
 {selected&&<rect x="-.055" y="-.030" width=".11" height=".06" rx=".007" stroke="#fff" strokeWidth=".0015" strokeDasharray=".005 .003" fill="none"/>}
 <svg x="-.045" y="-.020" width=".09" height=".04" viewBox="0 0 90 40" overflow="hidden"><text x="45" y="14" fill={c} fontSize="12" fontWeight="700" textAnchor="middle">{label.length>13?label.slice(0,12)+'…':label}</text><text x="45" y="29" fill="#dbeafe" fontSize="11" textAnchor="middle">{party?party.memberIds.length+'/'+party.capacity:'Unresolved'}</text></svg>
 </g>;
}
