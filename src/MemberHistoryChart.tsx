type Point={label:string;value:number|null;detail?:string};
const compact=(n:number)=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(n);
export function MemberHistoryChart({points,label,ranking=false}:{points:Point[];label:string;ranking?:boolean}){
 const known=points.flatMap(p=>p.value==null||!Number.isFinite(p.value)?[]:[p.value]);
 if(!known.length)return <p className="roster-note">No known {label.toLowerCase()} values in this scope.</p>;
 const max=Math.max(1,...known),lo=ranking?1:0,span=Math.max(1,max-lo),x=(i:number)=>points.length===1?270:65+i*415/Math.max(1,points.length-1),y=(v:number)=>ranking?20+(v-lo)/span*145:165-(v-lo)/span*145;
 const ticks=ranking?[...new Set([1,Math.ceil((max+1)/2),max])]:[0,max/2,max];
 return <div className="member-trend"><svg viewBox="0 0 504 200" role="img" aria-label={label+' over '+points.length+' recorded events; exact values in history table'}>
 {ticks.map(v=><g key={v}><line x1="65" x2="480" y1={y(v)} y2={y(v)} stroke="#34455a" strokeDasharray="3 4"/><text x="58" y={y(v)+3} fill="#9bb0ca" fontSize="10" textAnchor="end">{ranking?'#'+v:compact(v)}</text></g>)}
 {points.map((p,i)=>p.value!==null&&i>0&&points[i-1].value!==null?<line key={'line'+i} x1={x(i-1)} y1={y(points[i-1].value!)} x2={x(i)} y2={y(p.value)} stroke="#d4b47e" strokeWidth="2"/>:null)}
 {points.map((p,i)=>p.value===null?null:<circle key={i} cx={x(i)} cy={y(p.value)} r="3.5" fill="#d4b47e"><title>{p.label} · {label}: {p.detail??(ranking?'#'+p.value:compact(p.value))}</title></circle>)}
 <text x="65" y="190" fill="#9bb0ca" fontSize="10">Oldest</text><text x="480" y="190" textAnchor="end" fill="#9bb0ca" fontSize="10">Latest</text></svg>
 <p className="roster-note">{ranking?'Rank #1 is at the top. Participant counts may vary.':'Visual estimates; precise recorded values appear in the table.'} Gaps represent unknown values.</p></div>;
}
