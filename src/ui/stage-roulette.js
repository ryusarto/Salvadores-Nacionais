/** Quick map roll in fixed 60 Hz menu ticks. The draw is made once, before animation. */
export function createStageRoll(count, random = Math.random) {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('Map count must be positive');
  const target = Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
  // A complete pass, then a quick second pass ending on the sampled map.
  return { target, tick: 0, index: 0, hops: count + target + 1, count };
}
export function advanceStageRoll(roll) {
  roll.tick++;
  const hop = Math.floor(roll.tick / 3);
  roll.index = Math.min(hop, roll.hops - 1) % roll.count;
  // Brief hold on the result; overall duration is 0.5–0.8 s for seven maps.
  return roll.tick >= roll.hops * 3 + 6;
}
