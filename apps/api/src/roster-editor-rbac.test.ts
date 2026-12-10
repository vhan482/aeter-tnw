import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import {drizzle} from 'drizzle-orm/node-postgres';
import {eq} from 'drizzle-orm';
import {officerAccounts,officerSessions,officerAudit,rosterPlans,rosterPlanHistory} from './db/schema.js';
import {createApp} from './app.js';
import {loadConfig} from './config.js';
import {hashPassword} from './auth/password.js';
import {canEditRoster,canReview,isRole,rosterEditorAllowed} from './auth/roles.js';

const base='/api/management/roster-plans',id='00000000-0000-4000-8000-000000000001';
test('roster editor permissions are explicit and deny unknown or neighboring routes',()=>{
 assert.equal(isRole('ROSTER_EDITOR'),true);assert.equal(isRole('MEMBER'),false);
 assert.equal(canEditRoster('ROSTER_EDITOR'),true);assert.equal(canReview('ROSTER_EDITOR'),false);
 assert.equal(canEditRoster('CLERK'),false);assert.equal(canReview('CLERK'),false);
 for(const role of ['OFFICER','GUILD_LEADER'] as const){assert.equal(canEditRoster(role),true);assert.equal(canReview(role),true);}
 for(const path of [base,base+'/member-pool?matchId='+id,base+'/'+id,'/api/management/job-icons/dancer.webp'])assert.equal(rosterEditorAllowed('GET',path),true);
 assert.equal(rosterEditorAllowed('POST',base),true);assert.equal(rosterEditorAllowed('PUT',base+'/'+id),true);
 for(const path of [base+'-private',base+'/'+id+'/history',base+'/member-pool/extra',base+'/%2e%2e/members',base+'/../members','/api/management/members','/api/management/league','/api/management/mirror-world','/api/management/tactical-strategies','/api/management/battlefield-maps/30020','/api/management/job-icons/../secret','/api/management/future-module'])assert.equal(rosterEditorAllowed('GET',path),false,path);
 for(const method of ['DELETE','PATCH','POST','HEAD'])assert.equal(rosterEditorAllowed(method,base+'/'+id),false,method);
});

const url=process.env.AUTH_TEST_DATABASE_URL;
test('leader provisions roster editor; authenticated writes limited to formations, with CSRF and revision checks',{skip:!url},async()=>{
 const pool=new pg.Pool({connectionString:url,max:2}),db=drizzle(pool);
 const config=loadConfig({DATABASE_URL:url!,NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173'});
 const origin=config.APP_ORIGIN,app=createApp(pool,config),leader=request.agent(app),editor=request.agent(app);
 const tag=randomUUID().replaceAll('-','').slice(0,12),leaderName='lead-'+tag,editorName='roster-'+tag;
 const password='fixture-password-for-rbac-2026',nextPassword='fixture-new-password-rbac-2026';
 let leaderId:string|undefined,editorId:string|undefined,planId:string|undefined;
 try{
  const [l]=await db.insert(officerAccounts).values({username:leaderName,displayName:'Fixture leader',role:'GUILD_LEADER',passwordHash:await hashPassword(password),mustChangePassword:false}).returning({id:officerAccounts.id});leaderId=l.id;
  await leader.post('/api/auth/login').set('Origin',origin).send({username:leaderName,password}).expect(200);
  const created=await leader.post('/api/officers').set('Origin',origin).send({username:editorName,displayName:'Fixture roster editor',role:'ROSTER_EDITOR',temporaryPassword:password}).expect(201);
  editorId=created.body.id;
  const login=await editor.post('/api/auth/login').set('Origin',origin).send({username:editorName,password}).expect(200);
  assert.equal(login.body.officer.role,'ROSTER_EDITOR');assert.equal(login.body.officer.mustChangePassword,true);
  await editor.get(base).expect(403);
  await editor.post('/api/auth/change-password').set('Origin',origin).send({currentPassword:password,newPassword:nextPassword}).expect(200);
  assert.equal((await editor.get('/api/auth/me').expect(200)).body.officer.role,'ROSTER_EDITOR');
  await editor.get(base).expect(200);await editor.get(base+'/member-pool').expect(200);
  const input={name:'Fixture roster',eventOn:'2026-12-10',mainCapacity:60,subCapacity:90,parties:[]};
  await editor.post(base).send(input).expect(403);
  const made=await editor.post(base).set('Origin',origin).send(input).expect(201);planId=made.body.plan.id;
  assert.equal(made.body.plan.version,1);
  await editor.get(base+'/'+planId).expect(200);
  const saved=await editor.put(base+'/'+planId).set('Origin',origin).send({...input,name:'Fixture edited',version:1}).expect(200);
  assert.equal(saved.body.plan.version,2);
  await editor.put(base+'/'+planId).set('Origin',origin).send({...input,version:1}).expect(409);
  await editor.delete(base+'/'+planId).set('Origin',origin).send({version:2,reason:'fixture archive',confirmed:true}).expect(403);
  for(const path of ['/api/management/members','/api/management/league/registry-whales','/api/management/league/opponent-registry','/api/management/mirror-world/sessions','/api/management/tactical-strategies','/api/management/battlefield-maps/30020','/api/management/future-module','/api/officers'])await editor.get(path).expect(403);
  await editor.get('/api/management/job-icons/invalid.webp').expect(404);
  await editor.post('/api/management/tactical-strategies').set('Origin',origin).send({}).expect(403);
  await editor.post('/api/management/members').set('Origin',origin).send({}).expect(403);
  await editor.post('/api/officers').set('Origin',origin).send({username:'bad-'+tag,displayName:'Fixture',role:'OFFICER'}).expect(403);
  await leader.get('/api/management/members').expect(200);
  await leader.post('/api/officers/'+editorId+'/disable').set('Origin',origin).expect(204);
  await editor.get(base).expect(401);
 }finally{
  if(planId){await db.delete(rosterPlanHistory).where(eq(rosterPlanHistory.planId,planId));await db.delete(rosterPlans).where(eq(rosterPlans.id,planId));}
  for(const account of [editorId,leaderId])if(account){await db.delete(officerSessions).where(eq(officerSessions.officerId,account));await db.delete(officerAudit).where(eq(officerAudit.targetId,account));await db.delete(officerAccounts).where(eq(officerAccounts.id,account));}
  await pool.end();
 }
});
