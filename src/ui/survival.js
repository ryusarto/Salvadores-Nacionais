import { SYS } from '../data/system.js';

/** Vida recuperada entre uma luta e outra, em parte da vida máxima. */
export const SURVIVAL_HEAL = 0.3;
export const createSurvival = () => ({ wins: 0, hp: null, super: 0, foe: null, stage: null });

/** A CPU sobe meio nível a cada duas vitórias, do FÁCIL ao DIFÍCIL. */
export function survivalDifficulty(wins) {
  const level = Math.min(2, Math.floor(wins / 2) * 0.5);
  return SYS.DIFFICULTY.reduce((best, d) => Math.abs(d.level - level) < Math.abs(best.level - level) ? d : best);
}

/** Próximo rival e próxima arena, sem repetir os da luta anterior. */
export function nextSurvivalFight(run, rivals, stages, hero, random = Math.random) {
  const pick = (list, skip) => { const pool = list.filter(x => x.id !== skip); return pool[Math.floor(random() * pool.length)] || list[0]; };
  const foe = pick(rivals.filter(x => x.id !== hero), run.foe), stage = pick(stages, run.stage);
  run.foe = foe.id; run.stage = stage.id;
  return { foe, stage: stage.id };
}

/** Guarda a vida com que o jogador saiu da luta. */
export function surviveFight(run, fighter) {
  run.wins++;
  run.hp = Math.min(fighter.maxHp, Math.round(fighter.hp + fighter.maxHp * SURVIVAL_HEAL));
  run.super = fighter.super;
}
