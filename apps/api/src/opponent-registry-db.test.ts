import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash,randomUUID} from 'node:crypto';
import pg from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq} from 'drizzle-orm';
import {leagueMatches,leagueWorkbookImports,opponentGuilds,opponentEncounterLinks} from './db/schema.js';
import {previewOpponentRegistry} from './cli/preview-opponent-registry.js';
import type {ExportRow} from './league/workbook.js';
const url=process.env.AUTH_TEST_DATABASE_URL;
test('registry migration preserves workbook provenance and preview does not write', {skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url!,max:2}),db=drizzle(pool);
 const matchId=randomUUID(),workbookId=randomUUID(),guildId=randomUUID(),label='Fixture '+randomUUID();
 try{
  const before=await previewOpponentRegistry(pool);
  const rows:ExportRow[]=(['MAIN','SUB'] as const).flatMap(field=>['Aeternum',label].map((guild,i)=>({guild,field,player:'Fixture '+i,job:'Fixture',row:i+2,metrics:{}})));
  await db.insert(leagueMatches).values({id:matchId,opponentGuild:label,occurredAt:new Date('2026-12-09T00:00:00Z')});
  await db.insert(leagueWorkbookImports).values({id:workbookId,matchId,originalName:'fixture.csv',sha256:createHash('sha256').update(workbookId).digest('hex'),bytes:1,workbook:Buffer.from('x'),rowCount:rows.length,rows});
  const report=await previewOpponentRegistry(pool);
  assert.equal(report.mode,'READ_ONLY');
  assert.equal(report.scanned,before.scanned+1);
  assert.equal(report.candidates,before.candidates+1);
  assert.equal(report.distinctCandidateLabels,before.distinctCandidateLabels+1);
  assert.deepEqual(await previewOpponentRegistry(pool),report);
  assert.equal((await db.select().from(opponentGuilds).where(eq(opponentGuilds.sourceLabel,label))).length,0);
  assert.equal((await db.select().from(opponentEncounterLinks).where(eq(opponentEncounterLinks.workbookId,workbookId))).length,0);
  await db.insert(opponentGuilds).values({id:guildId,sourceLabel:label});
  await assert.rejects(db.insert(opponentGuilds).values({sourceLabel:label}));
  await db.insert(opponentEncounterLinks).values({workbookId,guildId,observedLabel:label});
  await assert.rejects(db.insert(opponentEncounterLinks).values({workbookId,guildId,observedLabel:label}));
  await assert.rejects(db.delete(leagueWorkbookImports).where(eq(leagueWorkbookImports.id,workbookId)));
  await assert.rejects(db.delete(opponentGuilds).where(eq(opponentGuilds.id,guildId)));
 }finally{
  try{
   await db.delete(opponentEncounterLinks).where(eq(opponentEncounterLinks.workbookId,workbookId));
   await db.delete(opponentGuilds).where(eq(opponentGuilds.id,guildId));
   await db.delete(leagueWorkbookImports).where(eq(leagueWorkbookImports.id,workbookId));
   await db.delete(leagueMatches).where(eq(leagueMatches.id,matchId));
  }finally{await pool.end();}
 }
});
