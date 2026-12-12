import { createHash } from 'node:crypto';

const prefix = 'https://raw.githubusercontent.com/ryusarto/Salvadores-Nacionais/';
const eligible = /^production\/sprites\/final\/(?:fx-)?(?:majis|chapuh|dney)-hd12(?:-esquerda)?\/(?!__first-)[a-zA-Z0-9-]+\.webp$/;
const sha = (algorithm, data) => createHash(algorithm).update(data).digest('hex');

/** Only committed HD12 masters from this repository can use immutable delivery. */
export function heroAssetDelivery(file, bytes, commit, trackedBlob) {
  if (!eligible.test(file) || bytes.length < 200000) return null;
  if (!/^[a-f0-9]{40}$/.test(commit || '')) throw Error('An immutable hero asset requires a full commit SHA.');
  const gitBlob = sha('sha1', Buffer.concat([Buffer.from('blob ' + bytes.length + '\0'), bytes]));
  if (trackedBlob !== gitBlob) throw Error('Commit does not contain these exact hero asset bytes: ' + file);
  return { kind: 'immutable-github-source', commit, gitBlob, url: prefix + commit + '/' + file };
}

export function validateHeroAssetDelivery(file, record) {
  if (!record.delivery) return null;
  const d = record.delivery;
  if (!eligible.test(file) || !/^[a-f0-9]{40}$/.test(d.commit || '') || !/^[a-f0-9]{40}$/.test(d.gitBlob || '')
    || d.kind !== 'immutable-github-source' || d.url !== prefix + d.commit + '/' + file
    || record.bytes < 200000 || record.changed || record.sha256 !== record.originalSha256 || record.bytes !== record.originalBytes) {
    throw Error('Invalid immutable hero delivery record: ' + file);
  }
  return d.url;
}
