// Pass this closure-free function to Playwright's page.evaluate. Body drawings
// may reach the game directly or through the armor/stun glow canvas.
export function installSpriteDrawCapture({drawsKey,compositesKey,renderWidth,renderWidths,cellSize}){
 const widths=renderWidths||[renderWidth];
 const game=document.getElementById('game').getContext('2d');
 window[drawsKey]=[];window[compositesKey]=new Set();
 const offscreen=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1).getContext('2d'):null;
 const prototypes=new Set([Object.getPrototypeOf(game),offscreen&&Object.getPrototypeOf(offscreen)].filter(Boolean));
 for(const prototype of prototypes){
  const draw=prototype.drawImage;
  prototype.drawImage=function(...args){
   if(this===game)window[compositesKey].add(args[0]);
   if(args.length===9&&(!cellSize||args[3]===cellSize&&args[4]===cellSize)&&widths.some(width=>Math.abs(args[7]-width)<.001)){
    window[drawsKey].push({index:args[1]/args[3],cell:args[3],sourceWidth:args[0].width||args[0].naturalWidth,width:args[7],height:args[8],layer:this===game?null:this.canvas});
   }
   return draw.apply(this,args);
  };
 }
}
