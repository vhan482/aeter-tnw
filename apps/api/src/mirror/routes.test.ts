import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createApp } from '../app.js';
import { loadConfig } from '../config.js';
import { hashPassword } from '../auth/password.js';
import { members, memberAliases, officerAccounts, officerSessions, officerAudit,
  mirrorWorldBosses, mirrorWorldSessions, mirrorWorldResults, mirrorWorldResultHistory,
  mirrorWorldBossHistory, mirrorBenchmarkPolicies, memberChanges } from '../db/schema.js';

const url=process.env.AUTH_TEST_DATABASE_URL;

test('Mirror World: boss/session, human-reviewed leaderboard, privacy and audited correction',
  {skip:!url},async()=>{
    const pool=new pg.Pool({connectionString:url!,max:3});
    const db=drizzle(pool);
    const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
    const app=createApp(pool,config);
    const origin=config.APP_ORIGIN;
    const root='/api/management/mirror-world';
    const leader=request.agent(app),clerk=request.agent(app),officer=request.agent(app);
    async function clear(){
      await db.delete(mirrorBenchmarkPolicies);await db.delete(mirrorWorldResultHistory);await db.delete(mirrorWorldResults);
      await db.delete(mirrorWorldSessions);await db.delete(mirrorWorldBossHistory);
      await db.delete(mirrorWorldBosses);
      await db.delete(memberAliases);await db.delete(memberChanges);await db.delete(members);
      await db.delete(officerSessions);await db.delete(officerAudit);
      await db.delete(officerAccounts);
    }
    try{
      await clear();
      await request(app).get(root+'/bosses').expect(401);
      const pw='test-only-mirror-passphrase-2026';
      await db.insert(officerAccounts).values([
        {username:'leader',displayName:'Leader',role:'GUILD_LEADER',passwordHash:await hashPassword(pw),mustChangePassword:false},
        {username:'clerk',displayName:'Clerk',role:'CLERK',passwordHash:await hashPassword(pw),mustChangePassword:false},
        {username:'officer',displayName:'Officer',role:'OFFICER',passwordHash:await hashPassword(pw),mustChangePassword:false}
      ]);
      const [member]=await db.insert(members).values({characterName:'Mirror Fixture',jobClass:'Alchemist'}).returning();
      await leader.post('/api/auth/login').set('Origin',origin).send({username:'leader',password:pw}).expect(200);
      await clerk.post('/api/auth/login').set('Origin',origin).send({username:'clerk',password:pw}).expect(200);
      await officer.post('/api/auth/login').set('Origin',origin).send({username:'officer',password:pw}).expect(200);
      await clerk.post(root+'/bosses').set('Origin',origin).send({name:'Boss Test'}).expect(403);
      await leader.post(root+'/bosses').send({name:'Boss Test'}).expect(403);
      const b=await leader.post(root+'/bosses').set('Origin',origin)
        .send({name:'Boss Test',race:null,size:null,element:null,elementLevel:null}).expect(201);
      const bossId=b.body.boss.id as string;
      const bossUpdate=root+'/bosses/'+bossId;
      const bossFields={
        name:'Boss Test Updated',race:'Demon',size:'Large',element:'Fire',
        elementLevel:2,reason:'Verified from in-game boss panel'
      };
      await clerk.patch(bossUpdate).set('Origin',origin)
        .send({...bossFields,version:1}).expect(403);
      await leader.patch(bossUpdate).send({...bossFields,version:1}).expect(403);
      await leader.patch(bossUpdate).set('Origin',origin)
        .send({...bossFields,version:999}).expect(409);
      await leader.patch(bossUpdate).set('Origin',origin)
        .send({...bossFields,version:1,reason:'no'}).expect(400);
      const bossChange=await leader.patch(bossUpdate).set('Origin',origin)
        .send({...bossFields,version:1}).expect(200);
      assert.equal(bossChange.body.boss.version,2);
      assert.equal(bossChange.body.boss.elementLevel,2);
      const bossHistory=await clerk.get(bossUpdate+'/history').expect(200);
      assert.equal(bossHistory.body.changes.length,1);
      assert.equal(bossHistory.body.changes[0].before.name,'Boss Test');
      assert.equal(bossHistory.body.changes[0].after.element,'Fire');

      await leader.post(root+'/bosses').set('Origin',origin)
        .send({name:'BOSS TEST UPDATED'}).expect(409);
      const session=await clerk.post(root+'/sessions').set('Origin',origin)
        .send({bossId,startsAt:'2026-11-11T20:00:00+08:00',
          durationSeconds:900,rotation:null}).expect(201);
      const sid=session.body.session.id as string;
      const path=root+'/sessions/'+sid+'/results';
      const row={memberId:member.id,rank:1,damageRaw:'18.8B',
        sourceReference:'mirror-ranking-p1.png',evidenceUploadId:null,reviewed:true};
      await clerk.post(path).send(row).expect(403);
      await clerk.post(path).set('Origin',origin)
        .send({...row,reviewed:false}).expect(400);
      await clerk.post(path).set('Origin',origin)
        .send({...row,damageRaw:'garbled'}).expect(422);
      await clerk.post(path).set('Origin',origin).send(row).expect(201);
      await clerk.post(path).set('Origin',origin).send(row).expect(409);

      const [second,third]=await db.insert(members).values([
        {characterName:'Second Fixture',jobClass:'Mage'},
        {characterName:'Third Fixture',jobClass:'Knight'}
      ]).returning();
      await db.insert(memberAliases).values({memberId:second.id,alias:'Renamed Mage'});
      const rosterIndex=await clerk.get(root+'/roster-index').expect(200);
      assert.ok(rosterIndex.body.members.some((p:{id:string;aliases:string[]})=>
        p.id===second.id&&p.aliases.includes('Renamed Mage')));
      await request(app).get(root+'/roster-index').expect(401);

      const batch=root+'/sessions/'+sid+'/results/batch';
      const secondRow={...row,memberId:second.id,rank:2,damageRaw:'14.3B'};
      const thirdRow={...row,memberId:third.id,rank:4,damageRaw:'9.8B'};
      await clerk.post(batch).send({reviewed:true,rows:[secondRow]}).expect(403);
      await clerk.post(batch).set('Origin',origin)
        .send({reviewed:false,rows:[secondRow]}).expect(400);
      await clerk.post(batch).set('Origin',origin)
        .send({reviewed:true,rows:[secondRow,secondRow]}).expect(409);
      await clerk.post(batch).set('Origin',origin)
        .send({reviewed:true,rows:[secondRow,{...thirdRow,rank:2}]}).expect(409);
      await clerk.post(batch).set('Origin',origin)
        .send({reviewed:true,rows:[secondRow,{...thirdRow,damageRaw:'unreadable'}]}).expect(422);
      const inserted=await clerk.post(batch).set('Origin',origin)
        .send({reviewed:true,rows:[secondRow,thirdRow]}).expect(201);
      assert.equal(inserted.body.created,2);
      await clerk.post(batch).set('Origin',origin)
        .send({reviewed:true,rows:[secondRow]}).expect(409);

      const detail=await leader.get(root+'/sessions/'+sid).expect(200);
      assert.equal(detail.body.results.length,3);
      assert.equal(detail.body.benchmarkPolicy.version,0);
      assert.equal(detail.body.results[0].nonWhaleEvaluation.status,'unknown');
      assert.deepEqual(detail.body.results[0].allRanks.damage.guild,{rank:1,known:3,entries:3});
      assert.equal(detail.body.results[0].allRanks.cp.guild.rank,null);
      assert.equal(detail.body.results[0].allRanks.damage.class,null);
      const rules={version:0,policy:{grRange:20,minPeers:3,supportClasses:['Mage'],overrides:[{memberId:member.id,role:'support'}]}};
      await request(app).put(root+'/benchmark-policy').send(rules).expect(401);
      await clerk.put(root+'/benchmark-policy').set('Origin',origin).send(rules).expect(403);
      await leader.put(root+'/benchmark-policy').send(rules).expect(403);
      await leader.put(root+'/benchmark-policy').set('Origin',origin).send({...rules,policy:{...rules.policy,minPeers:1}}).expect(400);
      await leader.put(root+'/benchmark-policy').set('Origin',origin).send(rules).expect(200);
      await leader.put(root+'/benchmark-policy').set('Origin',origin).send(rules).expect(409);
      const updatedRules=await clerk.get(root+'/sessions/'+sid).expect(200);
      assert.equal(updatedRules.body.benchmarkPolicy.version,1);
      assert.equal(updatedRules.body.results[0].nonWhaleEvaluation.status,'support');
      assert.equal(detail.body.results[0].damageRaw,'18.8B');
      assert.equal(detail.body.results[0].damageEstimate,'18800000000');
      assert.equal(detail.body.results[0].averageDpsEstimate,'20888888.89');
      assert.equal(detail.body.results[0].approximate,true);
      const rid=detail.body.results[0].id as string;
      const edit=root+'/sessions/'+sid+'/results/'+rid;
      await leader.patch(edit).set('Origin',origin).send({
        ...row,damageRaw:'18.9B',version:42,reason:'Re-read source'
      }).expect(409);
      await leader.patch(edit).set('Origin',origin).send({
        ...row,damageRaw:'18.9B',version:1,reason:'Re-read source'
      }).expect(200);
      const history=await leader.get(edit+'/history').expect(200);
      assert.equal(history.body.changes.length,1);
      assert.equal(history.body.changes[0].before.damageRaw,'18.8B');
      assert.equal(history.body.changes[0].after.damageRaw,'18.9B');
      assert.equal((await clerk.get(root+'/sessions/'+sid).expect(200)).body.results.length,3);

      const secondSession=await clerk.post(root+'/sessions').set('Origin',origin)
        .send({bossId,startsAt:'2026-11-18T20:00:00+08:00',
          durationSeconds:600,rotation:null}).expect(201);
      await clerk.post(root+'/sessions/'+secondSession.body.session.id+'/results')
        .set('Origin',origin).send({...row,damageRaw:'18.9B',rank:1}).expect(201);
      const insightsUrl=root+'/insights?bossId='+bossId+'&memberId='+member.id;
      await request(app).get(insightsUrl).expect(401);
      await clerk.get(root+'/insights?bossId=bad&memberId='+member.id).expect(400);
      const insights=await clerk.get(insightsUrl).expect(200);
      assert.equal(insights.body.member.id,member.id);
      assert.equal(insights.body.rows.length,2);
      assert.equal(insights.body.rows[0].changeFromPreviousPercent,'+50.00');
      assert.equal(insights.body.rows[0].bestAmongDisplayed,true);
      assert.equal(insights.body.rows[1].bestAmongDisplayed,false);
      assert.equal(insights.body.rows[1].changeFromPreviousPercent,null);
      assert.equal(insights.body.hasMore,false);

      // A session where this member is not visible must not become a fake zero.
      await clerk.post(root+'/sessions').set('Origin',origin)
        .send({bossId,startsAt:'2026-11-19T20:00:00+08:00',
          durationSeconds:900,rotation:null}).expect(201);
      assert.equal((await clerk.get(insightsUrl).expect(200)).body.rows.length,2);

      const removal=root+'/sessions/'+sid;
      const removeBody={reason:'Duplicate encounter fixture',expectedResults:3,confirmed:true};
      await request(app).delete(removal).set('Origin',origin).send(removeBody).expect(401);
      await clerk.delete(removal).set('Origin',origin).send(removeBody).expect(403);
      await officer.delete(removal).set('Origin',origin).send(removeBody).expect(403);
      await leader.delete(removal).send(removeBody).expect(403);
      await leader.delete(removal).set('Origin',origin).send({...removeBody,expectedResults:2}).expect(409);
      await leader.delete(removal).set('Origin',origin).send(removeBody).expect(204);
      await leader.get(removal).expect(404);
      await leader.get(removal+'/gear-review').expect(404);
      await clerk.post(path).set('Origin',origin).send(row).expect(404);
      await clerk.post(batch).set('Origin',origin).send({reviewed:true,rows:[secondRow]}).expect(404);
      await leader.patch(edit).set('Origin',origin).send({...row,version:2,reason:'Should not edit archived'}).expect(404);
      await leader.get(edit+'/history').expect(404);
      await leader.delete(removal).set('Origin',origin).send(removeBody).expect(404);
      const listed=await leader.get(root+'/sessions').expect(200);
      assert.ok(!listed.body.sessions.some((item:{id:string})=>item.id===sid));
      assert.equal((await clerk.get(insightsUrl).expect(200)).body.rows.length,1);
      const memberProfile=await leader.get(root+'/member-performance/'+member.id).expect(200);
      assert.equal(memberProfile.body.entries.length,1);
      const archived=(await db.select().from(mirrorWorldSessions)).find(x=>x.id===sid);
      assert.ok(archived?.archivedAt&&archived.archivedBy);
      assert.equal(archived.archiveReason,removeBody.reason);
      assert.equal((await db.select().from(mirrorWorldResults)).filter(x=>x.sessionId===sid).length,3);
      assert.equal((await db.select().from(mirrorWorldResultHistory)).filter(x=>x.resultId===rid).length,1);

      // A departure affects intake, not already stored encounter history.
      const memberPath='/api/management/members/'+member.id+'/membership';
      const departure={version:1,status:'LEFT',effectiveOn:'2026-11-20',reason:'Confirmed departure fixture',confirmed:true};
      await request(app).patch(memberPath).set('Origin',origin).send(departure).expect(401);
      await clerk.patch(memberPath).set('Origin',origin).send(departure).expect(403);
      await officer.patch(memberPath).send(departure).expect(403);
      await officer.patch('/api/management/members/'+member.id).set('Origin',origin).send({version:1,memberStatus:'LEFT'}).expect(422);
      await officer.patch(memberPath).set('Origin',origin).send({...departure,status:'REMOVED'}).expect(403);
      await officer.patch(memberPath).set('Origin',origin).send(departure).expect(200);
      assert.equal((await leader.get(memberPath).expect(200)).body.history[0].to,'LEFT');
      assert.equal((await leader.get(root+'/member-performance/'+member.id).expect(200)).body.entries.length,1);
      const newSession=async(date:string)=>(await clerk.post(root+'/sessions').set('Origin',origin).send({bossId,startsAt:date+'T20:00:00+08:00',durationSeconds:600,rotation:null}).expect(201)).body.session.id as string;
      const after=await newSession('2026-11-21');
      const afterPath=root+'/sessions/'+after+'/results';
      const afterIndex=await clerk.get(root+'/roster-index?sessionId='+after).expect(200);
      assert.equal(afterIndex.body.members.find((m:{id:string})=>m.id===member.id).membershipEligibility,'excluded');
      await clerk.post(afterPath).set('Origin',origin).send({...row,membershipReviewed:true}).expect(422);
      await clerk.post(afterPath+'/batch').set('Origin',origin).send({reviewed:true,rows:[{...row,membershipReviewed:true}]}).expect(422);
      const older=await newSession('2026-11-17');
      const olderPath=root+'/sessions/'+older+'/results/batch';
      await clerk.post(olderPath).set('Origin',origin).send({reviewed:true,rows:[row]}).expect(422);
      await clerk.post(olderPath).set('Origin',origin).send({reviewed:true,rows:[{...row,membershipReviewed:true}]}).expect(201);
      await leader.patch(memberPath).set('Origin',origin).send({...departure,status:'ACTIVE',effectiveOn:'2026-11-25',reason:'Confirmed return fixture'}).expect(409);
      await leader.patch(memberPath).set('Origin',origin).send({...departure,version:2,status:'ACTIVE',effectiveOn:'2026-11-25',reason:'Confirmed return fixture'}).expect(200);
      const returnSession=await newSession('2026-11-26');
      await clerk.post(root+'/sessions/'+returnSession+'/results').set('Origin',origin).send(row).expect(201);
      await clerk.post(afterPath).set('Origin',origin).send({...row,membershipReviewed:true}).expect(422);
      const audit=await leader.get(memberPath).expect(200);
      assert.equal(audit.body.member.id,member.id);
      assert.equal(audit.body.member.memberStatus,'ACTIVE');
      assert.equal(audit.body.history.length,2);
    }finally{await clear();await pool.end();}
  });
