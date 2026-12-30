import type { GameState } from "./state";
import type { WeaponId } from "./config";
export interface HudSnapshot {
  state: GameState; health: number; level: number; totalLevels: number; levelName: string; levelSubtitle: string; nextLevelName: string;
  remaining: number; score: number; best: number; kills: number; headshots: number; weapon: WeaponId;
  weaponName: string; ammo: number; reserve: number; magazine: number; reloading: boolean; reloadProgress: number;
  message: string; muted: boolean; aiming: boolean;
}
