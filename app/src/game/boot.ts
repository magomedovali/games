import * as THREE from "three";
import { GameLoop } from "./engine";
import { Input } from "./input";
import { AudioSystem } from "./audio";
import { GAME_CONFIG, LEVELS, WEAPONS, mulberry32, type WeaponId, type WeaponSpec } from "./config";
import { GameStateMachine } from "./state";
import { World } from "./world";
import { Zombie, type HitZone, type ZombieKind } from "./zombie";
import { WeaponSystem } from "./weapons";
import { Effects } from "./effects";
import { Pickups, type PickupKind } from "./pickups";
import { GameUI, type UiAction } from "./ui";
import { highScore } from "./storage";
import type { HudSnapshot } from "./types";

interface DebugState extends HudSnapshot {
  player: { x: number; y: number; z: number };
  activeZombies: Array<{ kind: ZombieKind; health: number; x: number; z: number }>;
  queued: number;
  fps: number;
  drawCalls: number;
  triangles: number;
}
interface GameDebug {
  getState: () => DebugState;
  start: () => void;
  selectWeapon: (id: WeaponId) => void;
  clearLevel: () => void;
  spawnTarget: (kind?: ZombieKind, distance?: number) => void;
  showcase: () => void;
  setHealth: (value: number) => void;
  forceGameOver: () => void;
  pause: () => void;
  resume: () => void;
}
declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number };
    __GAME_READY__?: boolean;
    __gameDebug?: GameDebug;
  }
}

let session: { dispose: () => void } | null = null;

export function startGame(canvas: HTMLCanvasElement, overlay: HTMLDivElement): void {
  stopGame();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 110);
  camera.rotation.order = "YXZ";
  scene.add(camera);
  const viewLight = new THREE.PointLight(0xd5ddd5, 2.2, 3.5, 1.4);
  viewLight.position.set(0.15, 0.2, 0.1);
  camera.add(viewLight);
  const hemisphere = new THREE.HemisphereLight(0xb8cdd2, 0x20241d, 2.15);
  const ambient = new THREE.AmbientLight(0xaab5ae, 0.62);
  const moon = new THREE.DirectionalLight(0xa9c5cf, 2.8);
  moon.position.set(-8, 18, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = moon.shadow.camera.bottom = -25;
  moon.shadow.camera.right = moon.shadow.camera.top = 25;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 55;
  moon.shadow.bias = -0.0004;
  scene.add(hemisphere, ambient, moon);

  const input = new Input(canvas);
  const audio = new AudioSystem();
  const ui = new GameUI(overlay);
  const effects = new Effects(scene);
  const pickups = new Pickups(scene);
  const state = new GameStateMachine();
  const seed = 41723;
  const random = mulberry32(seed);
  let world = new World(seed, 0);
  scene.add(world.group);
  let level = 1;
  let health = 100;
  let score = 0;
  let best = highScore.get();
  let kills = 0;
  let headshots = 0;
  let spawnSerial = 0;
  let spawnTimer = 0;
  let message = "";
  let messageTimer = 0;
  let hurtCooldown = 0;
  let groanCooldown = 0;
  let yaw = 0;
  let pitch = 0;
  let walkCycle = 0;
  let cameraShake = 0;
  let fps = 60;
  let fpsFrames = 0;
  let fpsStart = performance.now();
  let disposed = false;
  const player = new THREE.Vector3(0, 0, 7);
  const zombies: Zombie[] = [];
  let queue: ZombieKind[] = [];
  const raycaster = new THREE.Raycaster();
  const rayTargets: THREE.Object3D[] = [];
  const shotDirection = new THREE.Vector3();
  const baseDirection = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const cameraWorld = new THREE.Vector3();
  const muzzleWorld = new THREE.Vector3();
  const endpoint = new THREE.Vector3();
  const impactNormal = new THREE.Vector3();
  const spawnPoint = new THREE.Vector3();
  const pushDirection = new THREE.Vector3(0, 0, -1);

  const weapons = new WeaponSystem(camera, {
    fire: (spec, muzzle) => fireWeapon(spec, muzzle),
    reload: () => audio.sfx("reload"),
    empty: () => audio.sfx("empty"),
    switch: () => audio.sfx("ui"),
  });
  weapons.root.visible = false;

  function setMessage(text: string, seconds = 1.8): void { message = text; messageTimer = seconds; }

  function clearZombies(): void {
    for (const zombie of zombies) scene.remove(zombie.group);
    zombies.length = 0;
  }

  function makeZombie(kind: ZombieKind, position: THREE.Vector3): Zombie {
    const spec = LEVELS[level - 1];
    const zombie = new Zombie(scene, kind, position, spawnSerial++, spec.healthScale, spec.speedScale, spec.damageScale);
    zombies.push(zombie);
    return zombie;
  }

  function titleTableau(): void {
    clearZombies();
    const poses: Array<[ZombieKind, number, number]> = [["walker", 3.2, 0], ["runner", 0.9, -3.1], ["brute", 5.3, -3.8]];
    for (const [kind, x, z] of poses) {
      const zombie = makeZombie(kind, new THREE.Vector3(x, 0, z));
      zombie.group.rotation.y = Math.PI;
    }
  }

  function levelQueue(index: number): ZombieKind[] {
    const sets: ZombieKind[][] = [
      ["walker", "walker", "walker", "walker"],
      ["walker", "runner", "walker", "walker", "runner", "walker", "runner"],
      ["walker", "crawler", "runner", "walker", "crawler", "runner", "walker", "runner", "crawler", "walker"],
      ["walker", "runner", "crawler", "brute", "walker", "runner", "crawler", "walker", "brute", "runner", "crawler", "walker", "brute"],
      ["brute", "runner", "crawler", "walker", "runner", "brute", "crawler", "runner", "walker", "crawler", "brute", "runner", "crawler", "walker", "runner", "brute"],
    ];
    return [...sets[index]];
  }

  function rebuildWorld(index: number): void {
    clearZombies();
    pickups.clear();
    scene.remove(world.group);
    world.dispose();
    world = new World(seed + index * 97, index);
    scene.add(world.group);
    const spec = LEVELS[index];
    scene.background = new THREE.Color(spec.skyColor);
    scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity);
    moon.color.setHex(spec.lightColor);
    hemisphere.color.setHex(spec.lightColor);
    queue = levelQueue(index);
    spawnTimer = 0;
    pickups.spawn("ammo", new THREE.Vector3(-3.5, 0, 4.5));
    if (index > 0) pickups.spawn("health", new THREE.Vector3(6.5, 0, -1.5));
  }

  function spawnNext(): void {
    const kind = queue.shift();
    if (!kind) return;
    world.randomSpawn(player, spawnPoint);
    makeZombie(kind, spawnPoint);
  }

  function prepareLevel(): void {
    player.set(0, 0, 11);
    yaw = 0;
    pitch = 0;
    camera.position.set(player.x, GAME_CONFIG.playerHeight, player.z);
    camera.rotation.set(0, 0, 0);
    weapons.root.visible = true;
    const initial = Math.min(2, LEVELS[level - 1].maxActive);
    const first = queue.shift();
    if (first) makeZombie(first, new THREE.Vector3(0, 0, 2.5));
    for (let i = 1; i < initial; i++) spawnNext();
    spawnTimer = LEVELS[level - 1].spawnDelay;
    setMessage(`УРОВЕНЬ ${level} // ${LEVELS[level - 1].name}`, 2.4);
    audio.sfx("wave");
  }

  function requestLock(): void {
    if (document.pointerLockElement !== canvas) {
      try { void canvas.requestPointerLock(); } catch { /* Keyboard play remains available if the browser denies pointer lock. */ }
    }
  }

  function startRun(): void {
    if (!state.is("playing")) state.transition("playing");
    level = 1;
    health = 100;
    score = 0;
    kills = 0;
    headshots = 0;
    hurtCooldown = 0;
    weapons.reset();
    rebuildWorld(0);
    prepareLevel();
    audio.startMusic();
    input.clearTransient();
    requestLock();
  }

  function nextLevel(): void {
    if (!state.is("levelcomplete") || level >= LEVELS.length) return;
    level++;
    state.transition("playing");
    health = Math.min(100, health + 25);
    weapons.addReserve("pistol", 24);
    weapons.addReserve("shotgun", 12);
    weapons.addReserve("rifle", 60);
    rebuildWorld(level - 1);
    prepareLevel();
    input.clearTransient();
    requestLock();
  }

  function saveBest(): void {
    if (score > best) { best = score; highScore.set(best); }
  }

  function finishLevel(): void {
    saveBest();
    input.clearTransient();
    if (level === LEVELS.length) {
      state.transition("victory");
      audio.sfx("win");
      setMessage("ВСЕ СЕКТОРЫ ЗАЧИЩЕНЫ", 4);
    } else {
      state.transition("levelcomplete");
      audio.sfx("win");
    }
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  function pause(): void {
    if (!state.is("playing")) return;
    state.transition("paused");
    input.clearTransient();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  function resume(): void {
    if (!state.is("paused")) return;
    state.transition("playing");
    input.clearTransient();
    requestLock();
  }

  function applyDamage(amount: number): void {
    if (!state.is("playing") || health <= 0) return;
    health = Math.max(0, health - amount);
    hurtCooldown = 0.32;
    cameraShake = Math.min(0.16, cameraShake + 0.09);
    ui.damage();
    audio.sfx("hurt");
    if (health <= 0) {
      saveBest();
      state.transition("gameover");
      audio.sfx("lose");
      input.clearTransient();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    }
  }

  function collect(kind: PickupKind): void {
    if (kind === "health") {
      if (health >= 100) { weapons.addReserve("rifle", 15); setMessage("АПТЕЧКА → ПАТРОНЫ"); }
      else { health = Math.min(100, health + 30); setMessage("ЗДОРОВЬЕ +30"); }
    } else {
      weapons.addReserve("pistol", 18);
      weapons.addReserve("shotgun", 6);
      weapons.addReserve("rifle", 45);
      setMessage("БОЕЗАПАС ПОПОЛНЕН");
    }
    audio.sfx("pickup");
  }

  function fireWeapon(spec: WeaponSpec, muzzle: THREE.Object3D): void {
    audio.sfx(spec.id);
    camera.getWorldPosition(cameraWorld);
    camera.getWorldDirection(baseDirection);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    muzzle.getWorldPosition(muzzleWorld);
    rayTargets.length = 0;
    rayTargets.push(...world.colliders);
    for (const zombie of zombies) if (zombie.alive) rayTargets.push(...zombie.hitMeshes);
    let hitRegistered = false;
    let headRegistered = false;
    for (let pellet = 0; pellet < spec.pellets; pellet++) {
      shotDirection.copy(baseDirection)
        .addScaledVector(right, (random() - 0.5) * spec.spread)
        .addScaledVector(up, (random() - 0.5) * spec.spread)
        .normalize();
      raycaster.set(cameraWorld, shotDirection);
      raycaster.far = spec.range;
      const hit = raycaster.intersectObjects(rayTargets, false)[0];
      if (hit) endpoint.copy(hit.point);
      else endpoint.copy(cameraWorld).addScaledVector(shotDirection, spec.range);
      effects.tracer(muzzleWorld, endpoint);
      if (!hit) continue;
      const zombie = hit.object.userData.zombie as Zombie | undefined;
      if (hit.face) impactNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      else impactNormal.copy(shotDirection).negate();
      if (zombie && zombie.alive) {
        const zone = hit.object.userData.zone as HitZone;
        const amount = spec.damage * (zone === "head" ? spec.headMultiplier : zone === "limb" ? 0.72 : 1);
        const killed = zombie.damage(amount, zone, shotDirection);
        effects.impact(hit.point, impactNormal, true, zone === "head" ? 13 : 8);
        hitRegistered = true;
        if (zone === "head") headRegistered = true;
        if (killed) {
          kills++;
          if (zone === "head") headshots++;
          score += (zombie.kind === "brute" ? 240 : zombie.kind === "runner" ? 140 : 100) + (zone === "head" ? 75 : 0);
          pickups.drop(zombie.group.position, spawnSerial + kills * 13, health < 55);
          if (zombie.kind === "brute") setMessage("ТЯЖЁЛАЯ ФОРМА УНИЧТОЖЕНА");
        }
      } else {
        effects.impact(hit.point, impactNormal, false, 6);
      }
    }
    if (hitRegistered) {
      ui.hit(headRegistered);
      audio.sfx(headRegistered ? "headshot" : "hit");
    }
    cameraShake = Math.min(0.12, cameraShake + spec.recoil * 0.32);
  }

  function processActions(): void {
    if (input.consumeAction("Escape")) {
      if (state.is("playing")) pause();
      else if (state.is("paused")) resume();
    }
    if (input.consumeAction("Space")) {
      if (state.is("title", "gameover", "victory")) startRun();
      else if (state.is("levelcomplete")) nextLevel();
    }
    if (input.consumeAction("KeyM")) { audio.toggleMute(); audio.sfx("ui"); }
    if (!state.is("playing")) return;
    if (input.consumeAction("Digit1")) weapons.select("pistol");
    if (input.consumeAction("Digit2")) weapons.select("shotgun");
    if (input.consumeAction("Digit3")) weapons.select("rifle");
    if (input.consumeAction("KeyQ")) weapons.cycle();
    const wheel = input.consumeWheel();
    if (wheel) weapons.cycle(wheel > 0 ? 1 : -1);
  }

  function updatePlaying(dt: number): void {
    const look = input.consumeLook();
    yaw += look.yaw;
    pitch = THREE.MathUtils.clamp(pitch + look.pitch, -1.42, 1.42);
    const moving = Math.hypot(input.moveX, input.moveZ);
    const sprinting = input.sprintHeld && moving > 0 && !input.aimHeld;
    const speed = sprinting ? GAME_CONFIG.sprintSpeed : GAME_CONFIG.walkSpeed;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    player.x += (input.moveX * cos - input.moveZ * sin) * speed * dt;
    player.z += (-input.moveX * sin - input.moveZ * cos) * speed * dt;
    world.resolveMovement(player, 0.34);
    walkCycle += dt * moving * (sprinting ? 12 : 8);
    hurtCooldown = Math.max(0, hurtCooldown - dt);
    groanCooldown = Math.max(0, groanCooldown - dt);
    messageTimer = Math.max(0, messageTimer - dt);
    if (messageTimer <= 0) message = "";
    cameraShake = Math.max(0, cameraShake - dt * 0.55);
    const bob = moving * Math.sin(walkCycle) * (sprinting ? 0.045 : 0.025);
    camera.position.set(player.x, GAME_CONFIG.playerHeight + Math.abs(bob), player.z);
    camera.rotation.set(pitch + (random() - 0.5) * cameraShake, yaw + (random() - 0.5) * cameraShake, bob * 0.3);
    const targetFov = weapons.aiming ? 55 : sprinting ? 76 : 72;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 10));
    camera.updateProjectionMatrix();
    weapons.update(dt, input, true, moving);

    const spec = LEVELS[level - 1];
    spawnTimer -= dt;
    const aliveCount = zombies.reduce((n, zombie) => n + (zombie.alive ? 1 : 0), 0);
    if (queue.length && aliveCount < spec.maxActive && spawnTimer <= 0) {
      spawnNext();
      spawnTimer = spec.spawnDelay;
    }
    for (const zombie of zombies) {
      const damage = zombie.update(dt, player, world, zombies);
      if (damage > 0 && hurtCooldown <= 0) applyDamage(damage);
      if (zombie.shouldGroan() && groanCooldown <= 0) { audio.sfx("zombie"); groanCooldown = 2.2; }
      if (!state.is("playing")) break;
    }
    for (let i = zombies.length - 1; i >= 0; i--) if (zombies[i].removed) zombies.splice(i, 1);
    if (!state.is("playing")) return;
    pickups.update(dt, player, collect);
    if (!queue.length && !zombies.some(zombie => zombie.alive)) finishLevel();
  }

  function snapshot(): DebugState {
    const spec = LEVELS[level - 1];
    const weapon = weapons.spec;
    const base: HudSnapshot = {
      state: state.state, health, level, totalLevels: LEVELS.length, levelName: spec.name, levelSubtitle: spec.subtitle,
      nextLevelName: level < LEVELS.length ? LEVELS[level].name : "", remaining: queue.length + zombies.filter(zombie => zombie.alive).length,
      score, best, kills, headshots, weapon: weapons.active, weaponName: weapon.name, ammo: weapons.currentAmmo, reserve: weapons.currentReserve,
      magazine: weapon.magazine, reloading: weapons.reloading, reloadProgress: weapons.reloadProgress, message, muted: audio.muted, aiming: weapons.aiming,
    };
    return {
      ...base, player: { x: player.x, y: camera.position.y, z: player.z },
      activeZombies: zombies.filter(zombie => zombie.alive).map(zombie => ({ kind: zombie.kind, health: zombie.health, x: zombie.group.position.x, z: zombie.group.position.z })),
      queued: queue.length, fps, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    };
  }

  ui.bind((action: UiAction) => {
    audio.sfx("ui");
    if (action === "start" || action === "restart") startRun();
    else if (action === "resume") resume();
    else if (action === "next") nextLevel();
    else if (action === "mute") audio.toggleMute();
  });
  const onCanvasClick = (): void => { if (state.is("playing")) requestLock(); };
  const onPointerLock = (): void => { if (!document.pointerLockElement && state.is("playing")) pause(); };
  const onResize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  canvas.addEventListener("click", onCanvasClick);
  document.addEventListener("pointerlockchange", onPointerLock);
  window.addEventListener("resize", onResize);

  titleTableau();
  scene.background = new THREE.Color(LEVELS[0].skyColor);
  scene.fog = new THREE.FogExp2(LEVELS[0].fogColor, LEVELS[0].fogDensity);
  const loop = new GameLoop({
    update: dt => {
      processActions();
      if (state.is("playing")) updatePlaying(dt);
      else {
        input.consumeLook();
        if (state.is("title")) {
          for (const zombie of zombies) zombie.idle(dt);
          camera.position.set(Math.sin(performance.now() * 0.00012) * 0.18, 1.72, 7);
          camera.rotation.set(-0.015, -0.07 + Math.sin(performance.now() * 0.0001) * 0.018, 0);
        }
        input.clearTransient();
      }
      effects.update(dt);
    },
    render: () => {
      renderer.render(scene, camera);
      ui.update(snapshot(), 1 / 60);
      fpsFrames++;
      const now = performance.now();
      if (now - fpsStart >= 750) {
        fps = Math.round(fpsFrames * 1000 / (now - fpsStart));
        fpsFrames = 0;
        fpsStart = now;
      }
      window.__GAME_READY__ = true;
    },
  });
  loop.start();

  window.__gameProbe = () => ({ x: player.x, y: player.y, z: player.z });
  window.__gameDebug = {
    getState: snapshot,
    start: startRun,
    selectWeapon: id => weapons.select(id),
    clearLevel: () => { queue.length = 0; for (const zombie of zombies) if (zombie.alive) zombie.damage(10000, "head", pushDirection); },
    spawnTarget: (kind = "walker", distance = 5) => {
      if (!state.is("playing")) return;
      spawnPoint.set(player.x - Math.sin(yaw) * distance, 0, player.z - Math.cos(yaw) * distance);
      makeZombie(kind, spawnPoint);
    },
    showcase: () => {
      if (!state.is("playing")) return;
      clearZombies();
      queue.length = 0;
      const kinds: ZombieKind[] = ["walker", "runner", "crawler", "brute"];
      kinds.forEach((kind, i) => makeZombie(kind, new THREE.Vector3(-3.6 + i * 2.35, 0, player.z - 5.5 - Math.abs(i - 1.5))));
      queue.push("walker");
    },
    setHealth: value => { health = THREE.MathUtils.clamp(value, 0, 100); },
    forceGameOver: () => applyDamage(1000),
    pause, resume,
  };

  session = {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      loop.stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointerlockchange", onPointerLock);
      canvas.removeEventListener("click", onCanvasClick);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      input.dispose();
      ui.dispose();
      clearZombies();
      pickups.dispose();
      effects.dispose(scene);
      scene.remove(world.group);
      world.dispose();
      camera.remove(weapons.root);
      audio.dispose();
      renderer.dispose();
      delete window.__gameProbe;
      delete window.__gameDebug;
      window.__GAME_READY__ = false;
    },
  };
}

export function stopGame(): void {
  session?.dispose();
  session = null;
}
