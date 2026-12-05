import sharp from 'sharp';
import {createHash} from 'node:crypto';

export const ENCODING_VERSION = 'rgb-grid4-alpha-exact-v1';
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// Quantize only unassociated RGB. Never let a colour encoder quantize alpha.
export function quantizeRGB(raw) {
  const out = Buffer.from(raw);
  for (let i=0; i<out.length; i+=4) {
    if (!out[i+3]) out.fill(0,i,i+3);
    else for (let c=0;c<3;c++) out[i+c] = Math.min(255,Math.round(out[i+c]/4)*4);
  }
  return out;
}

export function compareRGBA(source, target) {
  if (source.length!==target.length) throw Error('Different raster lengths');
  let alphaChanges=0,maxRGBError=0,squareError=0,visibleChannels=0;
  const alpha=Buffer.alloc(source.length/4);
  for(let i=0,j=0;i<source.length;i+=4,j++){
    alpha[j]=target[i+3];
    if(source[i+3]!==target[i+3])alphaChanges++;
    if(source[i+3])for(let c=0;c<3;c++){
      const error=Math.abs(source[i+c]-target[i+c]);
      maxRGBError=Math.max(maxRGBError,error);squareError+=error*error;visibleChannels++;
    }
  }
  return {alphaChanges,maxRGBError,alphaSha256:hash(alpha),psnr: squareError ? 10*Math.log10(255**2/(squareError/visibleChannels)) : null};
}

export function cellHashes(raw,width,height){
  if(width%height!==0)return [];
  const cell=Buffer.alloc(height*height*4),result=[];
  for(let n=0;n<width/height;n++){
    for(let y=0;y<height;y++)raw.copy(cell,y*height*4,(y*width+n*height)*4,(y*width+(n+1)*height)*4);
    // Hidden RGB has no bearing on whether a drawing is distinct.
    for(let i=0;i<cell.length;i+=4)if(!cell[i+3])cell.fill(0,i,i+3);
    result.push(hash(cell));
  }
  return result;
}

export async function encodeAsset(input,{force=false,effort=6}={}){
  const {data:source,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const candidate=await sharp(quantizeRGB(source),{raw:info}).webp({lossless:true,effort}).toBuffer();
  const decoded=await sharp(candidate).ensureAlpha().raw().toBuffer();
  const proof=compareRGBA(source,decoded);
  if(proof.alphaChanges||proof.maxRGBError>2)throw Error('Encoding violated the RGB/alpha contract');
  const originalCells=cellHashes(source,info.width,info.height),encodedCells=cellHashes(decoded,info.width,info.height);
  const distinct=new Set(originalCells).size===new Set(encodedCells).size;
  // A matching poster may need the same colour transform even if it is tiny.
  // Already identical pixels need no forced replacement.
  const accepted=distinct&&(candidate.length<input.length*.95||(force&&proof.maxRGBError>0));
  return {bytes:accepted?candidate:input,record:{width:info.width,height:info.height,frames:originalCells.length,
    changed:accepted,reason:accepted?'bounded-rgb':!distinct?'drawing-collision':'no-useful-saving',
    originalBytes:input.length,bytes:accepted?candidate.length:input.length,
    originalSha256:hash(input),sha256:hash(accepted?candidate:input),
    originalCells,encodedCells:accepted?encodedCells:originalCells,
    ...(accepted?proof:compareRGBA(source,source))}};
}
