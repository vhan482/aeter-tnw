import type {Annotation} from './tactical-drawing';
import type {Battlefield} from './tactical-viewport';
export type BriefingLayers={grid:boolean;drawings:boolean;parties:boolean;artwork:boolean};
export function visibleObjects(items:Annotation[],layers:BriefingLayers){
 return items.filter(a=>a.kind==='party'?layers.parties:layers.drawings);
}
export function revisionLabel(saved:{version:number;latestVersion:number}|null,dirty:boolean){
 if(!saved)return 'Unsaved draft';
 if(dirty)return 'Unsaved changes to revision '+saved.version;
 return 'Saved revision '+saved.version+(saved.version<saved.latestVersion?' (historical)':'');
}
export function canExportBriefing(canEdit:boolean,saved:{version:number}|null,dirty:boolean){
 return canEdit&&!!saved&&!dirty;
}
export function exportFilename(name:string,field:Battlefield,version:number){
 const safe=name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64)||'strategy';
 return safe+'-'+field.toLowerCase()+'-v'+version+'-neutral.png';
}
export function layerLabel(layers:BriefingLayers){
 return 'Grid '+(layers.grid?'on':'off')+' | Drawings '+(layers.drawings?'on':'off')+' | Parties '+(layers.parties?'on':'off');
}
