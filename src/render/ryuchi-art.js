import { SYS } from '../data/system.js';
import { RYUCHI_ART_CROPS } from '../data/ryuchi-art.js';
import { RYUCHI_LEFT_ART_CROPS } from '../data/ryuchi-left-art.js';
import { drawSpriteLayer } from './sprites.js';
const phase=(t,n)=>Math.max(0,Math.min(5,Math.floor(t/Math.max(1,n)*6)));
const bodyBox=(f,box)=>{const scale=(f.ch.spriteScale??.92)/.92;return{...box,x:box.x*scale,y:box.y*scale,w:box.w*scale,h:box.h*scale};};
function draw(c,a,left=false,local=false){
 const crops=left?RYUCHI_LEFT_ART_CROPS:RYUCHI_ART_CROPS;
 return drawSpriteLayer(c,left?'ryuchi-esquerda-fx':'ryuchi-fx',a.name,a.index,{...a.box,face:left&&local?-1:1,crop:crops[a.name]});
}
export function ryuchiEntityArt(e,owner){
 if(owner!=='ryuchi'||e.kind!=='slash')return null;
 return{name:'onda-cortante',index:Math.floor(e.age/3)%6,view:e.dir<0?'left':'right',box:{x:e.x,y:SYS.GROUND_Y-e.y-e.h/2,w:e.w*1.6,h:e.h,anchor:'center'}};
}
export function drawRyuchiEntity(c,e,owner){const a=ryuchiEntityArt(e,owner);if(!a)return false;draw(c,a,a.view==='left');return true;}
export function ryuchiAttackArt(f){
 if(f.ch.id!=='ryuchi'||f.state!=='attack'||!f.move)return null;
 const m=f.move,key=f.moveKey;
 if(key==='2S'&&f.sf>=m.hold.at)return{name:'fx-fio',index:Math.min(5,Math.floor((f.holdT||0)/15)),box:bodyBox(f,{x:-30,y:-230,w:130+Math.min(3,Math.floor((f.holdT||0)/25))*40,h:240,anchor:'center'})};
 if(key==='stM'){const w=m.flags.counter;if(f.sf<w.from||f.sf>w.to)return null;return{name:'fx-contra',index:phase(f.sf-w.from,w.to-w.from+1),box:bodyBox(f,{x:80,y:-300,w:190,h:190,anchor:'center'})};}
 const h=m.hits.find(h=>f.sf>=h.from&&f.sf<=h.to);if(!h)return null;
 if(['5L','5M','5H','2L','2M','2H','3H','6M','jL','jM','jH','5LL','5LLL','stL','c1','c2','throw','blindado'].includes(key))return null;
 const scream=key==='SA1'||key==='SA3';
 const name=scream?(key==='SA3'?'fx-agudo-final':'fx-agudo'):key==='c2'?'fx-estocada':['2H','4S'].includes(key)?'fx-lua':'fx-corte';
 return{name,index:phase(f.sf-h.from,h.to-h.from+1),box:{x:scream?0:h.box.x+h.box.w/2,y:scream?-h.box.h/2:-(h.box.y+h.box.h/2),w:h.box.w,h:h.box.h,anchor:'center'}};
}
/** Sonic fronts use the same authored contact boxes as combat, in local fighter space.
 * Code-native ink ellipses stay crisp across a 3000px wave instead of enlarging a 500px sprite.
 */
export function ryuchiSonicFronts(f) {
 if(f.ch.id!=='ryuchi'||f.state!=='attack'||f.moveKey!=='SA3'||!f.move)return [];
 return f.move.hits.flatMap((h,i)=>{
  const age=f.sf-h.from;
  if(age<0||f.sf>h.to+5)return [];
  return [{radius:h.box.w/2,height:h.box.h,alpha:f.sf<=h.to?1:Math.max(0,1-(f.sf-h.to)/6),final:i===f.move.hits.length-1}];
 });
}
function drawSonicFronts(c,f) {
 c.save();
 if(f.sf<=f.move.startup){
  const p=f.sf/Math.max(1,f.move.startup);
  c.globalAlpha=.35+.65*p;c.strokeStyle='#d2edf8';c.lineWidth=5;
  c.beginPath();c.ellipse(0,-390,35+45*p,30+35*p,0,0,Math.PI*2);c.stroke();
 }
 for(const front of ryuchiSonicFronts(f)){
  c.globalAlpha=front.alpha;
  for(const factor of [.66,.83,1]){
   c.beginPath();c.ellipse(0,-front.height/2,front.radius*factor,front.height*.48*factor,0,0,Math.PI*2);
   c.strokeStyle='#121a2b';c.lineWidth=front.final?15:11;c.stroke();
   c.strokeStyle=front.final?'#fff7d0':'#d2edf8';c.lineWidth=front.final?8:5;c.stroke();
  }
 }
 c.restore();
}
export function drawRyuchiAttack(c,f){
 if(f.ch.id!=='ryuchi'||f.state!=='attack')return false;
 if(f.moveKey==='SA3'){drawSonicFronts(c,f);return true;}
 const a=ryuchiAttackArt(f);if(a)draw(c,a,f.face<0,true);
 return true; // Own the layer even while lazy art loads; never add legacy trails.
}
export function drawRyuchiParticle(c,p){return draw(c,{name:p.name,index:phase(p.t,p.dur),box:{x:p.x,y:p.y,w:p.w,h:p.h,anchor:'center'}},p.face<0);}
