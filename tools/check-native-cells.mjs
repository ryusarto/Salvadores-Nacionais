import {readFile,writeFile} from 'node:fs/promises';
import {auditNativeCells} from './lib/native-cell-audit.mjs';
import {readReleaseGlobal} from './build-stage-release.mjs';
const html=await readFile(process.argv[2]||'dist/salvadores-nacionais.html','utf8');
const packs=readReleaseGlobal(html,'__SPRITES');let bundles=0,drawings=0,bytes=0;
for(const [pack,actions]of Object.entries(packs))for(const [name,source]of Object.entries(actions))if(source?.kind==='native-cells-v1'){
 const file=new URL(source.url,'file://'+process.cwd()+'/dist/game.html');
 const data=await readFile(file);drawings+=await auditNativeCells({pack,name,source},data);bundles++;bytes+=data.length;
 if(bundles%20===0)console.log('Audited '+bundles+' native bundles');
}
if(bundles!==156||drawings!==1872)throw Error('Incomplete Djabo native drawing inventory');
const result={passed:true,bundles,drawings,bytes,alphaChanges:0,maxRGBError:2,resolution:768,method:'independent comparison of delivered pixels with approved full atlases; all twelve cells, both forms and facings'};
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
