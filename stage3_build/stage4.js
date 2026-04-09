const canvas = document.getElementById("stage4-canvas");
const ctx = canvas.getContext("2d");

ctx.imageSmoothingEnabled = false;

const TILE = 32;
const VIEW = {
  width: window.innerWidth,
  height: window.innerHeight,
  dpr: Math.max(1, Math.min(window.devicePixelRatio || 1, 2))
};

const WORLD = {
  width: TILE * 448,
  height: 832,
  seaY: 640,
  deckY: 604,
  gravity: 2050,
  sectionWidth: TILE * 56,
  dockDepth: 168
};

const HALL0KIN_BASE_PATH = "protagonist/Hallokin (protagonist)/png (free)";
const HALL0KIN_ANCHOR = { x: 57, y: 80 };
const HALL0KIN_SCALE = 3.15;
const HALL0KIN_MOVE_SPEED = 275;
const HALL0KIN_JUMP_STRENGTH = 760;
const HALL0KIN_COMBO = ["attack", "special", "dash"];

const HALL0KIN_ANIMATIONS = {
  idle: {
    src: `${HALL0KIN_BASE_PATH}/idle.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 10,
    loop: true,
    frameOrder: [0, 2, 4, 6, 8, 10],
    trim: { x: 36, y: 48, width: 40, height: 36 }
  },
  run: {
    src: `${HALL0KIN_BASE_PATH}/run.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 12,
    loop: true,
    frameOrder: [0, 2, 4, 6],
    trim: { x: 34, y: 48, width: 42, height: 36 }
  },
  jump: {
    src: `${HALL0KIN_BASE_PATH}/jump.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 12,
    loop: false,
    frameOrder: [0, 2, 4],
    trim: { x: 32, y: 44, width: 44, height: 40 }
  },
  fall: {
    src: `${HALL0KIN_BASE_PATH}/fall.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 12,
    loop: true,
    frameOrder: [0, 2, 4],
    trim: { x: 32, y: 44, width: 44, height: 40 }
  },
  attack: {
    src: `${HALL0KIN_BASE_PATH}/attack-2.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 18,
    loop: false,
    frameOrder: [0, 0, 2, 4, 6],
    trim: { x: 22, y: 44, width: 70, height: 40 },
    effect: "arc"
  },
  special: {
    src: `${HALL0KIN_BASE_PATH}/attack up.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 14,
    loop: false,
    frameOrder: [0, 0, 2, 4, 6, 8, 10],
    trim: { x: 18, y: 14, width: 62, height: 66 },
    effect: "spire"
  },
  dash: {
    src: `${HALL0KIN_BASE_PATH}/jump - attack forwared.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 21,
    loop: false,
    frameOrder: [0, 0, 2, 4, 6, 8],
    trim: { x: 14, y: 30, width: 80, height: 46 },
    effect: "rush"
  },
  hit: {
    src: `${HALL0KIN_BASE_PATH}/hit.png`,
    frameWidth: 96,
    frameHeight: 128,
    fps: 8,
    loop: false,
    frameOrder: [0],
    trim: { x: 36, y: 48, width: 40, height: 36 },
    effect: "burst"
  }
};

const ACTION_BEHAVIOR = {
  attack: { shake: 4, flash: "#a684ff", flashAlpha: 0.08, push: 0, particles: 24, hue: "#c8a2ff" },
  special: { shake: 5.5, flash: "#7ae6ff", flashAlpha: 0.12, push: 0, particles: 34, hue: "#78f6ff" },
  dash: { shake: 6.5, flash: "#f8b4ff", flashAlpha: 0.12, push: 420, particles: 38, hue: "#ff8bf1" },
  hit: { shake: 3, flash: "#ffffff", flashAlpha: 0.08, push: 0, particles: 18, hue: "#f8f8ff" }
};

const SECTION_THEMES = [
  "arrival",
  "containers",
  "crane",
  "warehouse",
  "breakwater",
  "cargo",
  "openberth",
  "boss"
];

function numberedPaths(basePath, count) {
  return Array.from({ length: count }, (_, index) => `${basePath}/${index + 1}.png`);
}

function paddedTilePaths(basePath, prefix, count) {
  return Array.from({ length: count }, (_, index) => {
    return `${basePath}/${prefix}${String(index + 1).padStart(2, "0")}.png`;
  });
}

const FACTORY_ROOT = "maps/stage 4 map - factory";
const FACTORY_ASSETS = {
  backgrounds: [
    `${FACTORY_ROOT}/3 Background/Day/Background.png`,
    ...numberedPaths(`${FACTORY_ROOT}/3 Background/Day`, 5)
  ],
  overlay: `${FACTORY_ROOT}/3 Background/Overlay_illumination.png`,
  tiles: paddedTilePaths(`${FACTORY_ROOT}/1 Tiles`, "Tile_", 20),
  water: paddedTilePaths(`${FACTORY_ROOT}/1 Tiles`, "WaterTile_", 40),
  cargos: numberedPaths(`${FACTORY_ROOT}/3 Objects/1 Cargos`, 30),
  fences: numberedPaths(`${FACTORY_ROOT}/3 Objects/2 Fencing`, 8),
  boxes: numberedPaths(`${FACTORY_ROOT}/3 Objects/3 Box`, 6),
  crane: {
    body: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/Overhead-crane.png`,
    cart: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/Cart.png`,
    cartMove: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/2 Cart/Move.png`,
    baseMove: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/1 Base/Move.png`,
    grabMove: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/3 Grab/1Grab.png`,
    rope: `${FACTORY_ROOT}/3 Objects/4 Overhead crane/3 Grab/Rope1.png`
  }
};

const imageCache = new Map();
const keys = new Set();

const state = {
  ready: false,
  lastTimestamp: 0,
  cameraX: 0,
  cameraY: 0,
  screenShake: 0,
  screenShakeX: 0,
  screenShakeY: 0,
  stageFlash: 0,
  stageFlashColor: "#ffffff",
  titleTimer: 0,
  player: {
    x: TILE * 8,
    y: WORLD.deckY,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    currentAnimation: "idle",
    currentFrame: 0,
    frameTimer: 0,
    activeAction: null,
    comboIndex: 0,
    transition: null,
    moveIntent: 0
  },
  particles: [],
  slashes: [],
  props: {
    platforms: [],
    containers: [],
    cranes: [],
    warehouses: [],
    bollards: [],
    lamps: [],
    posts: [],
    railings: [],
    backgroundShips: [],
    cloudBands: [],
    decks: [],
    waterBands: [],
    decorBack: [],
    decorFront: [],
    cranesActual: []
  }
};

function wrapValue(value, limit) {
  const wrapped = value % limit;
  return wrapped < 0 ? wrapped + limit : wrapped;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function randomBetween(min, max) {
  return min + (Math.random() * (max - min));
}

function resize() {
  VIEW.width = window.innerWidth;
  VIEW.height = window.innerHeight;
  VIEW.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  canvas.width = Math.round(VIEW.width * VIEW.dpr);
  canvas.height = Math.round(VIEW.height * VIEW.dpr);
  canvas.style.width = `${VIEW.width}px`;
  canvas.style.height = `${VIEW.height}px`;
  ctx.setTransform(VIEW.dpr, 0, 0, VIEW.dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
}

function addPlatform(x, y, width, kind = "dock") {
  state.props.platforms.push({ x, y, width, kind });
}

function addDeck(x, y, width, rows = 5, kind = "dock") {
  state.props.decks.push({ x, y, width, rows, kind });
  addPlatform(x, y, width, kind);
}

function addWaterBand(x, y, width, rows = 2) {
  state.props.waterBands.push({ x, y, width, rows });
}

function addDecor(layer, src, x, y, options = {}) {
  const target = layer === "back" ? state.props.decorBack : state.props.decorFront;
  target.push({
    src,
    x,
    y,
    scale: options.scale ?? 1,
    alpha: options.alpha ?? 1,
    flip: options.flip ?? false,
    anchor: options.anchor ?? "bottom"
  });
}

function addCraneActual(x, y, span, hookDrop = 72, speed = 1, carrySeed = 0) {
  state.props.cranesActual.push({ x, y, span, hookDrop, speed, carrySeed });
}

function addCargoStack(x, y, levels, seed = 0, scale = 1.48) {
  levels.forEach((count, levelIndex) => {
    const levelY = y - (levelIndex * 72);
    const horizontalOffset = (levelIndex % 2) * 18;
    for (let itemIndex = 0; itemIndex < count; itemIndex += 1) {
      const src = FACTORY_ASSETS.cargos[(seed + levelIndex + itemIndex) % FACTORY_ASSETS.cargos.length];
      addDecor("front", src, x + horizontalOffset + (itemIndex * 76), levelY, { scale });
    }
  });
}

function addFactorySection(theme, startX, sectionIndex) {
  const deckY = WORLD.deckY;
  addDeck(startX, deckY, WORLD.sectionWidth, 5, "dock");
  addWaterBand(startX, deckY + (TILE * 2), WORLD.sectionWidth, 4);

  for (let fenceIndex = 0; fenceIndex < 12; fenceIndex += 1) {
    const fenceSrc = FACTORY_ASSETS.fences[(sectionIndex + fenceIndex) % FACTORY_ASSETS.fences.length];
    addDecor("back", fenceSrc, startX + 28 + (fenceIndex * 120), deckY - 18, { scale: 1.1, alpha: 0.95 });
  }

  for (let boxIndex = 0; boxIndex < 4; boxIndex += 1) {
    const boxSrc = FACTORY_ASSETS.boxes[(sectionIndex + boxIndex) % FACTORY_ASSETS.boxes.length];
    addDecor("front", boxSrc, startX + 120 + (boxIndex * 308), deckY, { scale: 1.4 });
  }

  if (theme === "arrival" || theme === "containers" || theme === "cargo") {
    addCargoStack(startX + 164, deckY, [2, 1], sectionIndex * 5, 1.54);
    addCargoStack(startX + 492, deckY, [1, 2], sectionIndex * 5 + 3, 1.54);
    addCargoStack(startX + 898, deckY, [2], sectionIndex * 5 + 7, 1.58);
    addCargoStack(startX + 1216, deckY, [1, 1], sectionIndex * 5 + 9, 1.5);
  }

  if (theme === "crane" || theme === "boss") {
    addCraneActual(startX + 520, deckY - 6, 290, 92, 1 + (sectionIndex * 0.07), sectionIndex * 6);
    addCargoStack(startX + 744, deckY, [2, 1], sectionIndex * 6, 1.58);
    addCargoStack(startX + 1088, deckY, [1, 1], sectionIndex * 6 + 3, 1.52);
    addDeck(startX + 740, deckY - 112, 196, 3, "catwalk");
  }

  if (theme === "warehouse") {
    addDeck(startX + 264, deckY - 104, 228, 3, "roof");
    addDeck(startX + 664, deckY - 104, 228, 3, "roof");
    addCargoStack(startX + 286, deckY - 104, [1, 1], sectionIndex * 4 + 2, 1.36);
    addCargoStack(startX + 686, deckY - 104, [1, 1], sectionIndex * 4 + 4, 1.36);
  }

  if (theme === "breakwater" || theme === "openberth") {
    addDeck(startX + 612, deckY - 72, 164, 2, "pier");
    addCargoStack(startX + 1008, deckY, [1], sectionIndex * 3 + 7, 1.42);
  }

  if (theme === "boss") {
    addDeck(startX + 188, deckY - 144, 260, 3, "arena");
    addDeck(startX + 1198, deckY - 144, 260, 3, "arena");
    addCargoStack(startX + 536, deckY, [1, 1], sectionIndex * 6 + 4, 1.68);
    addCargoStack(startX + 1038, deckY, [1, 1], sectionIndex * 6 + 6, 1.68);
  }
}

function buildWorld() {
  state.props.platforms.length = 0;
  state.props.containers.length = 0;
  state.props.cranes.length = 0;
  state.props.warehouses.length = 0;
  state.props.bollards.length = 0;
  state.props.lamps.length = 0;
  state.props.posts.length = 0;
  state.props.railings.length = 0;
  state.props.backgroundShips.length = 0;
  state.props.cloudBands.length = 0;
  state.props.decks.length = 0;
  state.props.waterBands.length = 0;
  state.props.decorBack.length = 0;
  state.props.decorFront.length = 0;
  state.props.cranesActual.length = 0;

  for (let index = 0; index < SECTION_THEMES.length; index += 1) {
    addFactorySection(SECTION_THEMES[index], index * WORLD.sectionWidth, index);
  }
}

function loadImage(src) {
  if (!imageCache.has(src)) {
    imageCache.set(src, new Promise((resolve, reject) => {
      const image = new Image();
      image.src = src;
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Could not load asset: ${src}`));
    }));
  }

  return imageCache.get(src);
}

function getAnimationFrameCount(animation) {
  return animation.frameOrder?.length || 1;
}

async function preloadAssets() {
  const sources = [
    ...Object.values(HALL0KIN_ANIMATIONS).map((animation) => animation.src),
    ...FACTORY_ASSETS.backgrounds,
    FACTORY_ASSETS.overlay,
    ...FACTORY_ASSETS.tiles,
    ...FACTORY_ASSETS.water,
    ...FACTORY_ASSETS.cargos,
    ...FACTORY_ASSETS.fences,
    ...FACTORY_ASSETS.boxes,
    FACTORY_ASSETS.crane.body,
    FACTORY_ASSETS.crane.cart,
    FACTORY_ASSETS.crane.cartMove,
    FACTORY_ASSETS.crane.baseMove,
    FACTORY_ASSETS.crane.grabMove,
    FACTORY_ASSETS.crane.rope
  ];
  await Promise.all(sources.map((src) => loadImage(src)));

  for (const [src, imagePromise] of imageCache.entries()) {
    imageCache.set(src, await imagePromise);
  }
}

function getAnimation(name) {
  return HALL0KIN_ANIMATIONS[name];
}

function resetPlayer() {
  Object.assign(state.player, {
    x: TILE * 8,
    y: WORLD.deckY,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    currentAnimation: "idle",
    currentFrame: 0,
    frameTimer: 0,
    activeAction: null,
    comboIndex: 0,
    transition: null,
    moveIntent: 0
  });
  state.particles.length = 0;
  state.slashes.length = 0;
  state.screenShake = 0;
  state.stageFlash = 0;
  state.titleTimer = 0;
}

function createTransition(fromName, fromFrame) {
  return {
    name: fromName,
    frame: fromFrame,
    elapsed: 0,
    duration: 0.14
  };
}

function setAnimation(name, restart = false) {
  if (state.player.currentAnimation === name && !restart) {
    return;
  }

  if (state.player.currentAnimation !== name) {
    state.player.transition = createTransition(state.player.currentAnimation, state.player.currentFrame);
  }

  state.player.currentAnimation = name;
  if (restart) {
    state.player.currentFrame = 0;
    state.player.frameTimer = 0;
  }
}

function chooseMovementAnimation() {
  if (!state.player.onGround) {
    return state.player.vy < 0 ? "jump" : "fall";
  }

  if (Math.abs(state.player.vx) > 30) {
    return "run";
  }

  return "idle";
}

function queueJump() {
  if (!state.player.onGround || state.player.activeAction === "dash") {
    return;
  }

  state.player.onGround = false;
  state.player.vy = -HALL0KIN_JUMP_STRENGTH;
  setAnimation("jump", true);
}

function spawnParticles(amount, color, lifeMin, lifeMax, vxMin, vxMax, vyMin, vyMax) {
  for (let index = 0; index < amount; index += 1) {
    state.particles.push({
      x: state.player.x + (state.player.facing * randomBetween(22, 96)),
      y: state.player.y - randomBetween(24, 96),
      vx: randomBetween(vxMin, vxMax) * state.player.facing,
      vy: randomBetween(vyMin, vyMax),
      size: randomBetween(4, 10),
      age: 0,
      life: randomBetween(lifeMin, lifeMax),
      color,
      glow: color
    });
  }
}

function spawnSlash(kind) {
  const forward = kind === "dash" ? 120 : 82;
  state.slashes.push({
    kind,
    x: wrapValue(state.player.x + (state.player.facing * forward), WORLD.width),
    y: state.player.y - (kind === "special" ? 132 : 88),
    facing: state.player.facing,
    age: 0,
    life: kind === "dash" ? 0.28 : 0.22
  });
}

function triggerStageFlash(behavior) {
  state.screenShake = Math.max(state.screenShake, behavior.shake);
  state.stageFlashColor = behavior.flash;
  state.stageFlash = Math.max(state.stageFlash, behavior.flashAlpha);
}

function triggerAction(name) {
  const animation = getAnimation(name);
  if (!animation || state.player.activeAction) {
    return;
  }

  const behavior = ACTION_BEHAVIOR[name];
  state.player.activeAction = name;
  state.player.vx = 0;
  setAnimation(name, true);
  spawnSlash(name);
  spawnParticles(
    behavior.particles,
    behavior.hue,
    0.18,
    0.48,
    -220,
    260,
    -280,
    80
  );
  triggerStageFlash(behavior);
}

function triggerPrimaryAction() {
  if (state.player.activeAction) {
    return;
  }

  const action = HALL0KIN_COMBO[state.player.comboIndex % HALL0KIN_COMBO.length];
  state.player.comboIndex = (state.player.comboIndex + 1) % HALL0KIN_COMBO.length;
  triggerAction(action);
}

function triggerSecondaryAction() {
  if (state.player.activeAction) {
    return;
  }

  triggerAction("dash");
}

function normalizeKey(key) {
  return key.length === 1 ? key.toLowerCase() : key;
}

function getVisibleX(worldX) {
  let delta = worldX - state.cameraX;
  if (delta > WORLD.width * 0.5) {
    delta -= WORLD.width;
  } else if (delta < -(WORLD.width * 0.5)) {
    delta += WORLD.width;
  }
  return delta;
}

function forEachWrappedRect(x, width, callback) {
  const baseX = getVisibleX(x);
  for (const offset of [-WORLD.width, 0, WORLD.width]) {
    const screenX = Math.round(baseX + offset);
    if ((screenX + width) < -160 || screenX > (VIEW.width + 160)) {
      continue;
    }
    callback(screenX);
  }
}

function applyInput() {
  const moveLeft = keys.has("ArrowLeft") || keys.has("a");
  const moveRight = keys.has("ArrowRight") || keys.has("d");
  state.player.moveIntent = Number(moveRight) - Number(moveLeft);

  if (!state.player.activeAction) {
    state.player.vx = state.player.moveIntent * HALL0KIN_MOVE_SPEED;
  }

  if (state.player.moveIntent !== 0) {
    state.player.facing = state.player.moveIntent > 0 ? 1 : -1;
  }
}

function findLandingPlatform(previousY, nextY) {
  const halfWidth = 20;
  let landingY = null;

  state.props.platforms.forEach((platform) => {
    for (const offset of [-WORLD.width, 0, WORLD.width]) {
      const playerX = state.player.x + offset;
      if ((playerX + halfWidth) <= (platform.x + 6) || (playerX - halfWidth) >= (platform.x + platform.width - 6)) {
        continue;
      }

      if (previousY <= platform.y && nextY >= platform.y) {
        if (landingY === null || platform.y < landingY) {
          landingY = platform.y;
        }
      }
    }
  });

  return landingY;
}

function updatePhysics(dt) {
  const behavior = state.player.activeAction ? ACTION_BEHAVIOR[state.player.activeAction] : null;
  if (state.player.activeAction === "dash" && behavior) {
    state.player.vx = behavior.push * state.player.facing;
  }

  state.player.vy += WORLD.gravity * dt;
  const previousY = state.player.y;
  state.player.x = wrapValue(state.player.x + (state.player.vx * dt), WORLD.width);
  const nextY = state.player.y + (state.player.vy * dt);
  const landingY = findLandingPlatform(previousY, nextY);

  if (landingY !== null && state.player.vy >= 0) {
    state.player.y = landingY;
    state.player.vy = 0;
    state.player.onGround = true;
  } else {
    state.player.y = nextY;
    state.player.onGround = false;
  }

  if (state.player.y > (WORLD.height + 240)) {
    resetPlayer();
  }
}

function finishAction() {
  const fallback = chooseMovementAnimation();
  state.player.activeAction = null;
  setAnimation(fallback, true);
}

function updateAnimation(dt) {
  const current = getAnimation(state.player.currentAnimation);
  const frameCount = getAnimationFrameCount(current);
  const frameDuration = 1 / current.fps;

  if (!state.player.activeAction) {
    const targetAnimation = chooseMovementAnimation();
    if (targetAnimation !== state.player.currentAnimation) {
      setAnimation(targetAnimation, true);
    }
  }

  state.player.frameTimer += dt;
  while (state.player.frameTimer >= frameDuration) {
    state.player.frameTimer -= frameDuration;
    state.player.currentFrame += 1;

    if (state.player.currentFrame >= frameCount) {
      if (current.loop) {
        state.player.currentFrame %= frameCount;
      } else {
        state.player.currentFrame = frameCount - 1;
        finishAction();
        break;
      }
    }
  }

  if (state.player.transition) {
    state.player.transition.elapsed += dt;
    if (state.player.transition.elapsed >= state.player.transition.duration) {
      state.player.transition = null;
    }
  }
}

function updateParticles(dt) {
  for (let index = state.particles.length - 1; index >= 0; index -= 1) {
    const particle = state.particles[index];
    particle.age += dt;
    particle.x = wrapValue(particle.x + (particle.vx * dt), WORLD.width);
    particle.y += particle.vy * dt;
    particle.vy += 440 * dt;
    particle.size = Math.max(1.5, particle.size - (dt * 5));
    if (particle.age >= particle.life) {
      state.particles.splice(index, 1);
    }
  }
}

function updateSlashes(dt) {
  for (let index = state.slashes.length - 1; index >= 0; index -= 1) {
    const slash = state.slashes[index];
    slash.age += dt;
    if (slash.kind === "dash") {
      slash.x = wrapValue(slash.x + (420 * slash.facing * dt), WORLD.width);
    }
    if (slash.age >= slash.life) {
      state.slashes.splice(index, 1);
    }
  }
}

function updateFx(dt) {
  if (state.screenShake > 0.08) {
    state.screenShakeX = randomBetween(-state.screenShake, state.screenShake);
    state.screenShakeY = randomBetween(-(state.screenShake * 0.35), state.screenShake * 0.35);
    state.screenShake = Math.max(0, state.screenShake - (dt * 20));
  } else {
    state.screenShake = 0;
    state.screenShakeX = 0;
    state.screenShakeY = 0;
  }

  if (state.stageFlash > 0) {
    state.stageFlash = Math.max(0, state.stageFlash - (dt * 1.4));
  }

  state.titleTimer += dt;
}

function updateCamera() {
  state.cameraX = wrapValue(state.player.x - (VIEW.width * 0.46) + (state.player.facing * 84), WORLD.width);
  const targetY = state.player.y - (VIEW.height * 0.74);
  const maxCameraY = Math.max(0, WORLD.height - VIEW.height);
  state.cameraY = clamp(targetY, 0, maxCameraY);
}

function getFrameSource(animationName, frameNumber) {
  const animation = getAnimation(animationName);
  const image = imageCache.get(animation.src);
  const trim = animation.trim;
  const frameIndex = animation.frameOrder[Math.min(frameNumber, animation.frameOrder.length - 1)];
  return {
    image,
    sx: frameIndex * animation.frameWidth + trim.x,
    sy: trim.y,
    sw: trim.width,
    sh: trim.height,
    anchorX: HALL0KIN_ANCHOR.x - trim.x,
    anchorY: HALL0KIN_ANCHOR.y - trim.y
  };
}

function drawSprite(animationName, frameNumber, alpha = 1) {
  const frame = getFrameSource(animationName, frameNumber);
  const screenX = Math.round(getVisibleX(state.player.x));
  const screenY = Math.round(state.player.y - state.cameraY);

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(state.player.facing, 1);
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    frame.image,
    frame.sx,
    frame.sy,
    frame.sw,
    frame.sh,
    -frame.anchorX * HALL0KIN_SCALE,
    -frame.anchorY * HALL0KIN_SCALE,
    frame.sw * HALL0KIN_SCALE,
    frame.sh * HALL0KIN_SCALE
  );
  ctx.restore();
}

function drawShadow() {
  const screenX = Math.round(getVisibleX(state.player.x));
  const screenY = Math.round(state.player.y - state.cameraY);
  const airborneOffset = clamp(Math.abs(state.player.vy) * 0.035, 0, 18);
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#08111c";
  ctx.beginPath();
  ctx.ellipse(
    screenX,
    screenY + 10,
    38 - airborneOffset,
    12 - (airborneOffset * 0.28),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

function drawPixelTrail(points, originX, originY, facing, size, fill, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  points.forEach((point) => {
    const drawX = originX + (point.x * facing);
    const drawY = originY + point.y;
    ctx.fillRect(Math.round(drawX), Math.round(drawY), size, size);
  });
  ctx.restore();
}

function drawSlashes() {
  const arcPattern = [
    { x: 0, y: 24 }, { x: 12, y: 12 }, { x: 24, y: 4 }, { x: 36, y: 0 }, { x: 48, y: -2 }, { x: 58, y: 6 },
    { x: 14, y: 28 }, { x: 26, y: 20 }, { x: 38, y: 14 }, { x: 52, y: 12 }, { x: 66, y: 18 },
    { x: 30, y: 30 }, { x: 42, y: 26 }, { x: 56, y: 24 }
  ];
  const spirePattern = [
    { x: 2, y: 42 }, { x: 6, y: 28 }, { x: 10, y: 14 }, { x: 14, y: 0 }, { x: 18, y: -16 }, { x: 24, y: -34 },
    { x: 12, y: 40 }, { x: 18, y: 24 }, { x: 24, y: 8 }, { x: 30, y: -8 }, { x: 36, y: -26 },
    { x: 22, y: 38 }, { x: 30, y: 18 }, { x: 40, y: -2 }, { x: 50, y: -24 }
  ];
  const rushPattern = [
    { x: 0, y: 18 }, { x: 16, y: 12 }, { x: 32, y: 8 }, { x: 48, y: 4 }, { x: 66, y: 2 }, { x: 84, y: 0 }, { x: 104, y: -2 },
    { x: 18, y: 24 }, { x: 38, y: 20 }, { x: 58, y: 16 }, { x: 80, y: 14 }, { x: 102, y: 12 },
    { x: 40, y: 30 }, { x: 64, y: 28 }, { x: 88, y: 26 }
  ];
  const burstPattern = [
    { x: -18, y: 0 }, { x: -10, y: -10 }, { x: 0, y: -18 }, { x: 10, y: -10 }, { x: 18, y: 0 },
    { x: -10, y: 10 }, { x: 0, y: 18 }, { x: 10, y: 10 }
  ];

  state.slashes.forEach((slash) => {
    const progress = slash.age / slash.life;
    const alpha = 1 - progress;
    const baseX = Math.round(getVisibleX(slash.x));
    const baseY = Math.round(slash.y - state.cameraY);
    if (slash.kind === "attack") {
      drawPixelTrail(arcPattern, baseX, baseY, slash.facing, 8, "#140c29", alpha * 0.82);
      drawPixelTrail(arcPattern, baseX + (slash.facing * 6), baseY - 4, slash.facing, 5, "#d5a0ff", alpha);
    } else if (slash.kind === "special") {
      drawPixelTrail(spirePattern, baseX, baseY, slash.facing, 8, "#0f1730", alpha * 0.82);
      drawPixelTrail(spirePattern, baseX + (slash.facing * 5), baseY - 2, slash.facing, 5, "#72f3ff", alpha);
    } else if (slash.kind === "dash") {
      drawPixelTrail(rushPattern, baseX, baseY, slash.facing, 8, "#180d24", alpha * 0.8);
      drawPixelTrail(rushPattern, baseX + (slash.facing * 4), baseY - 2, slash.facing, 5, "#f49fff", alpha);
    } else {
      drawPixelTrail(burstPattern, baseX, baseY, slash.facing, 6, "#ffffff", alpha);
    }
  });
}

function drawParticles() {
  state.particles.forEach((particle) => {
    const alpha = 1 - (particle.age / particle.life);
    const screenX = Math.round(getVisibleX(particle.x));
    const screenY = Math.round(particle.y - state.cameraY);
    ctx.save();
    ctx.globalAlpha = alpha * 0.24;
    ctx.fillStyle = particle.glow;
    ctx.fillRect(screenX - 3, screenY - 3, particle.size + 6, particle.size + 6);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.fillRect(screenX, screenY, particle.size, particle.size);
    ctx.restore();
  });
}

function drawTile(src, worldX, worldY, alpha = 1) {
  const image = imageCache.get(src);
  if (!image) {
    return;
  }

  forEachWrappedRect(worldX, TILE, (screenX) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, screenX, Math.round(worldY - state.cameraY), TILE, TILE);
    ctx.restore();
  });
}

function drawImageAsset(src, worldX, worldY, options = {}) {
  const image = imageCache.get(src);
  if (!image) {
    return;
  }

  const frameWidth = options.frameWidth ?? image.width;
  const frameHeight = options.frameHeight ?? image.height;
  const sx = options.sx ?? 0;
  const sy = options.sy ?? 0;
  const scale = options.scale ?? 1;
  const alpha = options.alpha ?? 1;
  const flip = options.flip ?? false;
  const anchor = options.anchor ?? "bottom";
  const drawWidth = frameWidth * scale;
  const drawHeight = frameHeight * scale;

  forEachWrappedRect(worldX, drawWidth, (screenX) => {
    const drawY = anchor === "top"
      ? Math.round(worldY - state.cameraY)
      : Math.round(worldY - state.cameraY - drawHeight);

    ctx.save();
    ctx.globalAlpha = alpha;
    if (flip) {
      ctx.translate(screenX + drawWidth, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, sx, sy, frameWidth, frameHeight, 0, drawY, drawWidth, drawHeight);
    } else {
      ctx.drawImage(image, sx, sy, frameWidth, frameHeight, screenX, drawY, drawWidth, drawHeight);
    }
    ctx.restore();
  });
}

function drawRepeatedParallaxLayer(src, speed, alpha = 1, yOffset = 0) {
  const image = imageCache.get(src);
  if (!image) {
    return;
  }

  const scale = Math.max(VIEW.height / image.height, VIEW.width / image.width);
  const layerWidth = Math.ceil(image.width * scale);
  const layerHeight = Math.ceil(image.height * scale);
  const offsetX = -wrapValue(state.cameraX * speed, layerWidth);
  const drawY = Math.round(VIEW.height - layerHeight - 18 + yOffset - (state.cameraY * speed * 0.18));

  for (let drawX = offsetX - layerWidth; drawX < (VIEW.width + layerWidth); drawX += layerWidth) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, Math.round(drawX), drawY, layerWidth, layerHeight);
    ctx.restore();
  }
}

function drawSky() {
  ctx.fillStyle = "#0a141d";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const speeds = [0.04, 0.09, 0.15, 0.22, 0.3, 0.4];
  FACTORY_ASSETS.backgrounds.forEach((src, index) => {
    drawRepeatedParallaxLayer(src, speeds[index] ?? 0.4, index === 0 ? 1 : 0.98, index === 0 ? -8 : 0);
  });
  drawRepeatedParallaxLayer(FACTORY_ASSETS.overlay, 0.44, 0.2, 4);
}

function drawSea() {
  const frame = Math.floor(state.titleTimer * 10) % FACTORY_ASSETS.water.length;
  state.props.waterBands.forEach((band, bandIndex) => {
    const baseSrc = FACTORY_ASSETS.water[(frame + bandIndex) % FACTORY_ASSETS.water.length];
    for (let row = 0; row < band.rows; row += 1) {
      for (let offsetX = 0; offsetX < band.width; offsetX += TILE) {
        const tileSrc = FACTORY_ASSETS.water[(frame + bandIndex + row + Math.floor(offsetX / TILE)) % FACTORY_ASSETS.water.length];
        drawTile(tileSrc || baseSrc, band.x + offsetX, band.y + (row * TILE), row === 0 ? 1 : 0.94);
      }
    }
  });
}

function drawPlatformSurface(platform) {
  const tileCount = Math.ceil(platform.width / TILE);
  const rows = 3;
  const topY = platform.y;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < tileCount; column += 1) {
      const topTile = FACTORY_ASSETS.tiles[(column + (platform.kind === "dock" ? 0 : 4)) % 10];
      const bodyTile = FACTORY_ASSETS.tiles[10 + ((column + row) % 10)];
      drawTile(row === 0 ? topTile : bodyTile, platform.x + (column * TILE), topY + (row * TILE));
    }
  }

  if (platform.kind === "dock") {
    for (let stripeX = 0; stripeX < platform.width; stripeX += 96) {
      const boxSrc = FACTORY_ASSETS.boxes[(Math.floor((platform.x + stripeX) / 96)) % FACTORY_ASSETS.boxes.length];
      drawImageAsset(boxSrc, platform.x + stripeX + 18, platform.y + 6, { scale: 0.8, alpha: 0.62 });
    }
  }
}

function drawContainers() {
  state.props.decorBack.forEach((item) => {
    drawImageAsset(item.src, item.x, item.y, item);
  });
}

function drawWarehouses() {
  const fenceY = WORLD.deckY - 68;
  for (let section = 0; section < SECTION_THEMES.length; section += 1) {
    const startX = section * WORLD.sectionWidth;
    for (let fenceIndex = 0; fenceIndex < 8; fenceIndex += 1) {
      const src = FACTORY_ASSETS.fences[(section + fenceIndex) % FACTORY_ASSETS.fences.length];
      drawImageAsset(src, startX + 54 + (fenceIndex * 164), fenceY, { scale: 1.3, alpha: 0.86 });
    }
  }
}

function drawCranes() {
  state.props.cranesActual.forEach((crane, index) => {
    drawImageAsset(FACTORY_ASSETS.crane.body, crane.x, crane.y, { scale: 1.35 });
    drawImageAsset(FACTORY_ASSETS.crane.baseMove, crane.x + 24, crane.y - 148, {
      frameWidth: 96,
      frameHeight: 64,
      sx: Math.floor((state.titleTimer * 4.5 * crane.speed) % 4) * 96,
      scale: 1.18
    });
    const cartFrame = Math.floor((state.titleTimer * 5 * crane.speed) % 4);
    const grabFrame = Math.floor((state.titleTimer * 4 * crane.speed) % 4);
    const cartTravel = ((Math.sin(state.titleTimer * crane.speed) + 1) * 0.5) * crane.span;
    const cartX = crane.x + 90 + cartTravel;
    const cartY = crane.y - 106;
    drawImageAsset(FACTORY_ASSETS.crane.cartMove, cartX, cartY, {
      frameWidth: 96,
      frameHeight: 64,
      sx: cartFrame * 96,
      scale: 1.28
    });

    const ropeSegments = Math.max(2, Math.ceil(crane.hookDrop / 32));
    for (let ropeIndex = 0; ropeIndex < ropeSegments; ropeIndex += 1) {
      drawImageAsset(FACTORY_ASSETS.crane.rope, cartX + 42, cartY + 10 + (ropeIndex * 24), {
        scale: 1,
        anchor: "top",
        alpha: 0.94
      });
    }

    const carriedCargo = FACTORY_ASSETS.cargos[crane.carrySeed % FACTORY_ASSETS.cargos.length];
    drawImageAsset(carriedCargo, cartX + 28, cartY + 44 + crane.hookDrop, {
      scale: 1.38
    });

    drawImageAsset(FACTORY_ASSETS.crane.grabMove, cartX + 6, cartY + 18 + crane.hookDrop, {
      frameWidth: 96,
      frameHeight: 64,
      sx: grabFrame * 96,
      scale: 1.18
    });

    if (index % 2 === 0) {
      drawImageAsset(FACTORY_ASSETS.crane.cart, cartX + 12, cartY - 8, { scale: 1.12, alpha: 0.68 });
    }
  });
}

function drawRailingsAndProps() {
  state.props.decorFront.forEach((item) => {
    drawImageAsset(item.src, item.x, item.y, item);
  });
}

function drawWorld() {
  drawSky();
  drawSea();
  drawWarehouses();
  state.props.decks.forEach((platform) => {
    drawPlatformSurface(platform);
  });
  drawContainers();
  drawCranes();
  drawRailingsAndProps();
}

function drawStageTitle() {
  const fadeIn = clamp(state.titleTimer / 0.7, 0, 1);
  const fadeOut = state.titleTimer > 4.6 ? clamp(1 - ((state.titleTimer - 4.6) / 1.6), 0, 1) : 1;
  const alpha = fadeIn * fadeOut;
  if (alpha <= 0.01) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(7, 14, 22, 0.72)";
  ctx.fillRect(28, 28, 260, 90);
  ctx.strokeStyle = "rgba(159, 228, 255, 0.26)";
  ctx.strokeRect(28.5, 28.5, 260, 90);
  ctx.fillStyle = "#a3efff";
  ctx.font = "bold 18px monospace";
  ctx.fillText("STAGE 4", 48, 58);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px monospace";
  ctx.fillText("FACTORY LOOP", 46, 92);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.translate(state.screenShakeX, state.screenShakeY);
  drawWorld();
  drawShadow();
  drawParticles();
  if (state.player.transition) {
    const blend = clamp(state.player.transition.elapsed / state.player.transition.duration, 0, 1);
    drawSprite(state.player.transition.name, state.player.transition.frame, 1 - blend);
    drawSprite(state.player.currentAnimation, state.player.currentFrame, blend);
  } else {
    drawSprite(state.player.currentAnimation, state.player.currentFrame, 1);
  }
  drawSlashes();
  ctx.restore();

  if (state.stageFlash > 0) {
    ctx.save();
    ctx.globalAlpha = state.stageFlash;
    ctx.fillStyle = state.stageFlashColor;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }
}

function step(timestamp) {
  if (!state.ready) {
    requestAnimationFrame(step);
    return;
  }

  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.033);
  state.lastTimestamp = timestamp;

  applyInput();
  updatePhysics(dt);
  updateAnimation(dt);
  updateParticles(dt);
  updateSlashes(dt);
  updateFx(dt);
  updateCamera();
  render();
  requestAnimationFrame(step);
}

window.addEventListener("keydown", (event) => {
  const key = normalizeKey(event.key);
  if (["ArrowLeft", "ArrowRight", " ", "Spacebar"].includes(event.key)) {
    event.preventDefault();
  }

  if (key === " " || key === "Spacebar") {
    queueJump();
    return;
  }

  if (key === "j") {
    triggerPrimaryAction();
    return;
  }

  if (key === "k") {
    triggerSecondaryAction();
    return;
  }

  if (key === "h") {
    triggerAction("hit");
    return;
  }

  if (key === "r") {
    resetPlayer();
    return;
  }

  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  const key = normalizeKey(event.key);
  keys.delete(key);
});

canvas.addEventListener("pointerdown", (event) => {
  if (event.button === 0) {
    triggerPrimaryAction();
  }
});

window.addEventListener("resize", () => {
  resize();
  updateCamera();
  render();
});

async function init() {
  resize();
  buildWorld();
  try {
    await preloadAssets();
    state.ready = true;
    resetPlayer();
    updateCamera();
    render();
  } catch (error) {
    console.error(error);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = "#08111c";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "20px monospace";
    ctx.fillText(error.message, 32, 48);
  }

  requestAnimationFrame(step);
}

init();
