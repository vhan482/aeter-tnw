/** Calibrated cream-row detector for cropped TNW Mirror World leaderboards.
 * Coordinates derive from each row, not the screenshot's outer dimensions. */
export type Region={left:number;top:number;width:number;height:number};
export type LeaderboardRow={rank:Region;name:Region;damage:Region};
export function detectLeaderboardRows(pixels:Uint8ClampedArray,width:number,height:number):LeaderboardRow[]{
 if(width<64||height<64||pixels.length!==width*height*4)return [];
 const cream=(x:number,y:number)=>{const i=(y*width+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];return r>225&&g>220&&b>195&&r>=b+5&&g>=b+3&&Math.abs(r-g)<18;};
 const runs:[number,number][]=[];let start=-1;
 const step=Math.max(1,Math.floor(width/1000)),samples=Math.ceil(width/step);
 for(let y=0;y<=height;y++){
   let count=0;if(y<height)for(let x=0;x<width;x+=step)if(cream(x,y))count++;
   if(count>samples*.53){if(start<0)start=y;}
   else if(start>=0){if(y-start>=Math.max(16,width*.035))runs.push([start,y]);start=-1;}
 }
 if(runs.length<2||runs.length>20)return [];
 const rows:LeaderboardRow[]=[];
 for(const [top,bottom] of runs){
   const y=Math.floor((top+bottom)/2);let left=0,right=width-1;
   while(left<width&&!cream(left,y))left++;
   while(right>left&&!cream(right,y))right--;
   const w=right-left+1,h=bottom-top;
   if(w<width*.65||h>w*.18||h<w*.035)return [];
   const crop=(from:number,to:number):Region=>({left:left+Math.floor(w*from),top:top+Math.floor(h*.08),width:Math.ceil(w*(to-from)),height:Math.max(1,Math.floor(h*.84))});
   rows.push({rank:crop(.065,.19),name:crop(.337,.735),damage:crop(.735,.96)});
 }
 return rows;
}
