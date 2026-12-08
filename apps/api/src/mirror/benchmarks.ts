export type BenchmarkPolicy={grRange:number;minPeers:number;supportClasses:string[];overrides:{memberId:string;role:'support'|'damage'}[]};
export const defaultPolicy:BenchmarkPolicy={grRange:20,minPeers:3,supportClasses:[],overrides:[]};
type Subject={memberId:string;damageEstimate:string;gearContext?:{gearScore:number|null;job:string|null}|null;marked:boolean};
export type Evaluation={status:'support'|'whale'|'unknown'|'insufficient'|'zero-median'|'exceptional'|'standout'|'above'|'expected'|'review';peerCount:number;medianCP:string|null;efficiency:string|null};
type Ratio={n:bigint;d:bigint};
const cmp=(a:Ratio,b:Ratio)=>a.n*b.d<b.n*a.d?-1:a.n*b.d>b.n*a.d?1:0;
function decimal(r:Ratio){const v=(r.n*100n+r.d/2n)/r.d;return (v/100n)+'.'+(v%100n).toString().padStart(2,'0');}
function cp(s:Subject):Ratio|null{const g=s.gearContext?.gearScore;return g!=null&&Number.isSafeInteger(g)&&g>0?{n:BigInt(s.damageEstimate),d:BigInt(g)}:null;}
export function isSupport(s:Subject,p:BenchmarkPolicy){const override=p.overrides.find(o=>o.memberId===s.memberId);return override?override.role==='support':s.gearContext?.job!=null&&p.supportClasses.includes(s.gearContext.job);}
export function evaluateSession(rows:Subject[],policy:BenchmarkPolicy,excludeWhales:boolean,subjectId?:string):Map<string,Evaluation>{
 const candidates=rows.map(s=>({s,cp:cp(s),support:isSupport(s,policy)}));
 return new Map(candidates.filter(q=>!subjectId||q.s.memberId===subjectId).map(({s,cp:value,support})=>{
   const none=(status:Evaluation['status'],peerCount=0,medianCP:string|null=null):Evaluation=>({status,peerCount,medianCP,efficiency:null});
   if(support)return [s.memberId,none('support')];
   if(excludeWhales&&s.marked)return [s.memberId,none('whale')];
   if(!value||!s.gearContext?.job)return [s.memberId,none('unknown')];
   const peers=candidates.filter(q=>q.s.memberId!==s.memberId&&q.cp!==null&&!q.support&&(!excludeWhales||!q.s.marked)&&q.s.gearContext?.job===s.gearContext?.job&&
      (q.cp!.d>value.d?q.cp!.d-value.d:value.d-q.cp!.d)*100n<=value.d*BigInt(policy.grRange)).map(q=>q.cp!).sort(cmp);
   if(peers.length<policy.minPeers)return [s.memberId,none('insufficient',peers.length)];
   const middle=Math.floor(peers.length/2),a=peers[middle],b=peers[middle-1];
   const median=peers.length%2?a:{n:a.n*b.d+b.n*a.d,d:2n*a.d*b.d};
   if(median.n===0n)return [s.memberId,none('zero-median',peers.length,'0.00')];
   const score={n:value.n*median.d*100n,d:value.d*median.n};
   const at=(threshold:number)=>score.n>=BigInt(threshold)*score.d;
   const status:Evaluation['status']=at(150)?'exceptional':at(120)?'standout':at(100)?'above':at(80)?'expected':'review';
   return [s.memberId,{status,peerCount:peers.length,medianCP:decimal(median),efficiency:decimal(score)}];
 }));
}
