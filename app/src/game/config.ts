export const INPUT_CONFIG = { MOUSE_SENS_X: 0.0022, MOUSE_SENS_Y: 0.002, INVERT_X: false, INVERT_Y: false } as const;
export const GAME_CONFIG = { arenaRadius: 21, playerHeight: 1.68, walkSpeed: 4.4, sprintSpeed: 6.7, maxParticles: 360 } as const;

export interface LevelSpec {
  name: string;
  subtitle: string;
  count: number;
  maxActive: number;
  spawnDelay: number;
  healthScale: number;
  speedScale: number;
  damageScale: number;
  fogColor: number;
  fogDensity: number;
  skyColor: number;
  lightColor: number;
}
export const LEVELS: LevelSpec[] = [
  { name: "ЗАДНИЙ ДВОР", subtitle: "Разведка // слабая активность", count: 4, maxActive: 4, spawnDelay: 1.25, healthScale: 0.9, speedScale: 0.9, damageScale: 0.75, fogColor: 0x253235, fogDensity: 0.013, skyColor: 0x111c20, lightColor: 0xa9c5cf },
  { name: "СТОЯНКА", subtitle: "Сектор 2 // быстрые заражённые", count: 7, maxActive: 6, spawnDelay: 1.05, healthScale: 1, speedScale: 1, damageScale: 0.9, fogColor: 0x1d2423, fogDensity: 0.018, skyColor: 0x0d1213, lightColor: 0xb7c5b1 },
  { name: "ДЕПО", subtitle: "Сектор 3 // низкие цели и укрытия", count: 10, maxActive: 8, spawnDelay: 0.9, healthScale: 1.08, speedScale: 1.06, damageScale: 1, fogColor: 0x20221d, fogDensity: 0.02, skyColor: 0x11120e, lightColor: 0xc5b894 },
  { name: "ЛАБОРАТОРИЯ", subtitle: "Сектор 4 // тяжёлые формы", count: 13, maxActive: 10, spawnDelay: 0.76, healthScale: 1.16, speedScale: 1.1, damageScale: 1.12, fogColor: 0x261b1b, fogDensity: 0.022, skyColor: 0x130b0d, lightColor: 0xd3a09b },
  { name: "ЭПИЦЕНТР", subtitle: "Сектор 5 // необратимое заражение", count: 16, maxActive: 12, spawnDelay: 0.62, healthScale: 1.25, speedScale: 1.16, damageScale: 1.25, fogColor: 0x281515, fogDensity: 0.024, skyColor: 0x120708, lightColor: 0xe08d7f },
];

export type WeaponId = "pistol" | "shotgun" | "rifle";
export interface WeaponSpec {
  id: WeaponId; name: string; shortName: string; magazine: number; reserve: number; damage: number;
  headMultiplier: number; interval: number; reload: number; spread: number; pellets: number; recoil: number; range: number; auto: boolean;
}
export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: { id: "pistol", name: "ПИСТОЛЕТ «ГРАЧ»", shortName: "ГРАЧ", magazine: 12, reserve: 72, damage: 38, headMultiplier: 2.4, interval: 0.24, reload: 1.15, spread: 0.0035, pellets: 1, recoil: 0.026, range: 70, auto: false },
  shotgun: { id: "shotgun", name: "ДРОБОВИК «РУБЕЖ»", shortName: "РУБЕЖ", magazine: 6, reserve: 30, damage: 17, headMultiplier: 1.5, interval: 0.82, reload: 1.7, spread: 0.052, pellets: 9, recoil: 0.07, range: 38, auto: false },
  rifle: { id: "rifle", name: "АВТОМАТ «ШТОРМ»", shortName: "ШТОРМ", magazine: 30, reserve: 120, damage: 25, headMultiplier: 2, interval: 0.098, reload: 1.65, spread: 0.009, pellets: 1, recoil: 0.014, range: 80, auto: true },
};
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
