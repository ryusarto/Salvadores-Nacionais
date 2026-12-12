/** Project authored source landmarks through the actual rounded crop/resize. */
export function projectSpriteAttachments(attachments, box, placement) {
  if (attachments == null) return undefined;
  if (typeof attachments !== 'object' || Array.isArray(attachments)) throw Error('Invalid source attachments.');
  const [left, top, width, height] = placement;
  return Object.fromEntries(Object.entries(attachments).map(([name, point]) => {
    if (!/^[a-z][a-zA-Z0-9-]*$/.test(name) || !Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) throw Error('Invalid source attachment: ' + name);
    const [x, y] = point;
    if (x < box.left || y < box.top || x >= box.left + box.width || y >= box.top + box.height) throw Error('Source attachment outside complete drawing: ' + name);
    return [name, [left + (x - box.left) * width / box.width, top + (y - box.top) * height / box.height]];
  }));
}
