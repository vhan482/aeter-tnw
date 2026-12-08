export type RankBucket={rank:number|null;known:number;entries:number};
export type MirrorRanks={damage:{guild:RankBucket;class:RankBucket|null};cp:{guild:RankBucket;class:RankBucket|null}};
type Evaluation={status:string;efficiency:string|null};
type Row={memberId:string;characterName:string;rank:number|null;damageEstimate:string;gearContext?:{gearScore:number|null;job:string|null}|null;marked?:boolean;support?:boolean;allEvaluation?:Evaluation|null;nonWhaleEvaluation?:Evaluation|null};
export type MirrorFilters={search:string;job:string;grMin:string;grMax:string;knownGR:'all'|'known'|'unknown';whales:'all'|'hide'|'only';support:'all'|'hide'|'only';status:string;sort:'damage'|'dps'|'cp'|'gr'|'efficiency'|'rank'|'name'};
export const defaultFilters:MirrorFilters={search:'',job:'',grMin:'',grMax:'',knownGR:'all',whales:'all',support:'all',status:'',sort:'damage'};
export const knownGR=(r:Row)=>{const g=r.gearContext?.gearScore;return g!=null&&Number.isSafeInteger(g)&&g>0?g:null;};
export function validGRRange(f:MirrorFilters){const valid=(s:string)=>s===''||(/^\d+$/.test(s)&&Number.isSafeInteger(Number(s)));return valid(f.grMin)&&valid(f.grMax)&&(f.grMin===''||f.grMax===''||Number(f.grMin)<=Number(f.grMax));}
const compare=(a:bigint,b:bigint)=>a>b?-1:a<b?1:0;
const decimal=(s:string|null|undefined)=>s==null?null:BigInt(s.replace('.',''));
function nullable<T>(a:T|null,b:T|null,cmp:(a:T,b:T)=>number){return a===null?b===null?0:1:b===null?-1:cmp(a,b);}
export function filterMirrorRows<T extends Row>(rows:T[],f:MirrorFilters,excludeWhales:boolean):T[]{
 if(!validGRRange(f))return [];
 const query=f.search.trim().normalize('NFC').toLowerCase(),evaluation=(r:Row)=>excludeWhales?r.nonWhaleEvaluation:r.allEvaluation;
 const filtered=rows.filter(r=>{
   const gr=knownGR(r),job=r.gearContext?.job;
   return r.characterName.normalize('NFC').toLowerCase().includes(query)&&
    (!f.job||(f.job==='unknown'? !job:job===f.job.slice(4)))&&
    (f.knownGR==='all'||(f.knownGR==='known'?gr!==null:gr===null))&&
    (f.grMin===''||(gr!==null&&gr>=Number(f.grMin)))&&(f.grMax===''||(gr!==null&&gr<=Number(f.grMax)))&&
    (f.whales==='all'||(f.whales==='hide'?r.marked===false:r.marked===true))&&
    (f.support==='all'||(f.support==='hide'?r.support===false:r.support===true))&&
    (!f.status||(f.status==='unavailable'?!evaluation(r):evaluation(r)?.status===f.status));
 });
 return filtered.sort((a,b)=>{
   const ga=knownGR(a),gb=knownGR(b),da=BigInt(a.damageEstimate),db=BigInt(b.damageEstimate);
   let n=0;
   switch(f.sort){
     case 'name':n=a.characterName.localeCompare(b.characterName);break;
     case 'rank':n=nullable(a.rank,b.rank,(x,y)=>x-y);break;
     case 'gr':n=nullable(ga,gb,(x,y)=>y-x);break;
     case 'cp':n=nullable(ga===null?null:{n:da,d:BigInt(ga)},gb===null?null:{n:db,d:BigInt(gb)},(x,y)=>compare(x.n*y.d,y.n*x.d));break;
     case 'efficiency':n=nullable(decimal(evaluation(a)?.efficiency),decimal(evaluation(b)?.efficiency),compare);break;
     default:n=compare(da,db); // same session duration, so DPS and damage have identical order
   }
   return n||a.characterName.localeCompare(b.characterName)||a.memberId.localeCompare(b.memberId);
 });
}
