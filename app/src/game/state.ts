export type GameState = "title" | "playing" | "paused" | "levelcomplete" | "gameover" | "victory";
const TRANSITIONS: Record<GameState, readonly GameState[]> = {
  title: ["playing"], playing: ["paused", "levelcomplete", "gameover", "victory", "title"],
  paused: ["playing", "title"], levelcomplete: ["playing", "title"], gameover: ["playing", "title"], victory: ["playing", "title"],
};
export class GameStateMachine {
  private current: GameState = "title";
  get state(): GameState { return this.current; }
  is(...states: GameState[]): boolean { return states.includes(this.current); }
  transition(next: GameState): void {
    if (next === this.current) return;
    if (!TRANSITIONS[this.current].includes(next)) throw new Error(`illegal state transition: ${this.current} -> ${next}`);
    this.current = next;
  }
}
