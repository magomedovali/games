import { INPUT_CONFIG } from "./config";
const KEYMAP: Record<string, ["moveX" | "moveZ", 1 | -1]> = { KeyW: ["moveZ", 1], ArrowUp: ["moveZ", 1], KeyS: ["moveZ", -1], ArrowDown: ["moveZ", -1], KeyA: ["moveX", -1], ArrowLeft: ["moveX", -1], KeyD: ["moveX", 1], ArrowRight: ["moveX", 1] };
export class Input {
  moveX = 0; moveZ = 0; yawDelta = 0; pitchDelta = 0; fireHeld = false; aimHeld = false; sprintHeld = false; wheelDelta = 0;
  readonly actions = new Set<string>(); private held = new Set<string>(); private presses = new Set<number>(); private offs: Array<() => void> = [];
  constructor(target: HTMLElement) {
    const on = <T extends Event>(el: Window | Document | HTMLElement, type: string, fn: (e: T) => void, opts?: AddEventListenerOptions) => { const h = fn as EventListener; el.addEventListener(type, h, opts); this.offs.push(() => el.removeEventListener(type, h, opts)); };
    on<KeyboardEvent>(window, "keydown", e => { if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); if (e.code.startsWith("Shift")) this.sprintHeld = true; if (e.repeat) return; if (KEYMAP[e.code]) this.held.add(e.code); this.actions.add(e.code); this.axes(); });
    on<KeyboardEvent>(window, "keyup", e => { this.held.delete(e.code); if (e.code.startsWith("Shift")) this.sprintHeld = false; this.axes(); });
    on(window, "blur", () => this.reset()); on(document, "visibilitychange", () => { if (document.hidden) this.reset(); });
    on<MouseEvent>(window, "mousemove", e => { if (document.pointerLockElement) { this.yawDelta -= e.movementX * INPUT_CONFIG.MOUSE_SENS_X * (INPUT_CONFIG.INVERT_X ? -1 : 1); this.pitchDelta -= e.movementY * INPUT_CONFIG.MOUSE_SENS_Y * (INPUT_CONFIG.INVERT_Y ? -1 : 1); } });
    on<MouseEvent>(target, "mousedown", e => { if (!document.pointerLockElement) return; e.preventDefault(); if (e.button === 0) { this.fireHeld = true; this.presses.add(0); } if (e.button === 2) this.aimHeld = true; });
    on<MouseEvent>(window, "mouseup", e => { if (e.button === 0) this.fireHeld = false; if (e.button === 2) this.aimHeld = false; });
    on<MouseEvent>(target, "contextmenu", e => e.preventDefault()); on<WheelEvent>(target, "wheel", e => { e.preventDefault(); this.wheelDelta += Math.sign(e.deltaY); }, { passive: false });
  }
  private axes(): void { let x = 0, z = 0; for (const code of this.held) { const m = KEYMAP[code]; if (m) { if (m[0] === "moveX") x += m[1]; else z += m[1]; } } const l = Math.max(1, Math.hypot(x, z)); this.moveX = x / l; this.moveZ = z / l; }
  consumeAction(code: string): boolean { const has = this.actions.has(code); if (has) this.actions.delete(code); return has; }
  consumeMousePress(): boolean { const has = this.presses.has(0); if (has) this.presses.delete(0); return has; }
  consumeLook(): { yaw: number; pitch: number } { const r = { yaw: this.yawDelta, pitch: this.pitchDelta }; this.yawDelta = this.pitchDelta = 0; return r; }
  consumeWheel(): number { const w = this.wheelDelta; this.wheelDelta = 0; return w; }
  clearTransient(): void { this.actions.clear(); this.presses.clear(); this.fireHeld = this.aimHeld = false; this.wheelDelta = 0; }
  private reset(): void { this.held.clear(); this.clearTransient(); this.sprintHeld = false; this.yawDelta = this.pitchDelta = 0; this.axes(); }
  dispose(): void { for (const off of this.offs) off(); this.offs = []; this.reset(); }
}
