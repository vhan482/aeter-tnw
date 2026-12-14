import { createHash, randomBytes } from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import { eq, and, gt, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { rateLimit } from 'express-rate-limit';
import type pg from 'pg';
import { z } from 'zod';
import { officerAccounts, officerSessions, officerAudit } from '../db/schema.js';
import type { ApiConfig } from '../config.js';
import { hashPassword, verifyPassword, PASSWORD_MIN } from './password.js';
import {registerJobIconRoutes} from '../roster/job-icons.js';
import {registerMapAssetRoutes} from '../tactical/map-assets.js';
import {registerTacticalRoutes} from '../tactical/routes.js';
import {registerPlannerRoutes} from '../planner/routes.js';
import {registerMemberWorkbookRoutes} from '../roster/workbook-routes.js';
import { registerRosterRoutes } from '../roster/routes.js';
import { registerAttendanceRoutes } from '../attendance/routes.js';
import { registerActionCenterRoutes } from '../actions/routes.js';
import { registerEvidenceRoutes } from '../evidence/routes.js';
import { registerMirrorWorldRoutes } from '../mirror/routes.js';
import { registerLeagueRoutes } from '../league/routes.js';

import {isRole,isRosterScope,validRosterScope,rosterScopes,provisionableRoles,rosterEditorAllowed,type Role,type RosterScope} from './roles.js';
type Officer = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  rosterScope: RosterScope;
  mustChangePassword: boolean;
};
const COOKIE = 'aeter_session';
const SESSION_MS = 12 * 60 * 60 * 1000;
const USERNAME = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_.-]{2,31}$/);
const PASSWORD = z.string().min(PASSWORD_MIN).max(128);
const credentials = z.object({ username: USERNAME, password: z.string().min(1).max(128) }).strict();
const createOfficer = z.object({
  username: USERNAME,
  displayName: z.string().trim().min(1).max(80),
  role: z.enum(provisionableRoles),
  rosterScope: z.enum(rosterScopes).default('ALL'),
  temporaryPassword: PASSWORD.optional()
}).strict().refine(v=>validRosterScope(v.role,v.rosterScope));
const changeAccess=z.object({role:z.enum(provisionableRoles),rosterScope:z.enum(rosterScopes),expectedRole:z.enum(provisionableRoles),expectedRosterScope:z.enum(rosterScopes)}).strict().refine(v=>validRosterScope(v.role,v.rosterScope));
const changePassword = z.object({ currentPassword: z.string().min(1).max(128), newPassword: PASSWORD }).strict();
const resetPassword = z.object({ temporaryPassword: PASSWORD.optional() }).strict();
// 24 random bytes = 192 bits; never persist or log plaintext.
const generateTemporaryPassword = () => randomBytes(24).toString('base64url');
const idParam = z.string().uuid();
const invalidCredentials = { error: 'Invalid credentials' };

function hashToken(value: string) {
  return createHash('sha256').update(value).digest('hex');
}
function readToken(req: Request): string | null {
  const raw = req.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return raw && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : null;
}
function cookieSettings(config: ApiConfig) {
  return {
    httpOnly: true, secure: config.NODE_ENV === 'production',
    sameSite: 'strict' as const, path: '/api', maxAge: SESSION_MS
  };
}
function publicOfficer(user: Officer) {
  return { id: user.id, username: user.username, displayName: user.displayName,
    role: user.role, rosterScope:user.rosterScope, mustChangePassword: user.mustChangePassword };
}
function handler(fn: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}
function officerFrom(res: Response) {
  return res.locals.officer as Officer;
}
function originGuard(origin: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.headers.origin !== origin) {
      res.status(403).json({ error: 'Request origin rejected' });
      return;
    }
    next();
  };
}

export function registerAuthRoutes(app: Express, pool: pg.Pool, config: ApiConfig) {
  const db = drizzle(pool);
  const csrf = originGuard(new URL(config.APP_ORIGIN).origin);
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10,
    standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'Too many attempts; try again later' }
  });
  const changeLimiter = rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many password change attempts; try again later'}});
  // Uniform verification cost for unknown usernames, without exposing real account status.
  const dummyHash = hashPassword('nonexistent-account-dummy-password');

  function newSession(id:string) {
    const token=randomBytes(32).toString('base64url');
    return {token,values:{officerId:id,tokenHash:hashToken(token),expiresAt:new Date(Date.now()+SESSION_MS)}};
  }

  const authenticate = (req: Request, res: Response, next: NextFunction) => {
    if(res.locals.officer){next();return;}
    void (async () => {
    const token = readToken(req);
    if (!token) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    const records = await db.select({
      id: officerAccounts.id,
      username: officerAccounts.username,
      displayName: officerAccounts.displayName,
      role: officerAccounts.role,
      rosterScope:officerAccounts.rosterScope,
      mustChangePassword: officerAccounts.mustChangePassword
    }).from(officerSessions).innerJoin(officerAccounts,
      eq(officerSessions.officerId, officerAccounts.id))
      .where(and(eq(officerSessions.tokenHash, hashToken(token)),
        gt(officerSessions.expiresAt, new Date()),
        eq(officerAccounts.active, true))).limit(1);
    const found = records[0];
    if (!found || !isRole(found.role) || !isRosterScope(found.rosterScope) || !validRosterScope(found.role,found.rosterScope)) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    res.locals.officer = found as Officer;
    })().then(() => { if (!res.headersSent) next(); }).catch(next);
  };
  const ready = (_req: Request, res: Response, next: NextFunction) => {
    if (officerFrom(res).mustChangePassword) {
      res.status(403).json({ error: 'Change temporary password first' });
      return;
    }
    next();
  };
  const leaderOnly = (_req: Request, res: Response, next: NextFunction) => {
    if (officerFrom(res).role !== 'GUILD_LEADER') {
      res.status(403).json({ error: 'Guild Leader access required' });
      return;
    }
    next();
  };

  app.use(['/api/auth', '/api/officers'], (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  app.post('/api/auth/login', csrf, loginLimiter, handler(async (req, res) => {
    const parsed = credentials.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Invalid sign-in format' }); return; }
    const found = await db.select().from(officerAccounts)
      .where(eq(officerAccounts.username, parsed.data.username)).limit(1);
    const account = found[0];
    const ok = await verifyPassword(account?.passwordHash ?? await dummyHash, parsed.data.password);
    if (!account || !account.active || !ok) {
      res.status(401).json(invalidCredentials);
      return;
    }
    const session=newSession(account.id);
    const current=await db.transaction(async tx=>{
      const [locked]=await tx.select().from(officerAccounts).where(eq(officerAccounts.id,account.id)).for('update');
      if(!locked?.active||locked.passwordHash!==account.passwordHash||!isRole(locked.role)||!isRosterScope(locked.rosterScope)||!validRosterScope(locked.role,locked.rosterScope))return null;
      await tx.insert(officerSessions).values(session.values);
      await tx.insert(officerAudit).values({actorId:account.id,targetId:account.id,action:'LOGIN'});
      return locked;
    });
    if(!current){res.status(401).json(invalidCredentials);return;}
    res.cookie(COOKIE,session.token,cookieSettings(config));
    res.json({officer:publicOfficer(current as Officer)});
  }));

  app.get('/api/auth/me', authenticate, (_req, res) =>
    res.json({ officer: publicOfficer(officerFrom(res)) }));

  app.post('/api/auth/logout', csrf, handler(async (req, res) => {
    const token = readToken(req);
    if (token) await db.delete(officerSessions).where(eq(officerSessions.tokenHash, hashToken(token)));
    res.clearCookie(COOKIE, { path: '/api', httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'strict' });
    res.status(204).end();
  }));

  app.post('/api/auth/change-password', csrf, authenticate, changeLimiter, handler(async (req, res) => {
    const parsed = changePassword.safeParse(req.body);
    if (!parsed.success || parsed.data.currentPassword === parsed.data.newPassword) {
      res.status(400).json({ error: 'Invalid password change' });
      return;
    }
    const officer = officerFrom(res);
    const found = await db.select().from(officerAccounts).where(eq(officerAccounts.id, officer.id)).limit(1);
    if (!found[0] || !(await verifyPassword(found[0].passwordHash, parsed.data.currentPassword))) {
      res.status(401).json({ error: 'Current password incorrect' }); return;
    }
    const newHash = await hashPassword(parsed.data.newPassword);
    const token=readToken(req);
    const session=newSession(officer.id);
    const updated=await db.transaction(async tx=>{
      const [locked]=await tx.select().from(officerAccounts).where(eq(officerAccounts.id,officer.id)).for('update');
      if(!locked?.active||locked.passwordHash!==found[0].passwordHash||!token)return null;
      const [valid]=await tx.select({id:officerSessions.id}).from(officerSessions).where(and(eq(officerSessions.officerId,officer.id),eq(officerSessions.tokenHash,hashToken(token)),gt(officerSessions.expiresAt,new Date()))).limit(1);
      if(!valid)return null;
      const [changed]=await tx.update(officerAccounts).set({passwordHash:newHash,mustChangePassword:false,updatedAt:new Date()}).where(eq(officerAccounts.id,officer.id)).returning();
      await tx.delete(officerSessions).where(eq(officerSessions.officerId,officer.id));
      await tx.insert(officerSessions).values(session.values);
      await tx.insert(officerAudit).values({actorId:officer.id,targetId:officer.id,action:'PASSWORD_CHANGED'});
      return changed;
    });
    if(!updated){res.status(401).json({error:'Credentials or session changed. Sign in again.'});return;}
    res.cookie(COOKIE,session.token,cookieSettings(config));
    res.json({officer:publicOfficer(updated as Officer)});
  }));

  app.get('/api/officers', authenticate, ready, leaderOnly, handler(async (_req, res) => {
    const users = await db.select({
      id: officerAccounts.id, username: officerAccounts.username,
      displayName: officerAccounts.displayName, role: officerAccounts.role, rosterScope:officerAccounts.rosterScope,
      active: officerAccounts.active, mustChangePassword: officerAccounts.mustChangePassword
    }).from(officerAccounts).orderBy(desc(officerAccounts.createdAt));
    res.json({ officers: users });
  }));

  app.post('/api/officers', csrf, authenticate, ready, leaderOnly, handler(async (req, res) => {
    const parsed = createOfficer.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Invalid officer details' }); return; }
    const temporaryPassword=parsed.data.temporaryPassword??generateTemporaryPassword();
    const hash=await hashPassword(temporaryPassword);
    const created=await db.transaction(async tx=>{
      const rows=await tx.insert(officerAccounts).values({
        username:parsed.data.username,displayName:parsed.data.displayName,
        passwordHash:hash,role:parsed.data.role,rosterScope:parsed.data.rosterScope,mustChangePassword:true
      }).onConflictDoNothing({target:officerAccounts.username}).returning({id:officerAccounts.id});
      if(rows.length)await tx.insert(officerAudit).values({actorId:officerFrom(res).id,targetId:rows[0].id,action:'OFFICER_CREATED'});
      return rows;
    });
    if(!created.length){res.status(409).json({error:'Username already exists'});return;}
    res.status(201).json({id:created[0].id,...(parsed.data.temporaryPassword===undefined?{temporaryPassword,username:parsed.data.username}:{})});
  }));

  app.put('/api/officers/:id/access', csrf, authenticate, ready, leaderOnly, handler(async(req,res)=>{
    const id=idParam.safeParse(req.params.id), parsed=changeAccess.safeParse(req.body);
    if(!id.success||!parsed.success){res.status(400).json({error:'Invalid account access'});return;}
    const actor=officerFrom(res), next=parsed.data;
    if(id.data===actor.id){res.status(403).json({error:'Cannot change own access'});return;}
    const outcome=await db.transaction(async tx=>{
      const [before]=await tx.select().from(officerAccounts).where(eq(officerAccounts.id,id.data)).for('update');
      if(!before?.active)return 'missing';
      if(before.role==='GUILD_LEADER')return 'forbidden';
      if(before.role!==next.expectedRole||before.rosterScope!==next.expectedRosterScope)return 'conflict';
      if(before.role===next.role&&before.rosterScope===next.rosterScope)return 'ok';
      await tx.update(officerAccounts).set({role:next.role,rosterScope:next.rosterScope,updatedAt:new Date()}).where(eq(officerAccounts.id,id.data));
      await tx.delete(officerSessions).where(eq(officerSessions.officerId,id.data));
      await tx.insert(officerAudit).values({actorId:actor.id,targetId:id.data,action:'ACCESS:'+before.role+'/'+before.rosterScope+'>'+next.role+'/'+next.rosterScope});
      return 'ok';
    });
    if(outcome==='missing'){res.status(404).json({error:'Officer not found'});return;}
    if(outcome==='forbidden'){res.status(403).json({error:'Guild Leader access cannot be changed here'});return;}
    if(outcome==='conflict'){res.status(409).json({error:'Access changed; reload accounts before retrying'});return;}
    res.status(204).end();
  }));

  app.post('/api/officers/:id/reset-password', csrf, authenticate, ready, leaderOnly, handler(async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    const parsed = resetPassword.safeParse(req.body);
    if (!id.success || !parsed.success) { res.status(400).json({ error: 'Invalid request' }); return; }
    if (id.data === officerFrom(res).id) { res.status(409).json({ error: 'Cannot reset own account here' }); return; }
    const temporaryPassword=parsed.data.temporaryPassword??generateTemporaryPassword();
    const newHash = await hashPassword(temporaryPassword);
    const updated = await db.transaction(async tx => {
      const rows = await tx.update(officerAccounts).set({ passwordHash: newHash,
        mustChangePassword: true, updatedAt: new Date() })
        .where(and(eq(officerAccounts.id, id.data), eq(officerAccounts.active, true)))
        .returning({ id: officerAccounts.id, username:officerAccounts.username });
      if (rows.length) {
        await tx.delete(officerSessions).where(eq(officerSessions.officerId, id.data));
        await tx.insert(officerAudit).values({ actorId: officerFrom(res).id,
          targetId: id.data, action: 'PASSWORD_RESET_BY_LEADER' });
      }
      return rows;
    });
    if (!updated.length) { res.status(404).json({ error: 'Officer not found' }); return; }
    if(parsed.data.temporaryPassword===undefined){res.json({username:updated[0].username,temporaryPassword});return;}
    res.status(204).end();
  }));

  app.post('/api/officers/:id/disable', csrf, authenticate, ready, leaderOnly, handler(async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) { res.status(400).json({ error: 'Invalid officer ID' }); return; }
    const actor = officerFrom(res);
    if (id.data === actor.id) { res.status(409).json({ error: 'Cannot disable own account' }); return; }
    const updated = await db.transaction(async tx => {
      const rows = await tx.update(officerAccounts).set({ active: false, updatedAt: new Date() })
        .where(and(eq(officerAccounts.id, id.data),
          eq(officerAccounts.active, true))).returning({ id: officerAccounts.id });
      if (rows.length) {
        await tx.delete(officerSessions).where(eq(officerSessions.officerId, id.data));
        await tx.insert(officerAudit).values({ actorId: actor.id, targetId: id.data, action: 'OFFICER_DISABLED' });
      }
      return rows;
    });
    if (!updated.length) { res.status(404).json({ error: 'Officer not found' }); return; }
    res.status(204).end();
  }));

  // Authenticate centrally before any management handler; new endpoints are
  // denied by default to restricted accounts. Existing route guards remain.
  app.use('/api/management', (_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();}, authenticate, ready, (req,res,next)=>{
    if(officerFrom(res).role==='ROSTER_EDITOR'&&!rosterEditorAllowed(req.method,req.originalUrl)){
      res.status(403).json({error:'Roster Editor access is limited to Strategic Command'});return;
    }
    next();
  });
  registerRosterRoutes(app, pool, { authenticate, ready, csrf });
  registerPlannerRoutes(app,pool,{authenticate,ready,csrf});
  registerTacticalRoutes(app,pool,{authenticate,ready,csrf});
  registerMapAssetRoutes(app,{authenticate,ready,csrf});
  registerJobIconRoutes(app,{authenticate,ready,csrf});
  registerMemberWorkbookRoutes(app,pool,{authenticate,ready,csrf});
  registerAttendanceRoutes(app, pool, { authenticate, ready, csrf });
  registerEvidenceRoutes(app, pool, { authenticate, ready, csrf }, config);
  registerMirrorWorldRoutes(app, pool, { authenticate, ready, csrf });
  registerLeagueRoutes(app, pool, { authenticate, ready, csrf });
  registerActionCenterRoutes(app, pool, { authenticate, ready, csrf });

  // Keep every future management route behind authentication, even if unimplemented.
  app.use('/api/management', authenticate, ready, (_req, res) =>
    res.status(404).json({ error: 'Management endpoint not implemented' }));
}
