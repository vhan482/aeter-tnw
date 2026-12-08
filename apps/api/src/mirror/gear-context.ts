import {desc,lte} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {members,memberAliases,memberWorkbookImports} from '../db/schema.js';
import {planRegistrySync} from '../roster/snapshot-sync.js';
import type {MemberExportRow} from '../roster/workbook.js';

export type GearContext={
 snapshotId:string|null;capturedAt:string|null;sourceRow:number|null;sourcePlayer:string|null;
 gearScore:number|null;job:string|null;reason:string|null;
};
type Snapshot={id:string;capturedAt:Date|null;rows:MemberExportRow[]};
type Profile={id:string;characterName:string;memberStatus:string};
type Alias={memberId:string;alias:string};
const missing=(reason:string,snapshot?:Snapshot):GearContext=>({snapshotId:snapshot?.id??null,capturedAt:snapshot?.capturedAt?.toISOString()??null,sourceRow:null,sourcePlayer:null,gearScore:null,job:null,reason});
/** Only one explicitly dated, applicable observation. Never substitute current GR,
 * fall back to older snapshots for missing members, or infer historic name changes. */
export function resolveGearContexts(snapshot:Snapshot|null,startsAt:Date,profiles:Profile[],aliases:Alias[],ids:string[]):Map<string,GearContext>{
 if(!snapshot?.capturedAt||snapshot.capturedAt>startsAt)return new Map(ids.map(id=>[id,missing('No dated Dossier snapshot at or before this session')]));
 const matched=new Map(planRegistrySync(snapshot.rows,profiles,aliases).flatMap(r=>r.state==='matched'&&r.memberId?[[r.memberId,r.row] as const]:[]));
 return new Map(ids.map(id=>{
   const row=matched.get(id);
   if(!row)return [id,missing('No unambiguous exact registry match in applicable snapshot',snapshot)];
   const gearScore=row.gearScore!=null&&Number.isSafeInteger(row.gearScore)&&row.gearScore>0?row.gearScore:null;
   return [id,{snapshotId:snapshot.id,capturedAt:snapshot.capturedAt!.toISOString(),sourceRow:row.row,sourcePlayer:row.player,gearScore,job:row.job,reason:gearScore===null?'Missing or zero Gear Score in source':null}];
 }));
}
/** Bounded, authenticated server-side source selection; context is frozen on result save. */
export async function loadGearContexts(db:Pick<NodePgDatabase,'select'>,startsAt:Date,ids:string[]){
 const [snapshot]=await db.select({id:memberWorkbookImports.id,capturedAt:memberWorkbookImports.capturedAt,rows:memberWorkbookImports.rows}).from(memberWorkbookImports)
   .where(lte(memberWorkbookImports.capturedAt,startsAt)).orderBy(desc(memberWorkbookImports.capturedAt),desc(memberWorkbookImports.createdAt),desc(memberWorkbookImports.id)).limit(1);
 if(!snapshot)return resolveGearContexts(null,startsAt,[],[],ids);
 const profiles=await db.select({id:members.id,characterName:members.characterName,memberStatus:members.memberStatus}).from(members).limit(10001);
 const aliases=await db.select({memberId:memberAliases.memberId,alias:memberAliases.alias}).from(memberAliases).limit(10001);
 if(profiles.length>10000||aliases.length>10000)return new Map(ids.map(id=>[id,missing('Registry identity index exceeds review limit',snapshot)]));
 return resolveGearContexts(snapshot,startsAt,profiles,aliases,ids);
}

/** Only repair missing observations, never replace an already linked source row. */
export function repairableGearContext(existing:GearContext|null|undefined,candidate:GearContext|null|undefined):candidate is GearContext {
 return existing?.sourceRow==null&&existing?.gearScore==null&&existing?.job==null&&candidate!=null&&candidate.snapshotId!=null&&candidate.sourceRow!=null&&(candidate.gearScore!=null||candidate.job!=null);
}
