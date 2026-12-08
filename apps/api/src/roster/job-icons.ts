import type {Express} from 'express';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {noStore,notFound,wrap,type Guards} from '../ops/common.js';
const filenames=new Set(["acolyte.webp","alchemist.webp","alithea.webp","archer.webp","assassin.webp","assassincross.webp","bard.webp","blacksmith.webp","champion.webp","clown.webp","creator.webp","crusader.webp","dancer.webp","druid.webp","gunslinger.webp","highpriest.webp","highwizard.webp","hunter.webp","kanos.webp","knight.webp","lordknight.webp","mage.webp","merchant.webp","monk.webp","nightwatch.webp","paladin.webp","priest.webp","rebel.webp","rogue.webp","sage.webp","scholar.webp","sniper.webp","stalker.webp","swordman.webp","thief.webp","whitesmith.webp","wizard.webp"]);
const directory='/etc/aeter-tnw/job-icons';
export function registerJobIconRoutes(app:Express,guards:Guards){
 app.get('/api/management/job-icons/:file',noStore,guards.authenticate,guards.ready,wrap(async(req,res)=>{
  const file=req.params.file;
  if(typeof file!=='string'||!filenames.has(file)){notFound(res);return;}
  let bytes:Buffer;
  try{bytes=await readFile(join(directory,file));}
  catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT'){notFound(res);return;}throw error;}
  if(bytes.length<12||bytes.length>16384||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'){notFound(res);return;}
  res.setHeader('Content-Type','image/webp');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.send(bytes);
 }));
}
