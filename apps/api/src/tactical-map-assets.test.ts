import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import request from 'supertest';
import {mapAsset,verifiedMap,registerMapAssetRoutes} from './tactical/map-assets.js';
import {MAPS} from '../../../src/lib/tactical-viewport.js';
test('map allowlist matches exact client fingerprints and rejects other identifiers',()=>{
 for(const map of Object.values(MAPS))assert.deepEqual(mapAsset(map.id),{bytes:map.bytes,sha256:map.sha256});
 for(const id of ['30022','30020.webp','../30020','constructor','__proto__'])assert.equal(mapAsset(id),null);
});
test('incorrect bytes rejected even with expected length and WebP signature',()=>{
 for(const map of Object.values(MAPS)){
  const data=Buffer.alloc(map.bytes);data.write('RIFF',0);data.write('WEBP',8);
  assert.equal(verifiedMap(map.id,data),false);
  assert.equal(verifiedMap(map.id,Buffer.alloc(0)),false);
 }
});
test('map endpoint authenticates before lookup and rejects unknown IDs',async()=>{
 const app=express();
 registerMapAssetRoutes(app,{authenticate:(req,res,next)=>{if(req.get('X-Fixture')==='allowed')next();else res.status(401).json({error:'Unauthorized'});},ready:(_req,_res,next)=>next(),csrf:(_req,_res,next)=>next()});
 const base='/api/management/battlefield-maps/';
 await request(app).get(base+'30020').expect(401);
 await request(app).get(base+'30022').set('X-Fixture','allowed').expect(404).expect('Cache-Control','no-store');
});
