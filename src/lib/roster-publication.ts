import type {Draft,Field,Party,PlannerMember} from './strategic-roster';
import {fieldLabels,currentMember} from './strategic-roster';
import {classVisual} from './class-visuals';
export type PublicationRow={label:string;parties:Party[]};
export type PublicationPage={field:Field;page:number;total:number;rows:PublicationRow[]};
export function publicationPages(draft:Draft,field:Field):PublicationPage[]{
 const parties=draft.parties.filter(p=>p.field===field);
 const groups=field==='MAIN'?[...new Set(['Alpha','Bravo','Charlie',...parties.map(p=>p.raid)])]:[null];
 const rows:PublicationRow[]=[];
 for(const raid of groups){
  const list=field==='MAIN'?parties.filter(p=>p.raid===raid):parties;
  for(let i=0;i<list.length;i+=4)rows.push({label:field==='MAIN'?(raid??'Unassigned raid'):fieldLabels[field],parties:list.slice(i,i+4)});
 }
 const pages:PublicationPage[]=[];
 const total=Math.max(1,Math.ceil(rows.length/3));
 for(let i=0;i<total;i++)pages.push({field,page:i+1,total,rows:rows.slice(i*3,i*3+3)});
 return pages;
}
export function publicationEligible(draft:Draft,people:Map<string,PlannerMember>,truncated:boolean){return !truncated&&draft.parties.every(p=>p.memberIds.every(id=>currentMember(people.get(id))));}
export function publicationFilename(name:string,field:Field,version:number,page:number){
 const slug=name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64)||'formation';
 return slug+'-'+field.toLowerCase()+'-v'+version+'-p'+page+'.png';
}
export type PublicationOptions={draft:Draft;version:number;people:Map<string,PlannerMember>;page:PublicationPage;includeGr:boolean;grSource:string};
const W=1680,PAD=24,GAP=12,CARD=(W-2*PAD-3*GAP)/4,INNER=CARD-28;
const NAME_SIZE=25,NAME_LINE=30;
const num=(n:number)=>n.toLocaleString('en-PH',{maximumFractionDigits:0});
/** Render text-only graphics; no game artwork, external assets, or DOM screenshots. */
export function renderPublication(canvas:HTMLCanvasElement,p:PublicationOptions){
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const font=(size:number,bold=false)=>ctx.font=(bold?'700 ':'400 ')+size+'px system-ui, sans-serif';
 const wrap=(value:string,width:number,size:number,bold=false)=>{
  font(size,bold);const lines:string[]=[];let line='';
  for(const ch of Array.from(value.replace(/[\x00-\x1f\x7f]/g,' '))){
   if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;
  }
  if(line||!lines.length)lines.push(line);return lines;
 };
 const headerTitle=wrap(p.draft.name,W-2*PAD,32,true);
 const source=p.includeGr?wrap('GR source: '+p.grSource,W-2*PAD,16):[];
 const headerHeight=112+headerTitle.length*38+source.length*22;
 const prepared=p.page.rows.map(row=>({
  label:row.label,
  labelLines:wrap(row.label,W-2*PAD,22,true),
  cards:row.parties.map(party=>({
   party,title:wrap(party.name,INNER-64,22,true),
   members:party.memberIds.map(id=>{const m=p.people.get(id);return {m,id,name:wrap(m?.characterName??'Unknown member',INNER-14,NAME_SIZE,true),job:wrap((m?.jobClass??'Unknown class')+(party.leaderId===id?' · Leader':''),INNER-14,17)};})
  }))
 }));
 const memberHeight=(member:{name:string[];job:string[]})=>18+member.name.length*NAME_LINE+member.job.length*21+(p.includeGr?22:0);
 const cardHeight=(card:typeof prepared[number]['cards'][number])=>44+card.title.length*26+card.members.reduce((n,m)=>n+memberHeight(m),0)+Math.max(0,card.party.capacity-card.members.length)*30+32;
 const rowHeight=(row:typeof prepared[number])=>row.labelLines.length*28+18+Math.max(0,...row.cards.map(cardHeight))+GAP;
 canvas.width=W;canvas.height=headerHeight+prepared.reduce((n,row)=>n+rowHeight(row),0)+80;
 if(canvas.height>8192)throw Error('Roster page too tall to render safely.');
 const rect=(x:number,y:number,w:number,h:number,fill:string)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);};
 const lineText=(s:string,x:number,y:number,size:number,fill:string,bold=false)=>{font(size,bold);ctx.fillStyle=fill;ctx.textBaseline='top';ctx.fillText(s,x,y);};
 const texts=(lines:string[],x:number,y:number,size:number,step:number,fill:string,bold=false)=>{lines.forEach((s,i)=>lineText(s,x,y+i*step,size,fill,bold));return y+lines.length*step;};
 rect(0,0,W,canvas.height,'#101a29');rect(0,0,W,6,'#e5c27c');
 lineText('AETERNUM  /  GUILD LEAGUE FORMATION',PAD,22,19,'#e5c27c',true);
 let y=texts(headerTitle,PAD,55,32,38,'#f1f5f9',true);
 lineText(fieldLabels[p.page.field]+'  |  '+p.draft.eventOn+' (Manila)  |  Revision '+p.version+'  |  Page '+p.page.page+'/'+p.page.total,PAD,y+6,22,'#dbeafe',true);y+=38;
 const fieldParties=p.draft.parties.filter(t=>t.field===p.page.field);
 const count=fieldParties.reduce((n,t)=>n+t.memberIds.length,0);
 lineText(count+' assigned players · '+fieldParties.length+' parties · Planned lineup, not confirmed attendance',PAD,y,18,'#b7c8df');y+=25;
 texts(source,PAD,y,16,22,'#b7c8df');
 y=headerHeight;
 for(const row of prepared){
  const accent=row.label==='Alpha'?'#ef7777':row.label==='Bravo'?'#78b9ef':row.label==='Charlie'?'#e5c27c':'#a8bbd1';
  rect(PAD,y,W-2*PAD,row.labelLines.length*28+10,'#24344b');rect(PAD,y,5,row.labelLines.length*28+10,accent);
  texts(row.labelLines,PAD+14,y+5,22,28,accent,true);y+=row.labelLines.length*28+18;
  const height=Math.max(0,...row.cards.map(cardHeight));
  row.cards.forEach((card,index)=>{
   const x=PAD+index*(CARD+GAP);rect(x,y,CARD,height,'#19283b');rect(x,y,CARD,4,accent);
   let yy=texts(card.title,x+14,y+13,22,26,'#f1f5f9',true);
   lineText(card.members.length+'/'+card.party.capacity,x+CARD-62,y+13,19,'#a8d9b9',true);
   yy+=9;
   for(const member of card.members){
    const visual=classVisual(member.m?.jobClass),h=memberHeight(member);
    rect(x+10,yy,CARD-20,h-5,'#22344a');rect(x+10,yy,4,h-5,visual.accent);
    let my=texts(member.name,x+20,yy+5,NAME_SIZE,NAME_LINE,'#f1f5f9',true);
    my=texts(member.job,x+20,my,17,21,visual.accent);
    if(p.includeGr)lineText('GR '+(member.m?.gr==null?'Unknown':num(member.m.gr)),x+20,my,17,'#dbeafe');
    yy+=h;
   }
   for(let i=card.members.length;i<card.party.capacity;i++){lineText('— Open slot —',x+20,yy+4,17,'#a8bbd1');yy+=30;}
   if(p.includeGr){const known=card.members.flatMap(m=>m.m?.gr==null?[]:[m.m.gr]);lineText(known.length?'GR range '+num(Math.min(...known))+'–'+num(Math.max(...known))+' ('+known.length+'/'+card.members.length+' known)':'GR range unknown',x+14,yy+8,16,'#b7c8df');}
  });y+=height+GAP;
 }
 if(!prepared.length)lineText('No parties in this battlefield.',PAD,y+8,20,'#a8bbd1');
 lineText('GUILD LINEUP  •  Share only with intended guild recipients',PAD,canvas.height-34,17,'#e5c27c',true);
}
