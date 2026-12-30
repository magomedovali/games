import type { HudSnapshot } from "./types";
import { WEAPONS, type WeaponId } from "./config";

export type UiAction = "start" | "resume" | "next" | "restart" | "mute" | "title";

export class GameUI {
  private fields = new Map<string, HTMLElement>();
  private damageTimer = 0;
  private hitTimer = 0;
  private lastState = "";
  private onAction: (action: UiAction) => void = () => undefined;

  constructor(private root: HTMLElement) {
    root.innerHTML = `
      <div class="vignette"></div><div class="grain"></div><div class="damage-flash"></div>
      <section class="hud" aria-label="Игровой интерфейс">
        <div class="top-left"><div class="eyebrow">ОПЕРАЦИЯ «ПОСЛЕДНИЙ ДВОР»</div><div class="level-line"><span data-f="level">УРОВЕНЬ 1 / 5</span><i></i><span data-f="levelName">ЗАДНИЙ ДВОР</span></div><div class="objective"><span class="objective-dot"></span><span data-f="objective">ЗАЧИСТИТЬ СЕКТОР</span></div></div>
        <div class="top-right"><div class="score-label">СЧЁТ</div><div class="score" data-f="score">000000</div><div class="best">РЕКОРД <span data-f="best">000000</span></div></div>
        <div class="crosshair"><b></b><b></b><b></b><b></b><i></i></div>
        <div class="hitmarker"><b></b><b></b><b></b><b></b></div>
        <div class="message" data-f="message"></div>
        <div class="bottom-left"><div class="health-caption"><span>СОСТОЯНИЕ</span><span data-f="healthText">100</span></div><div class="health-row"><span class="health-plus">+</span><div class="health-track"><div class="health-fill" data-f="healthBar"></div></div></div><div class="statline"><span data-f="kills">0 УБИЙТВ</span><span data-f="headshots">0 В ГОЛОВУ</span></div></div>
        <div class="weapon-panel"><div class="weapon-slots">${(["pistol", "shotgun", "rifle"] as WeaponId[]).map((id, i) => `<div class="weapon-slot" data-weapon="${id}"><span class="slot-key">${i + 1}</span><span>${WEAPONS[id].shortName}</span><small>${id === "rifle" ? "АВТО" : id === "shotgun" ? "9 ДРОБИН" : "ПОЛУАВТО"}</small></div>`).join("")}</div><div class="ammo-row"><div><div class="weapon-name" data-f="weaponName">ПИСТОЛЕТ «ГРАЧ»</div><div class="reload-label" data-f="reloadLabel"></div></div><div class="ammo"><strong data-f="ammo">12</strong><span>/ <b data-f="reserve">72</b></span></div></div><div class="reload-track"><div data-f="reloadBar"></div></div></div>
        <div class="controls-hint">WASD ДВИЖЕНИЕ <i>•</i> SHIFT БЕГ <i>•</i> R ПЕРЕЗАРЯДКА <i>•</i> ESC ПАУЗА</div>
      </section>
      <section class="screen title-screen" data-screen="title"><div class="screen-card title-card"><div class="kicker"><span></span> PROTOCOL // 05</div><h1>ПОСЛЕДНИЙ<br><em>ДВОР</em></h1><p class="lead">Пять секторов. Три ствола.<br>Ни одного пути назад.</p><div class="mission"><span>ЗАДАЧА</span><p>Зачистите пять секторов от заражённых. С каждым уровнем их становится больше, они двигаются быстрее и бьют сильнее.</p></div><button class="primary" data-action="start"><span>НАЧАТЬ ОПЕРАЦИЮ</span><kbd>SPACE</kbd></button><div class="title-meta"><span>5 УРОВНЕЙ</span><span>4 ТИПА ЗОМБИ</span><span>3 ОРУЖИЯ</span></div><div class="manual"><b>УПРАВЛЕНИЕ</b><p>WASD — движение · Мышь — обзор · ЛКМ — огонь<br>1 / 2 / 3 или Q / колесо — смена оружия · ПКМ — прицел<br>Shift — бег · R — перезарядка · Esc — пауза</p></div></div><div class="build-label">LAST YARD // FIELD BUILD 1.0</div></section>
      <section class="screen pause-screen" data-screen="paused"><div class="screen-card compact"><div class="kicker">ОПЕРАЦИЯ ПРИОСТАНОВЛЕНА</div><h2>ПАУЗА</h2><p data-f="pauseLevel">УРОВЕНЬ 1 — ЗАДНИЙ ДВОР</p><button class="primary" data-action="resume">ПРОДОЛЖИТЬ <kbd>ESC</kbd></button><button class="secondary" data-action="restart">НАЧАТЬ ЗАНОВО</button><button class="text-button" data-action="mute" data-f="mute">ЗВУК: ВКЛ</button></div></section>
      <section class="screen complete-screen" data-screen="levelcomplete"><div class="screen-card compact"><div class="kicker success">СЕКТОР ЗАЧИЩЕН</div><h2 data-f="completeTitle">УРОВЕНЬ 1 ПРОЙДЕН</h2><div class="report"><div><span>УБИЙТВА</span><b data-f="completeKills">0</b></div><div><span>В ГОЛОВУ</span><b data-f="completeHeadshots">0</b></div><div><span>СЧЁТ</span><b data-f="completeScore">0</b></div></div><p class="next-label">ДАЛЬШЕ: <strong data-f="nextLevel">СТОЯНКА</strong></p><p class="supply">+ 25 здоровья и пополнение боезапаса</p><button class="primary" data-action="next">СЛЕДУЮЩИЙ СЕКТОР <kbd>SPACE</kbd></button></div></section>
      <section class="screen end-screen" data-screen="gameover"><div class="screen-card compact danger"><div class="kicker">СИГНАЛ ПОТЕРЯН</div><h2>ВЫ ПОГИБЛИ</h2><p>Заражённые удержали сектор.</p><div class="final-score"><span>ИТОГОВЫЙ СЧЁТ</span><b data-f="finalScore">0</b></div><button class="primary" data-action="restart">ПОВТОРИТЬ ОПЕРАЦИЮ <kbd>SPACE</kbd></button></div></section>
      <section class="screen end-screen victory-screen" data-screen="victory"><div class="screen-card compact victory"><div class="kicker success">ВСЕ ПЯТЬ СЕКТОРОВ ЗАЧИЩЕНЫ</div><h2>РАССВЕТ</h2><p>Последний двор удержан. Операция завершена.</p><div class="final-score"><span>ИТОГОВЫЙ СЧЁТ</span><b data-f="victoryScore">0</b></div><button class="primary" data-action="restart">СЫГРАТЬ ЕЩЁ РАЗ <kbd>SPACE</kbd></button></div></section>
    `;
    root.querySelectorAll<HTMLElement>("[data-f]").forEach(el => this.fields.set(el.dataset.f!, el));
    root.addEventListener("click", this.handleClick);
  }

  private handleClick = (event: Event): void => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-action]");
    if (button) this.onAction(button.dataset.action as UiAction);
  };

  bind(action: (action: UiAction) => void): void { this.onAction = action; }
  damage(): void { this.damageTimer = 0.24; }
  hit(head: boolean): void { this.hitTimer = head ? 0.19 : 0.12; this.root.classList.toggle("headshot", head); }

  update(snapshot: HudSnapshot, dt: number): void {
    if (snapshot.state !== this.lastState) {
      this.lastState = snapshot.state;
      this.root.dataset.state = snapshot.state;
    }
    const text: Record<string, string> = {
      level: `УРОВЕНЬ ${snapshot.level} / ${snapshot.totalLevels}`,
      levelName: snapshot.levelName,
      objective: snapshot.remaining > 0 ? `ОСТАЛОСЬ: ${snapshot.remaining}` : "СЕКТОР ЗАЧИЩЕН",
      score: String(snapshot.score).padStart(6, "0"), best: String(snapshot.best).padStart(6, "0"),
      healthText: String(Math.max(0, Math.ceil(snapshot.health))), kills: `${snapshot.kills} УБИЙТВ`, headshots: `${snapshot.headshots} В ГОЛОВУ`,
      weaponName: snapshot.weaponName, ammo: String(snapshot.ammo).padStart(2, "0"), reserve: String(snapshot.reserve),
      message: snapshot.message, pauseLevel: `УРОВЕНЬ ${snapshot.level} — ${snapshot.levelName}`,
      completeTitle: `УРОВЕНЬ ${snapshot.level} ПРОЙДЕН`, completeKills: String(snapshot.kills), completeHeadshots: String(snapshot.headshots), completeScore: String(snapshot.score),
      nextLevel: snapshot.level < snapshot.totalLevels ? `${snapshot.level + 1}. ${snapshot.nextLevelName}` : "",
      finalScore: String(snapshot.score), victoryScore: String(snapshot.score), mute: snapshot.muted ? "ЗВУК: ВЫКЛ" : "ЗВУК: ВКЛ",
      reloadLabel: snapshot.reloading ? "ПЕРЕЗАРЯДКА..." : snapshot.ammo === 0 ? "R — ПЕРЕЗАРЯДКА" : snapshot.aiming ? "ПРИЦЕЛИВАНИЕ" : "",
    };
    for (const [key, value] of Object.entries(text)) {
      const el = this.fields.get(key);
      if (el && el.textContent !== value) el.textContent = value;
    }
    this.fields.get("healthBar")!.style.width = `${Math.max(0, snapshot.health)}%`;
    this.root.classList.toggle("low-health", snapshot.health <= 30);
    this.fields.get("reloadBar")!.style.width = `${snapshot.reloadProgress * 100}%`;
    this.root.classList.toggle("is-reloading", snapshot.reloading);
    this.root.classList.toggle("is-aiming", snapshot.aiming);
    this.root.querySelectorAll<HTMLElement>("[data-weapon]").forEach(el => el.classList.toggle("active", el.dataset.weapon === snapshot.weapon));
    this.damageTimer = Math.max(0, this.damageTimer - dt);
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    this.root.classList.toggle("damaged", this.damageTimer > 0);
    this.root.classList.toggle("hit", this.hitTimer > 0);
  }

  dispose(): void { this.root.removeEventListener("click", this.handleClick); this.root.innerHTML = ""; }
}
