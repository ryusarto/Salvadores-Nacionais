import fs from 'node:fs/promises';
import path from 'node:path';

export const pwaFiles = ['app.webmanifest', ...[180,192,512].map(size => `app-icons/icon-${size}.png`), 'app-icons/social-card.jpg'];
export async function writePwa(outFile) {
  const root = path.dirname(outFile);
  await fs.mkdir(path.join(root, 'app-icons'), {recursive:true});
  for (const size of [180,192,512]) await fs.copyFile(`src/pwa/icon-${size}.png`,path.join(root,`app-icons/icon-${size}.png`));
  await fs.copyFile('src/pwa/social-card.jpg',path.join(root,'app-icons/social-card.jpg'));
  const manifest = {
    id:'./', name:'Salvadores Nacionais', short_name:'Salvadores', lang:'pt-BR',
    description:'Seu fliperama de luta brasileiro. Jogue em pé ou de lado.',
    start_url:'./'+path.basename(outFile), scope:'./', display:'standalone',
    background_color:'#0a0710', theme_color:'#0a0710',
    icons:[192,512].map(size => ({src:`app-icons/icon-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any maskable'}))
  };
  await fs.writeFile(path.join(root,'app.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
  return (await Promise.all(pwaFiles.map(file=>fs.stat(path.join(root,file))))).reduce((sum,stat)=>sum+stat.size,0);
}
