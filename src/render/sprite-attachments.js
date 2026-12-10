/** Convert a landmark of the drawing actually rendered into the caller's mirrored space. */
export function spriteAttachmentPoint(sample, name) {
  const point = sample?.attachments?.[sample.index]?.[name];
  if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) return null;
  const unit = sample.size / 768;
  if (!(unit > 0) || point.some(n => n < 0 || n >= 768)) return null;
  return { x: (point[0] - 384) * unit * (sample.nativeLeft ? -1 : 1), y: (point[1] - 700) * unit };
}
