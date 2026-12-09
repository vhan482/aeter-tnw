import {sql} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {classifyOpponentSource} from './opponent-registry-preview.js';
import type {ExportRow} from './workbook.js';

type RegistryExecutor=Pick<NodePgDatabase,'execute'>;
export type LinkOutcome='LINKED'|'ALREADY_LINKED'|'REVIEW_REQUIRED';
/** Every cooperating writer takes this transaction-scoped lock before inserting
 * a workbook or scanning the backfill. Never use a session-scoped lock. */
export async function lockOpponentRegistry(tx:RegistryExecutor){
 await tx.execute(sql`select pg_advisory_xact_lock(182504,20261209)`);
}
export function classifyReviewedWorkbook(label:string,rows:ExportRow[]){
 const pairs=[...new Set(rows.map(r=>JSON.stringify([r.guild,r.field])))].map(p=>JSON.parse(p) as unknown);
 return classifyOpponentSource({opponentGuild:label,rowCount:rows.length,actualCount:rows.length,pairs});
}
/** Caller must hold the registry lock within the same database transaction.
 * Source workbook must already exist and have passed the exact-label classifier.
 * Never update an existing identity or move an existing link. */
export async function linkOpponentWorkbook(tx:RegistryExecutor,workbookId:string,label:string):Promise<LinkOutcome>{
 const existing=await tx.execute<{source_label:string;observed_label:string;server_name:string|null}>(sql`
  select g.source_label,l.observed_label,g.server_name from opponent_encounter_links l
  join opponent_guilds g on g.id=l.guild_id where l.workbook_id=${workbookId}::uuid`);
 if(existing.rows.length){
  const row=existing.rows[0];
  if(row.source_label!==label||row.observed_label!==label)throw new Error('Existing opponent encounter linkage conflicts with source');
  return 'ALREADY_LINKED';
 }
 // Conservative case check across persisted sources AND provisional identities.
 // Case-folding is only a review signal, never a key or an alias match.
 const conflicts=await tx.execute(sql`
  select 1 from opponent_guilds where
    (lower(source_label)=lower(${label}) and source_label<>${label})
    or (source_label=${label} and server_name is not null)
  union all
  select 1 from league_matches m join league_workbook_imports w on w.match_id=m.id
    where lower(m.opponent_guild)=lower(${label}) and m.opponent_guild<>${label}
  limit 1`);
 if(conflicts.rows.length)return 'REVIEW_REQUIRED';
 await tx.execute(sql`insert into opponent_guilds(source_label) values (${label}) on conflict (source_label) do nothing`);
 const linked=await tx.execute(sql`
  insert into opponent_encounter_links(workbook_id,guild_id,observed_label)
  select ${workbookId}::uuid,id,${label} from opponent_guilds where source_label=${label} and server_name is null
  returning workbook_id`);
 if(linked.rows.length!==1)throw new Error('Opponent encounter linkage could not be persisted');
 return 'LINKED';
}
