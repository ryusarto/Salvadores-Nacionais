import test from 'node:test';
import assert from 'node:assert/strict';
import {HEROES} from '../../src/data/characters/index.js';
import {setup} from '../helpers/inert-app.js';
const findAction=(node,id)=>node.dataset?.action===id?node:node.children?.map(child=>findAction(child,id)).find(Boolean);

for(const confirm of [false,true])test(`versus waits for its warm render before ${confirm?'manual confirmation':'late automatic entry'}`,t=>{
 const {app,devices}=setup(t);
 Object.assign(app,{screen:'vs',mode:'versus',hero:0,foe:HEROES[1],vsT:confirm?30:240,vsReady:true,arenaWarm:false,vsPacks:[]});
 if(confirm)devices.pressed.ok=true;
 app.tick();
 assert.equal(app.screen,'vs','decoded assets must get a versus render before fight entry');
 app.render();
 assert.equal(app.arenaWarm,true,'the warm pass happens even under the native touch menu');
 assert.equal(findAction(document.body,'fight').disabled,false,'the native button becomes ready in that same render');
 if(confirm)devices.pressed.ok=true;
 app.tick();
 assert.equal(app.screen,'fight');
});
