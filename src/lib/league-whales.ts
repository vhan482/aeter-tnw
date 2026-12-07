/** Exact guild/name identity, not performance, class or row position. */
export type WhaleIdentity={guild:string;player:string};
export const whaleKey=(player:WhaleIdentity)=>JSON.stringify([player.guild,player.player]);
export function filterWhaleListing<T extends WhaleIdentity>(rows:T[],marked:ReadonlySet<string>,exclude:boolean):T[]{
  return exclude?rows.filter(row=>!marked.has(whaleKey(row))):rows;
}
