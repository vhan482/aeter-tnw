import type {Express} from 'express';
import {open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {noStore,notFound,wrap,type Guards} from '../ops/common.js';

const maps={
 '30020':{bytes:81238,sha256:'bc0c105ce2b52129aedcf23e9e811eb134641738b723689270b8739755bfb502'},
 '30021':{bytes:73520,sha256:'762220125a354e804d8f337a2ce815c29928909218d17c588c1200031451cee2'}
} as const;
const directory='/etc/aeter-tnw/battlefield-maps';
export function mapAsset(id:string){return Object.hasOwn(maps,id)?maps[id as keyof typeof maps]:null;}
export function verifiedMap(id:string,bytes:Buffer){
 const expected=mapAsset(id);
 return !!expected&&bytes.length===expected.bytes&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&createHash('sha256').update(bytes).digest('hex')===expected.sha256;
}
export function registerMapAssetRoutes(app:Express,guards:Guards){
 app.get('/api/management/battlefield-maps/:id',noStore,guards.authenticate,guards.ready,wrap(async(req,res)=>{
  const id=req.params.id,expected=mapAsset(id);
  if(!expected){notFound(res);return;}
  // Operator installs authorized files only. No upload, discovery or public static directory.
  let file;
  try{file=await open(join(directory,id+'.webp'),'r');}
  catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT'){notFound(res);return;}throw e;}
  try{
   const stat=await file.stat();
   if(!stat.isFile()||stat.size!==expected.bytes){notFound(res);return;}
   const bytes=Buffer.alloc(expected.bytes+1);
   let offset=0;
   while(offset<bytes.length){const r=await file.read(bytes,offset,bytes.length-offset,offset);if(!r.bytesRead)break;offset+=r.bytesRead;}
   const data=bytes.subarray(0,offset);
   if(!verifiedMap(id,data)){notFound(res);return;}
   res.setHeader('Content-Type','image/webp');
   res.setHeader('Cross-Origin-Resource-Policy','same-origin');
   res.setHeader('X-Content-Type-Options','nosniff');
   res.send(data);
  }finally{await file.close();}
 }));
}
