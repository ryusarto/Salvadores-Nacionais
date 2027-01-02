const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const quantize=(n,step)=>Math.max(step,Math.round(n/step)*step);
/** Apply quality AFTER the native-size floor, so every level saves pixels.
 * CSS geometry, native HUD and the 60 Hz simulation remain independent.
 */
export function mobileBackingSize(width,height,{dpr=1,scale=1,portrait=false}={}) {
  const density=Math.min(Number(dpr)||1,2),quality=clamp(Number(scale)||1,.5,1);
  let nativeWidth,nativeHeight,backingWidth,backingHeight;
  if(portrait){
    nativeWidth=clamp(quantize(width*density,16),768,1280);
    nativeHeight=nativeWidth*9/16;
    backingWidth=quantize(nativeWidth*quality,16);
    backingHeight=backingWidth*9/16;
  }else{
    const nativePixels=clamp(height*density,320,1080);
    nativeHeight=quantize(nativePixels,8);
    nativeWidth=Math.ceil(nativeHeight*width/height);
    backingHeight=quantize(nativePixels*quality,8);
    backingWidth=Math.max(1,Math.ceil(backingHeight*width/height));
  }
  return {width:backingWidth,height:backingHeight,nativeWidth,nativeHeight,
    requestedScale:quality,effectiveScale:backingHeight/nativeHeight,
    pixels:backingWidth*backingHeight};
}

/**
 * Sprite memory for this device. Fighters fill up to 500 units of the 1080-unit
 * arena, so a phone canvas needs 384 px cells and a full HD one 576 px cells.
 */
export function spriteMemoryFor({touch=false,width=1920,height=1080,dpr=1,deviceMemory}={}) {
  const MB=1024*1024;
  if(touch){
    const small=Math.min(width,height)*Math.min(Number(dpr)||1,2)<=900;
    return {maxCell:small?384:576,budget:(deviceMemory<=2?140:220)*MB};
  }
  return {maxCell:576,budget:(deviceMemory<8?320:520)*MB};
}
