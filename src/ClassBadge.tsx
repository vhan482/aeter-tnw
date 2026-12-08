import {useState,type CSSProperties} from 'react';
import {classVisual} from './lib/class-visuals';
export function classAccent(job:string|null|undefined):CSSProperties{return {'--class-accent':classVisual(job).accent} as CSSProperties;}
export function ClassBadge({job}:{job:string|null|undefined}){
 const visual=classVisual(job),[failed,setFailed]=useState<string|null>(null);
 return <span className="sr-class-mark" style={classAccent(job)} aria-hidden="true">{visual.iconPath&&visual.iconPath!==failed?<img src={visual.iconPath} alt="" loading="lazy" onError={()=>setFailed(visual.iconPath)}/>:visual.mark}</span>;
}
