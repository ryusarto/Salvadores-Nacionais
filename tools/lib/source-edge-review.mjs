/** Default margin gate, with exact-byte manual review of tiny antialias fringes. */
export function validateSourceEdges(rgba, width, height, review, sourceSha256) {
  const pixels = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (x && y && x !== width - 1 && y !== height - 1) continue;
    const at = (y * width + x) * 4;
    if (rgba[at + 3] > 8) pixels.push({ x, y, rgba: Array.from(rgba.subarray(at, at + 4)) });
  }
  if (!pixels.length && !review) return;
  const fail = () => { throw Error('Source ink touches outer edge; regenerate complete margin or provide an exact reviewed AA fringe.'); };
  if (!review || review.type !== 'manual-aa-fringe' || review.sourceSha256 !== sourceSha256 || !/^[a-f0-9]{64}$/.test(sourceSha256) || review.opaqueContourComplete !== true || !review.reviewer || !review.evidence || !Array.isArray(review.pixels)) fail();
  if (!pixels.length || pixels.length > 16 || JSON.stringify(review.pixels) !== JSON.stringify(pixels)) fail();
  for (const pixel of pixels) {
    if (pixel.rgba[3] > 32) fail();
    let near = false;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = pixel.x + dx, y = pixel.y + dy;
      if (dx * dx + dy * dy <= 16 && x >= 0 && y >= 0 && x < width && y < height && rgba[(y * width + x) * 4 + 3] > 127) near = true;
    }
    if (!near) fail();
  }
  // Accept the reviewed source unchanged: no masking, padding, or pixel edits.
}
