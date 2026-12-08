import fs from 'node:fs/promises';
import path from 'node:path';

// Preserve previously shared links and embeds pointing at the authoring build.
export const legacyRedirect='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Salvadores Nacionais</title><script>location.replace("../index.html"+location.search+location.hash)</script><noscript><meta http-equiv="refresh" content="0;url=../index.html"></noscript><a href="../index.html">Abrir o jogo</a></html>\n';
export async function writeLegacyRedirect(root){
 await fs.mkdir(path.join(root,'dist'),{recursive:true});
 await fs.writeFile(path.join(root,'dist/salvadores-nacionais.html'),legacyRedirect);
 return Buffer.byteLength(legacyRedirect);
}
