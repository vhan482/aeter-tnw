export const pvpMetrics=['Kill','Assist','Player Damage','Building Damage','Heal','Endure','Deaths','Revive','Flag Repair','Boss Kill','Boss Damage'] as const;
export type PvpMetric=typeof pvpMetrics[number];
export type PvpScope='ALL'|'MAIN'|'SUB';
export type PvpField={field:'MAIN'|'SUB';metrics:Partial<Record<PvpMetric,string|null>>;estimated:PvpMetric[];job:string|null};
export const pvpLabels:Record<PvpMetric,string>={'Kill':'Kills','Assist':'Assists','Player Damage':'Player damage','Building Damage':'Building damage','Heal':'Healing','Endure':'Damage taken','Deaths':'Deaths','Revive':'Revives','Flag Repair':'Flag repairs','Boss Kill':'Boss kills','Boss Damage':'Boss damage'};
export function roleMetrics(role:string|null|undefined):PvpMetric[]{
 switch(role?.toLowerCase()){case 'tank':return ['Endure','Assist','Deaths'];case 'support':case 'healer':return ['Heal','Revive','Assist'];case 'dps':return ['Player Damage','Kill','Assist','Deaths'];default:return ['Player Damage','Building Damage','Assist','Heal','Revive','Endure'];}
}
export function scopedMetric(fields:PvpField[]|undefined,scope:PvpScope,metric:PvpMetric){
 const rows=(fields??[]).filter(r=>scope==='ALL'||r.field===scope);
 const known=rows.filter(r=>r.metrics[metric]!=null);
 return {value:known.length?known.reduce((sum,r)=>sum+BigInt(r.metrics[metric]!),0n).toString():null,known:known.length,entries:rows.length,estimated:known.some(r=>r.estimated.includes(metric))};
}
export function compareMetric(a:string|null,b:string|null,ascending=false){
 if(a===null)return b===null?0:1;if(b===null)return -1;
 const x=BigInt(a),y=BigInt(b);return x===y?0:(x<y?1:-1)*(ascending?-1:1);
}
export function partyMetric(members:(PvpField[]|undefined)[],scope:PvpScope,metric:PvpMetric){
 const values=members.map(r=>scopedMetric(r,scope,metric)),known=values.filter(v=>v.value!==null);
 return {value:known.length?known.reduce((sum,v)=>sum+BigInt(v.value!),0n).toString():null,known:known.length,entries:members.length,estimated:known.some(v=>v.estimated),partial:known.some(v=>v.known<v.entries)};
}
