import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import request from 'supertest';
import ExcelJS from 'exceljs';
import {exportHeaders,parseWorkbook} from './league/workbook.js';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { hashPassword } from './auth/password.js';
import { members,memberAliases,officerAccounts,officerSessions,officerAudit,
  leagueMatches,leaguePlayerTabResults,leaguePlayerTabHistory,leagueWorkbookImports,leagueWhaleTags,opponentEncounterLinks,opponentGuilds } from './db/schema.js';
import { mergeLeagueRows, type LeagueTabRow } from './league/metrics.js';

const url=process.env.AUTH_TEST_DATABASE_URL;

test('League: authenticated Main/Sub capture, identity merge, audited corrections',
  {skip:!url},async()=>{
  const pool=new pg.Pool({connectionString:url!,max:3});
  const db=drizzle(pool);
  const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
  const app=createApp(pool,config),origin=config.APP_ORIGIN;
  const leader=request.agent(app),clerk=request.agent(app);
  const root='/api/management/league';
  async function cleanup(){
    await db.delete(leaguePlayerTabHistory);
    await db.delete(leaguePlayerTabResults);
    await db.delete(leagueWhaleTags);
    await db.delete(opponentEncounterLinks);
    await db.delete(opponentGuilds);
    await db.delete(leagueWorkbookImports);
    await db.delete(leagueMatches);
    await db.delete(memberAliases);
    await db.delete(members);
    await db.delete(officerSessions);
    await db.delete(officerAudit);
    await db.delete(officerAccounts);
  }
  try{
    await cleanup();
    await request(app).get(root+'/matches').expect(401);
    const password='synthetic-league-testing-password-2026';
    await db.insert(officerAccounts).values([
      {username:'leader',displayName:'Leader',role:'GUILD_LEADER',
        passwordHash:await hashPassword(password),mustChangePassword:false},
      {username:'clerk',displayName:'Clerk',role:'CLERK',
        passwordHash:await hashPassword(password),mustChangePassword:false}
    ]);
    const [memberA,memberB]=await db.insert(members).values([
      {characterName:'Member Alpha',jobClass:'Assassin'},
      {characterName:'Member Beta',jobClass:'Priest'}
    ]).returning();
    await leader.post('/api/auth/login').set('Origin',origin)
      .send({username:'leader',password}).expect(200);
    await clerk.post('/api/auth/login').set('Origin',origin)
      .send({username:'clerk',password}).expect(200);
    const metadata={opponentGuild:'Synthetic Opponent',
      occurredAt:'2026-11-11T21:00:00+08:00',stage:'FINAL',result:'WIN'};
    await clerk.post(root+'/matches').send(metadata).expect(403);
    const created=await clerk.post(root+'/matches').set('Origin',origin)
      .send(metadata).expect(201);
    const matchId=created.body.match.id as string;

    // Native XLSX snapshots are shared and retain exact source bytes.
    async function fixture(opponent:string,damage=9_500_000_000,boss=0){
      const workbook=new ExcelJS.Workbook();
      for(const field of ['Main','Sub']){
        const sheet=workbook.addWorksheet(field);
        sheet.addRow([...exportHeaders]);
        sheet.addRow(['Aeternum','試験?','Scholar',0,null,damage,0,0,0,0,0,0,0,0,boss]);
        sheet.addRow([opponent,'Synthetic rival','Creator',1,2,0,0,0,0,0,0,0,0,0,0]);
      }
      return Buffer.from(await workbook.xlsx.writeBuffer());
    }
    const bytes=await fixture(metadata.opponentGuild);
    const parsedWorkbook=await parseWorkbook(bytes);
    assert.equal(parsedWorkbook.length,4);
    assert.equal(parsedWorkbook[0].metrics['Player Damage'],9_500_000_000);
    assert.equal(parsedWorkbook[0].metrics.Assist,null);
    const workbookEndpoint=root+'/matches/'+matchId+'/workbook';
    await request(app).get(root+'/workbooks').expect(401);
    await request(app).post(workbookEndpoint).field('reviewed','true').attach('workbook',bytes,'sample.xlsx').expect(401);
    await clerk.post(workbookEndpoint).field('reviewed','true').attach('workbook',bytes,'sample.xlsx').expect(403);
    await clerk.post(workbookEndpoint).set('Origin',origin).field('reviewed','false').attach('workbook',bytes,'sample.xlsx').expect(400);
    await clerk.post(workbookEndpoint).set('Origin',origin).field('reviewed','true').attach('workbook',Buffer.from('not xlsx'),'sample.xlsx').expect(422);
    await clerk.post(workbookEndpoint).set('Origin',origin).field('reviewed','true').attach('workbook',await fixture('Wrong Guild'),'sample.xlsx').expect(422);
    const saved=await clerk.post(workbookEndpoint).set('Origin',origin).field('reviewed','true').attach('workbook',bytes,'sample.xlsx').expect(201);
    const savedId=saved.body.workbook.id;
    assert.equal(saved.body.workbook.rowCount,4);
    assert.equal(saved.body.workbook.workbook,undefined);
    assert.equal(saved.body.workbook.rows,undefined);
    await clerk.post(workbookEndpoint).set('Origin',origin).field('reviewed','true').attach('workbook',bytes,'sample.xlsx').expect(409);
    const duplicateMatch=await leader.post(root+'/matches').set('Origin',origin).send(metadata).expect(201);
    await leader.post(root+'/matches/'+duplicateMatch.body.match.id+'/workbook').set('Origin',origin).field('reviewed','true').attach('workbook',bytes,'sample.xlsx').expect(409);
    const historyWorkbooks=await leader.get(root+'/workbooks').expect(200);
    assert.equal(historyWorkbooks.body.workbooks.length,1);
    assert.equal(historyWorkbooks.body.workbooks[0].uploader,'Clerk');
    const reopened=await leader.get(root+'/workbooks/'+savedId).expect(200);
    assert.deepEqual(reopened.body.workbook.rows,parsedWorkbook);
    assert.equal(reopened.body.workbook.workbook,undefined);
    await request(app).get(root+'/workbooks/'+savedId+'/file').expect(401);
    const downloaded=await leader.get(root+'/workbooks/'+savedId+'/file').buffer(true)
      .parse((response,callback)=>{
        const chunks:Buffer[]=[];response.on('data',chunk=>chunks.push(Buffer.from(chunk)));
        response.on('end',()=>callback(null,Buffer.concat(chunks)));
      }).expect(200);
    assert.deepEqual(downloaded.body,bytes);
    assert.equal((await leader.get(root+'/matches/'+matchId).expect(200)).body.observations.length,0);
    // Single-panel intake creates match and source together, retaining notes.
    const intakeContext={mode:'new',opponentGuild:'Atomic Rival',occurredAt:metadata.occurredAt,stage:null,result:null,notes:'  Synthetic strategy notes  '};
    const intakeFile=await fixture('Atomic Rival');
    const intakeEndpoint=root+'/workbooks';
    const beforeCount=(await leader.get(root+'/matches').expect(200)).body.matches.length;
    await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify(intakeContext)).attach('workbook',Buffer.from('bad'),'bad.xlsx').expect(422);
    assert.equal((await leader.get(root+'/matches').expect(200)).body.matches.length,beforeCount);
    await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify({...intakeContext,notes:'x'.repeat(2001)})).attach('workbook',intakeFile,'sample.xlsx').expect(400);
    const intake=await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify(intakeContext)).attach('workbook',intakeFile,'sample.xlsx').expect(201);
    assert.equal(intake.body.workbook.matchId,intake.body.match.id);
    assert.equal(intake.body.workbook.notes,'Synthetic strategy notes');
    assert.equal((await leader.get(root+'/workbooks/'+intake.body.workbook.id).expect(200)).body.workbook.notes,'Synthetic strategy notes');
    await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify(intakeContext)).attach('workbook',intakeFile,'sample.xlsx').expect(409);
    assert.equal((await leader.get(root+'/matches').expect(200)).body.matches.length,beforeCount+1);


    const unusualFile=await fixture('Synthetic Overflow Rival',9500000000,-2100000000);
    const unusualContext={...intakeContext,opponentGuild:'Synthetic Overflow Rival'};
    const beforeUnusual=(await leader.get(root+'/matches').expect(200)).body.matches.length;
    await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify(unusualContext)).attach('workbook',unusualFile,'sample.xlsx').expect(422);
    assert.equal((await leader.get(root+'/matches').expect(200)).body.matches.length,beforeUnusual);
    const reviewedUnusual=await clerk.post(intakeEndpoint).set('Origin',origin).field('reviewed','true')
      .field('context',JSON.stringify({...unusualContext,decisions:{'MAIN:2:Boss Damage':'recover','SUB:2:Boss Damage':'exclude'}}))
      .attach('workbook',unusualFile,'sample.xlsx').expect(201);
    const unusualRecord=(await leader.get(root+'/workbooks/'+reviewedUnusual.body.workbook.id).expect(200)).body.workbook;
    assert.equal(unusualRecord.rows[0].metrics['Boss Damage'],2194967296);
    assert.equal(unusualRecord.rows[0].anomalies[0].raw,-2100000000);
    assert.equal(unusualRecord.rows[0].anomalies[0].action,'recover');
    assert.equal(unusualRecord.rows[2].metrics['Boss Damage'],null);
    assert.equal(unusualRecord.rows[2].anomalies[0].action,'exclude');

    // Shared, reversible designation from an authenticated source row.
    const whales=root+'/workbooks/'+savedId+'/whales';
    const mark={field:'MAIN',row:2,marked:true};
    await request(app).get(whales).expect(401);
    await clerk.patch(whales).send(mark).expect(403);
    await clerk.patch(whales).set('Origin',origin).send({...mark,row:999}).expect(404);
    await clerk.patch(whales).set('Origin',origin).send({...mark,player:'Forged'}).expect(400);
    await clerk.patch(whales).set('Origin',origin).send(mark).expect(200);
    assert.deepEqual((await leader.get(whales).expect(200)).body.tags,[{guild:'Aeternum',player:'試験?'}]);
    const crossMatch=root+'/workbooks/'+intake.body.workbook.id+'/whales';
    assert.deepEqual((await leader.get(crossMatch).expect(200)).body.tags,[{guild:'Aeternum',player:'試験?'}]);
    await leader.patch(crossMatch).set('Origin',origin).send({field:'SUB',row:2,marked:false}).expect(200);
    assert.deepEqual((await clerk.get(whales).expect(200)).body.tags,[]);
    assert.deepEqual((await leader.get(root+'/workbooks/'+savedId).expect(200)).body.workbook.rows,parsedWorkbook);

    const [performanceMember]=await db.insert(members).values({characterName:'試験?',jobClass:'Scholar'}).returning();
    const registryWhales=root+'/registry-whales',registryTag=registryWhales+'/'+performanceMember.id;
    await request(app).get(registryWhales).expect(401);
    await request(app).patch(registryTag).send({marked:true}).expect(401);
    await clerk.patch(registryTag).send({marked:true}).expect(403);
    await clerk.patch(registryTag).set('Origin',origin).send({marked:true,player:'Forged'}).expect(400);
    await clerk.patch(registryTag).set('Origin',origin).send({marked:true}).expect(200);
    assert.deepEqual((await leader.get(registryWhales).expect(200)).body.tags,[{guild:'Aeternum',player:'試験?'}]);
    assert.deepEqual((await leader.get(whales).expect(200)).body.tags,[{guild:'Aeternum',player:'試験?'}]);
    assert.deepEqual((await leader.get(crossMatch).expect(200)).body.tags,[{guild:'Aeternum',player:'試験?'}]);
    await clerk.patch(registryTag).set('Origin',origin).send({marked:false}).expect(200);
    assert.deepEqual((await leader.get(registryWhales).expect(200)).body.tags,[]);
    const preMatchTag=registryWhales+'/'+memberA.id;
    await leader.patch(preMatchTag).set('Origin',origin).send({marked:true}).expect(200);
    assert.deepEqual((await leader.get(registryWhales).expect(200)).body.tags,[{guild:'Aeternum',player:memberA.characterName}]);
    await leader.patch(preMatchTag).set('Origin',origin).send({marked:false}).expect(200);
    const profileEndpoint=root+'/member-performance/'+performanceMember.id;
    await request(app).get(profileEndpoint).expect(401);
    const performance=(await leader.get(profileEndpoint).expect(200)).body;
    assert.equal(performance.matchCount,3);assert.equal(performance.entries.length,6);
    assert.ok(performance.entries.every((e:any)=>e.player.guild==='Aeternum'&&e.player.player==='試験?'&&e.rows===undefined&&e.workbook===undefined));
    assert.equal((await clerk.get(root+'/member-performance/'+memberA.id).expect(200)).body.entries.length,0);

    const endpoint=root+'/matches/'+matchId+'/tab-results';
    const dps=(memberId:string,rank:number)=>({
      memberId,battlefield:'MAIN',tab:'DPS',
      metrics:{kills:rank,assists:0,playerDamageRaw:'18.8B',buildingDamageRaw:null},
      sourceReference:'test-main-dps.png',evidenceUploadId:null,reviewed:true
    });
    const support=(memberId:string,deaths:number)=>({
      memberId,battlefield:'MAIN',tab:'SUPPORT',
      metrics:{deaths,revives:0,healingRaw:null,damageTakenRaw:'2M'},
      sourceReference:'test-main-support.png',evidenceUploadId:null,reviewed:true
    });
    await clerk.post(endpoint).set('Origin',origin)
      .send({...dps(memberA.id,2),reviewed:false}).expect(400);
    await clerk.post(endpoint).set('Origin',origin)
      .send({...dps(memberA.id,2),metrics:{...dps(memberA.id,2).metrics,
        arbitraryField:999}}).expect(400);
    await clerk.post(endpoint).set('Origin',origin)
      .send({...dps(memberA.id,2),metrics:{kills:null,assists:null,
        playerDamageRaw:null,buildingDamageRaw:null}}).expect(400);
    await clerk.post(endpoint).set('Origin',origin)
      .send({...dps(memberA.id,2),metrics:{...dps(memberA.id,2).metrics,
        playerDamageRaw:'bad value'}}).expect(400);
    await clerk.post(endpoint).send(dps(memberA.id,2)).expect(403);

    const first=await clerk.post(endpoint).set('Origin',origin)
      .send(dps(memberA.id,2)).expect(201);
    await clerk.post(endpoint).set('Origin',origin)
      .send(dps(memberA.id,2)).expect(409);
    await clerk.post(endpoint).set('Origin',origin)
      .send(dps(memberB.id,1)).expect(201);
    await clerk.post(endpoint).set('Origin',origin)
      .send(support(memberB.id,0)).expect(201);
    await clerk.post(endpoint).set('Origin',origin)
      .send(support(memberA.id,3)).expect(201);
    const subDps={...dps(memberA.id,5),battlefield:'SUB',
      sourceReference:'test-sub-dps.png'};
    await clerk.post(endpoint).set('Origin',origin).send(subDps).expect(201);
    const strategy={
      memberId:memberA.id,battlefield:'SUB',tab:'STRATEGY',
      metrics:{minionMetricRaw:null,flagRepairs:2,bossFinishers:0,bossDamageRaw:'1.2B'},
      sourceReference:'test-sub-strategy.png',evidenceUploadId:null,reviewed:true
    };
    await clerk.post(endpoint).set('Origin',origin)
      .send({...strategy,battlefield:'MAIN'}).expect(400);
    await clerk.post(endpoint).set('Origin',origin).send(strategy).expect(201);

    const detail=await leader.get(root+'/matches/'+matchId).expect(200);
    assert.equal(detail.body.observations.length,6);
    assert.equal(detail.body.players.length,3);
    const mainA=detail.body.players.find((row:{battlefield:string;memberId:string})=>
      row.battlefield==='MAIN'&&row.memberId===memberA.id);
    const mainB=detail.body.players.find((row:{battlefield:string;memberId:string})=>
      row.battlefield==='MAIN'&&row.memberId===memberB.id);
    const subA=detail.body.players.find((row:{battlefield:string;memberId:string})=>
      row.battlefield==='SUB'&&row.memberId===memberA.id);
    assert.equal(mainA.kills,2);assert.equal(mainA.deaths,3);
    assert.equal(mainB.deaths,0);
    assert.equal(mainA.totalPlayerDamageEstimate,'18800000000');
    assert.equal(mainA.totalBuildingDamageEstimate,null);
    assert.equal(subA.strategy.metrics.flagRepairs,2);
    assert.equal(subA.support,null);

    const correction=root+'/matches/'+matchId+'/tab-results/'+first.body.observation.id;
    await clerk.patch(correction).set('Origin',origin)
      .send({value:{...dps(memberA.id,4)},version:2,reason:'Verified screenshot'}).expect(409);
    await clerk.patch(correction).set('Origin',origin)
      .send({value:{...dps(memberB.id,4)},version:1,reason:'Verified screenshot'}).expect(409);
    await clerk.patch(correction).set('Origin',origin)
      .send({value:{...dps(memberA.id,4)},version:1,reason:'no'}).expect(400);
    await clerk.patch(correction).set('Origin',origin)
      .send({value:{...dps(memberA.id,4)},version:1,
        reason:'Corrected kill count from a clearer source'}).expect(200);
    const history=await clerk.get(correction+'/history').expect(200);
    assert.equal(history.body.changes.length,1);
    assert.equal(history.body.changes[0].before.metrics.kills,2);
    assert.equal(history.body.changes[0].after.metrics.kills,4);
    assert.equal((await clerk.get(root+'/matches/'+matchId).expect(200))
      .body.players.find((r:{memberId:string;battlefield:string})=>
        r.memberId===memberA.id&&r.battlefield==='MAIN').kills,4);
    await request(app).get(correction+'/history').expect(401);

    // A new match proves atomic reviewed imports without changing the
    // original single-row fixture or mixing differently sorted screenshot tabs.
    const batchMatch=await clerk.post(root+'/matches').set('Origin',origin)
      .send({...metadata,opponentGuild:'Other Synthetic Opponent'}).expect(201);
    const batchMatchId=batchMatch.body.match.id as string;
    const batch=root+'/matches/'+batchMatchId+'/tab-results/batch';
    const batchRow=(id:string,kills:number)=>({
      memberId:id,reviewed:true,
      metrics:{kills,assists:0,playerDamageRaw:'18.8B',buildingDamageRaw:null}
    });
    const batchBody={battlefield:'MAIN',tab:'DPS',
      sourceReference:'test-reviewed-main-dps.png',
      evidenceUploadId:null,reviewed:true,
      rows:[batchRow(memberA.id,8),batchRow(memberB.id,3)]};
    await request(app).post(batch).send(batchBody).expect(401);
    await clerk.post(batch).send(batchBody).expect(403);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,reviewed:false}).expect(400);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,rows:[{...batchBody.rows[0],reviewed:false}]}).expect(400);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,rows:[batchBody.rows[0],batchBody.rows[0]]}).expect(409);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,tab:'SUPPORT'}).expect(400);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,battlefield:'MAIN',tab:'STRATEGY'}).expect(400);
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,rows:[{...batchRow(memberA.id,8),
        metrics:{kills:8,assists:0,playerDamageRaw:'bad',buildingDamageRaw:null}}]}).expect(400);
    const unknownId='00000000-0000-4000-8000-000000000001';
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,rows:[batchRow(unknownId,7)]}).expect(422);
    const imported=await clerk.post(batch).set('Origin',origin)
      .send(batchBody).expect(201);
    assert.equal(imported.body.created,2);
    await clerk.post(batch).set('Origin',origin)
      .send(batchBody).expect(409);
    const [thirdMember]=await db.insert(members).values({
      characterName:'Third Synthetic Member',jobClass:'Archer'
    }).returning();
    await clerk.post(batch).set('Origin',origin)
      .send({...batchBody,rows:[batchRow(memberA.id,9),batchRow(thirdMember.id,1)]})
      .expect(409);
    let batchDetail=await clerk.get(root+'/matches/'+batchMatchId).expect(200);
    assert.equal(batchDetail.body.observations.length,2);
    assert.equal(batchDetail.body.observations.some(
      (r:{memberId:string})=>r.memberId===thirdMember.id),false);

    const supportBody={...batchBody,tab:'SUPPORT',sourceReference:'support-source.png',
      rows:[
        {memberId:memberB.id,reviewed:true,
          metrics:{deaths:0,revives:1,healingRaw:'3M',damageTakenRaw:null}},
        {memberId:memberA.id,reviewed:true,
          metrics:{deaths:2,revives:0,healingRaw:null,damageTakenRaw:'1M'}}
      ]};
    await clerk.post(batch).set('Origin',origin).send(supportBody).expect(201);
    batchDetail=await clerk.get(root+'/matches/'+batchMatchId).expect(200);
    assert.equal(batchDetail.body.observations.length,4);
    const batchA=batchDetail.body.players.find((r:{memberId:string})=>r.memberId===memberA.id);
    const batchB=batchDetail.body.players.find((r:{memberId:string})=>r.memberId===memberB.id);
    assert.equal(batchA.kills,8);assert.equal(batchA.deaths,2);
    assert.equal(batchB.kills,3);assert.equal(batchB.deaths,0);
    assert.equal(batchB.healingEstimate,'3000000');

  }finally{await cleanup();await pool.end();}
});

test('League: source-tab sorting never merges by row order, unknown is not zero',()=>{
  const row=(field:'MAIN'|'SUB',tab:'DPS'|'SUPPORT',id:string,
    metrics:LeagueTabRow['metrics']):LeagueTabRow=>({
      id:field+tab+id,memberId:id,characterName:id,battlefield:field,tab,metrics,
      sourceReference:'fixture.png',evidenceUploadId:null,version:1,reviewedAt:new Date()
    });
  const result=mergeLeagueRows([
    row('MAIN','DPS','a',{kills:2,assists:0,playerDamageRaw:'1.2B',buildingDamageRaw:null}),
    row('MAIN','DPS','b',{kills:1,assists:null,playerDamageRaw:'1B',buildingDamageRaw:null}),
    row('MAIN','SUPPORT','b',{deaths:0,revives:3,healingRaw:'2M',damageTakenRaw:null}),
    row('MAIN','SUPPORT','a',{deaths:4,revives:0,healingRaw:null,damageTakenRaw:null}),
    row('SUB','DPS','a',{kills:5})
  ]);
  assert.equal(result.length,3);
  assert.equal(result.find(r=>r.battlefield==='MAIN'&&r.memberId==='a')?.deaths,4);
  assert.equal(result.find(r=>r.battlefield==='MAIN'&&r.memberId==='b')?.deaths,0);
  assert.equal(result.find(r=>r.battlefield==='SUB')?.deaths,null);
  assert.equal(result.find(r=>r.battlefield==='MAIN'&&r.memberId==='a')?.totalPlayerDamageEstimate,'1200000000');
});
