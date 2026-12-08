import {detectLeaderboardRows,type Region} from './mirror-geometry';
import type {OcrCandidate} from './mirror-ocr';
/**
 * Mirror World OCR uses ONLY same-origin, build-copied Tesseract worker,
 * WASM and English traineddata. No external recognition service/CDN.
 * The output is untrusted candidate text, never a database operation.
 */
export type ReadOptions = {
  enhanceContrast?: boolean;
  onProgress?: (percent: number) => void;
};
export type OcrReadResult = {
  text: string;
  confidence: number | null;
  width: number;
  height: number;
  candidates?: OcrCandidate[];
};

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SOURCE_PIXELS = 12_000_000;
const MAX_CANVAS_DIMENSION = 2800;
const MIN_DIMENSION = 64;

function sameOriginAsset(relative: string): string {
  const url = new URL('/ocr/' + relative, window.location.origin);
  if (url.origin !== window.location.origin) {
    throw new Error('OCR assets must be served from the Aeternum origin');
  }
  return url.href;
}

export function verifyMirrorScreenshot(file: File): void {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Use a PNG, JPEG or WebP screenshot');
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    throw new Error('Screenshot must be between 1 byte and 5 MB');
  }
}

async function prepareImage(file: File):
  Promise<{canvas: HTMLCanvasElement; width: number; height: number}> {
  verifyMirrorScreenshot(file);
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('Cannot decode the image; try a new PNG/JPEG/WebP screenshot');
  }
  try {
    const {width, height} = image;
    if (width < MIN_DIMENSION || height < MIN_DIMENSION ||
        width * height > MAX_SOURCE_PIXELS) {
      throw new Error('Screenshot dimensions are unsupported (minimum 64 px; maximum 12 megapixels)');
    }
    const scale = Math.min(2, MAX_CANVAS_DIMENSION / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d', {willReadFrequently: false});
    if (!ctx) throw new Error('Could not initialize local image processing');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {canvas, width, height};
  } finally {
    image.close();
  }
}

/** Called only after a user clicks Recognize; lazy-loaded to keep page load light.
 * Model/engine files are copied into public/ocr at build time. The file never
 * leaves this browser during OCR. Server upload happens later on approval.
 */
export async function readMirrorScreenshotWithTesseract(
  file: File, options: ReadOptions = {}
): Promise<OcrReadResult> {
  const {canvas, width, height} = await prepareImage(file);
  // No static import; Vite builds a separate on-demand chunk.
  const { createWorker, PSM } = await import('tesseract.js');
  let completed=0,total=1;

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    worker = await createWorker('eng', undefined, {
    workerPath: sameOriginAsset('worker.min.js'),
    corePath: sameOriginAsset('core'),
    langPath: sameOriginAsset('lang'),
    workerBlobURL: false,
    gzip: true,
    logger: entry => {
      if (entry.status === 'recognizing text' && typeof entry.progress === 'number') {
        options.onProgress?.(Math.round((completed+Math.max(0, Math.min(1, entry.progress)))*100/total));
      }
    }
    });
    const ctx=canvas.getContext('2d')!;
    const regions=detectLeaderboardRows(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
    if(regions.length){
      const reads=regions.map(()=>({rank:'',name:'',damage:''}));
      const scores:number[]=[];
      total=regions.length*3;
      const crop=document.createElement('canvas');
      try{
        for(const field of ['rank','name','damage'] as const){
          await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE,tessedit_char_whitelist:field==='rank'?'0123456789':field==='damage'?'0123456789.,KkMmBbTt':''});
          for(let i=0;i<regions.length;i++){
            const r:Region=regions[i][field];crop.width=r.width+16;crop.height=r.height+16;
            const c=crop.getContext('2d')!;c.fillStyle='#ffffff';c.fillRect(0,0,crop.width,crop.height);
            c.drawImage(canvas,r.left,r.top,r.width,r.height,8,8,r.width,r.height);
            if(options.enhanceContrast??true){
              // Remove pale decorative badge outlines and isolate colored text.
              const data=c.getImageData(0,0,crop.width,crop.height);
              for(let j=0;j<data.data.length;j+=4){
                const R=data.data[j],G=data.data[j+1],B=data.data[j+2];
                const dark=Math.min(R,G,B)<185&&Math.max(R,G,B)-Math.min(R,G,B)>25;
                const v=dark?0:255;data.data[j]=v;data.data[j+1]=v;data.data[j+2]=v;
              }
              c.putImageData(data,0,0);
            }
            const {data}=await worker.recognize(crop);
            reads[i][field]=data.text.trim().replace(/\s+/g,' ');
            if(Number.isFinite(data.confidence))scores.push(data.confidence);
            completed++;options.onProgress?.(Math.round(completed*100/total));
          }
        }
      }finally{crop.width=0;crop.height=0;}
      const candidates=reads.map(({rank:rawRank,name,damage}):OcrCandidate=>{
        const rank=/^\d{1,3}$/.test(rawRank)&&Number(rawRank)>=1&&Number(rawRank)<=500?Number(rawRank):null;
        const warnings:string[]=[];
        if(rank===null)warnings.push('Rank unreadable — review source');
        if(!name)warnings.push('Name unreadable — choose member from source');
        if(!damage)warnings.push('Damage unreadable — enter displayed value');
        return {rank,detectedName:name,damageRaw:damage,sourceLine:[rawRank,name,damage].join(' '),warnings};
      });
      return {text:candidates.map(r=>r.sourceLine).join('\n'),candidates,confidence:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null,width,height};
    }
    if(options.enhanceContrast??true){
      ctx.filter='grayscale(1) contrast(1.55)';ctx.drawImage(canvas,0,0);ctx.filter='none';
    }
    const {data} = await worker.recognize(canvas);
    return {text:data.text.slice(0,20000),confidence:Number.isFinite(data.confidence)
      ? Math.round(data.confidence) : null,width,height};
  } finally {
    canvas.width = 0;canvas.height = 0;
    if (worker) await worker.terminate();
  }
}
