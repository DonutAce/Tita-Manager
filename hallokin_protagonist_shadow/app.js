const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const characterPicker = document.getElementById("character-picker");
const actionButtons = document.getElementById("action-buttons");
const resetButton = document.getElementById("reset-btn");
const currentCharacterLabel = document.getElementById("current-character");
const currentAnimationLabel = document.getElementById("current-animation");
const currentPositionLabel = document.getElementById("current-position");
const statusBanner = document.getElementById("status-banner");
const stageShell = document.getElementById("stage-shell");

ctx.imageSmoothingEnabled = false;

const STAGE = {
  width: canvas.width,
  height: canvas.height,
  groundY: 458,
  gravity: 1900
};

const DEFAULT_ACTION_META = [
  { key: "attack", label: "Attack", hint: "One-shot combat test" },
  { key: "dash", label: "Dash", hint: "Fast burst or fallback" },
  { key: "special", label: "Special", hint: "Unique animation" },
  { key: "hit", label: "Hit", hint: "Reaction test" },
  { key: "death", label: "Death", hint: "Full end-state clip" }
];

const HALL0KIN_COMBO_SEQUENCE = ["attack", "attack2", "special", "dash", "burst"];
const SHADOW_PARTICLE_COLORS = ["#06070a", "#121622", "#1d2740", "#314267"];
const HALL0KIN_PARTICLE_PROFILES = {
  attack: {
    burst: 14,
    rate: 34,
    offsetX: 28,
    offsetY: -26,
    spreadX: 18,
    spreadY: 12,
    vxMin: 70,
    vxMax: 180,
    vyMin: -150,
    vyMax: 50,
    sizeMin: 3,
    sizeMax: 7,
    lifeMin: 0.16,
    lifeMax: 0.34,
    layer: "front",
    gravity: 240
  },
  attack2: {
    burst: 18,
    rate: 46,
    offsetX: 34,
    offsetY: -30,
    spreadX: 24,
    spreadY: 14,
    vxMin: 110,
    vxMax: 240,
    vyMin: -170,
    vyMax: 55,
    sizeMin: 3,
    sizeMax: 8,
    lifeMin: 0.18,
    lifeMax: 0.38,
    layer: "front",
    gravity: 260
  },
  special: {
    burst: 20,
    rate: 40,
    offsetX: 10,
    offsetY: -56,
    spreadX: 20,
    spreadY: 18,
    vxMin: -60,
    vxMax: 60,
    vyMin: -280,
    vyMax: -70,
    sizeMin: 3,
    sizeMax: 8,
    lifeMin: 0.18,
    lifeMax: 0.4,
    layer: "front",
    gravity: 220,
    orientToFacing: false
  },
  dash: {
    burst: 22,
    rate: 68,
    offsetX: 36,
    offsetY: -26,
    spreadX: 26,
    spreadY: 16,
    vxMin: 140,
    vxMax: 300,
    vyMin: -110,
    vyMax: 45,
    sizeMin: 3,
    sizeMax: 6,
    lifeMin: 0.14,
    lifeMax: 0.3,
    layer: "back",
    gravity: 180
  },
  burst: {
    burst: 30,
    rate: 88,
    offsetX: 28,
    offsetY: -34,
    spreadX: 30,
    spreadY: 22,
    vxMin: -220,
    vxMax: 220,
    vyMin: -240,
    vyMax: 110,
    sizeMin: 3,
    sizeMax: 9,
    lifeMin: 0.2,
    lifeMax: 0.44,
    layer: "front",
    gravity: 210,
    orientToFacing: false
  }
};
const HALL0KIN_SLASH_PALETTE = ["#050608", "#0d1220", "#1d2940", "#344a73"];
const HALL0KIN_SLASH_EFFECTS = {
  attack: { frames: 4, pixelScale: 4, offsetX: 20, offsetY: -40, width: 16, height: 12 },
  attack2: { frames: 5, pixelScale: 4, offsetX: 24, offsetY: -42, width: 20, height: 14 },
  special: { frames: 6, pixelScale: 4, offsetX: 6, offsetY: -86, width: 16, height: 22 },
  dash: { frames: 5, pixelScale: 4, offsetX: 26, offsetY: -38, width: 26, height: 10 },
  burst: { frames: 9, pixelScale: 4, offsetX: 18, offsetY: -58, width: 24, height: 24 }
};

const ANIMATION_LABELS = {
  idle: "Idle",
  run: "Run",
  jump: "Jump",
  fall: "Fall",
  attack: "Attack",
  attack2: "Attack II",
  dash: "Dash",
  special: "Special",
  burst: "Burst",
  hit: "Hit",
  death: "Death"
};

function anim(src, frameWidth, frameHeight, frames, fps, loop = true, options = {}) {
  return { src, frameWidth, frameHeight, frames, fps, loop, ...options };
}

const CHARACTERS = {
  hallokin: {
    name: "Hallokin",
    description: "Balanced swordsman with a wide attack sheet and clean run cycle.",
    anchor: { x: 57, y: 80 },
    actionMeta: {
      attack: { label: "Combo Slash I", hint: "Opening shadow slash" },
      dash: { label: "Shadow Dive", hint: "Aerial cut with dark trail" },
      special: { label: "Sky Cutter", hint: "Upward slash eruption" },
      hit: { label: "Hit", hint: "Damage reaction test" }
    },
    extraActions: [
      { key: "attack2", label: "Combo Slash II", hint: "Heavy follow-up finisher" },
      { key: "burst", label: "Void Burst", hint: "Extended combo with shadow spray" }
    ],
    scale: 3.4,
    moveSpeed: 275,
    jumpStrength: 760,
    animations: {
      idle: anim("SHADOW Series - Hallokin (free)/png (free)/idle.png", 96, 128, 6, 10, true, {
        frameOrder: [0, 2, 4, 6, 8, 10],
        trim: { x: 42, y: 54, width: 28, height: 28 }
      }),
      run: anim("SHADOW Series - Hallokin (free)/png (free)/run.png", 96, 128, 4, 12, true, {
        frameOrder: [0, 2, 4, 6],
        trim: { x: 40, y: 54, width: 30, height: 28 }
      }),
      jump: anim("SHADOW Series - Hallokin (free)/png (free)/jump.png", 96, 128, 3, 12, false, {
        frameOrder: [0, 2, 4],
        trim: { x: 40, y: 52, width: 30, height: 30 }
      }),
      fall: anim("SHADOW Series - Hallokin (free)/png (free)/fall.png", 96, 128, 3, 12, true, {
        frameOrder: [0, 2, 4],
        trim: { x: 40, y: 52, width: 30, height: 30 }
      }),
      attack: anim("SHADOW Series - Hallokin (free)/png (free)/attack-2.png", 96, 128, 4, 18, false, {
        frameOrder: [0, 2, 4, 6],
        trim: { x: 34, y: 54, width: 54, height: 28 },
        particleProfile: "attack",
        effect: { type: "shadowWarmHighlights" },
        slashEffect: { key: "attack" }
      }),
      attack2: anim("SHADOW Series - Hallokin (free)/png (free)/attack-2.png", 96, 128, 5, 20, false, {
        frameOrder: [4, 6, 8, 10, 12],
        trim: { x: 30, y: 54, width: 66, height: 28 },
        particleProfile: "attack2",
        effect: { type: "shadowWarmHighlights" },
        slashEffect: { key: "attack2" }
      }),
      dash: anim("SHADOW Series - Hallokin (free)/png (free)/jump - attack forwared.png", 96, 128, 5, 18, false, {
        frameOrder: [0, 2, 4, 6, 8],
        trim: { x: 34, y: 52, width: 60, height: 30 },
        particleProfile: "dash",
        effect: { type: "shadowWarmHighlights" },
        slashEffect: { key: "dash" }
      }),
      special: anim("SHADOW Series - Hallokin (free)/png (free)/attack up.png", 96, 128, 6, 16, false, {
        frameOrder: [0, 2, 4, 6, 8, 10],
        trim: { x: 38, y: 30, width: 38, height: 50 },
        particleProfile: "special",
        effect: { type: "shadowWarmHighlights" },
        slashEffect: { key: "special" }
      }),
      burst: anim("SHADOW Series - Hallokin (free)/png (free)/attack-2.png", 96, 128, 9, 22, false, {
        frameOrder: [0, 2, 4, 6, 8, 10, 12, 10, 8],
        trim: { x: 26, y: 50, width: 70, height: 34 },
        particleProfile: "burst",
        effect: { type: "shadowWarmHighlights" },
        slashEffect: { key: "burst" }
      }),
      hit: anim("SHADOW Series - Hallokin (free)/png (free)/hit.png", 96, 128, 1, 8, false, {
        frameOrder: [0],
        trim: { x: 42, y: 54, width: 28, height: 28 }
      })
    }
  },
  shadeflit: {
    name: "Shadeflit",
    description: "Fast shadow runner with a dramatic silhouette and sleek movement.",
    anchor: { x: 62, y: 106 },
    scale: 3.05,
    moveSpeed: 190,
    jumpStrength: 720,
    animations: {
      idle: anim("SHADOW Series - Shadeflit (Free)/idle.png", 277, 161, 6, 10, true, {
        trim: { x: 30, y: 62, width: 66, height: 46 }
      }),
      run: anim("SHADOW Series - Shadeflit (Free)/run.png", 277, 161, 6, 9, true, {
        trim: { x: 30, y: 66, width: 66, height: 42 }
      }),
      special: anim("SHADOW Series - Shadeflit (Free)/run-turn.png", 277, 161, 1, 6, false, {
        trim: { x: 30, y: 62, width: 66, height: 46 }
      })
    }
  },
  blindHuntress: {
    name: "Blind Huntress",
    description: "Most complete moveset here, with attack, dash, hit, and death tests.",
    actionMeta: {
      attack: { label: "Shadow Slash", hint: "Darkened particle attack" },
      dash: { label: "Shadow Dash", hint: "Shadow trail burst" },
      hit: { label: "Shadow Hit", hint: "Dark reaction flare" },
      death: { label: "Fade Out", hint: "Final shadow collapse" }
    },
    scale: 3.35,
    moveSpeed: 330,
    jumpStrength: 790,
    animations: {
      idle: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/1. Idle 48 x 48.png", 48, 48, 12, 12),
      run: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/2. Run 48 x 48.png", 48, 48, 8, 14),
      jump: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/3. Jump 48 x 48.png", 48, 48, 4, 12, false),
      fall: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/4. Fall 48 x 48.png", 48, 48, 4, 12),
      attack: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/5. Attack 131 x 56.png", 131, 56, 15, 18, false, {
        effect: { type: "shadowHighlights" }
      }),
      dash: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/6. Dash 112 x 56.png", 112, 56, 10, 18, false, {
        effect: { type: "shadowHighlights" }
      }),
      hit: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/7. Hit 48 x 48.png", 48, 48, 4, 12, false, {
        effect: { type: "shadowHighlights" }
      }),
      death: anim("SHADOW Series - The Free Assets/SHADOW Series - The Blind Huntress/Sprite Sheet/8. Death 76 x 48.png", 76, 48, 10, 10, false, {
        effect: { type: "shadowHighlights" }
      })
    }
  }
};

const imageCache = new Map();
const effectFrameCache = new Map();
const effectCanvas = document.createElement("canvas");
const effectCtx = effectCanvas.getContext("2d");
const pressedKeys = new Set();
const state = {
  currentCharacterKey: "hallokin",
  x: STAGE.width * 0.5,
  y: STAGE.groundY,
  vx: 0,
  vy: 0,
  facing: 1,
  onGround: true,
  activeAction: null,
  currentAnimation: "idle",
  currentFrame: 0,
  frameTimer: 0,
  transition: null,
  comboIndex: 0,
  particleTimer: 0,
  particles: [],
  pendingJump: false,
  ready: false,
  lastTimestamp: 0
};

effectCtx.imageSmoothingEnabled = false;

function setStatus(message, isError = false) {
  statusBanner.textContent = message;
  statusBanner.classList.toggle("error", isError);
}

function forceWhiteStage() {
  document.documentElement.style.background = "#ffffff";
  document.body.style.background = "#ffffff";
  document.body.style.backgroundImage = "none";
  stageShell.style.background = "#ffffff";
  stageShell.style.backgroundImage = "none";
  canvas.style.background = "#ffffff";
}

function loadImage(src) {
  if (imageCache.has(src)) {
    return imageCache.get(src);
  }

  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.src = src;
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load asset: ${src}`));
  });

  imageCache.set(src, promise);
  return promise;
}

async function preloadAssets() {
  const sources = new Set();

  Object.values(CHARACTERS).forEach((character) => {
    Object.values(character.animations).forEach((animation) => {
      sources.add(animation.src);
    });
  });

  await Promise.all([...sources].map((source) => loadImage(source)));
}

function getCharacter() {
  return CHARACTERS[state.currentCharacterKey];
}

function getAnimation(name) {
  return getCharacter().animations[name];
}

function getActionMeta() {
  const character = getCharacter();
  return [
    ...DEFAULT_ACTION_META.map((meta) => ({
      ...meta,
      ...(character.actionMeta?.[meta.key] || {})
    })),
    ...(character.extraActions || [])
  ];
}

function getActionKeys(meta) {
  if (meta.preferredKeys) {
    return meta.preferredKeys;
  }

  if (meta.key === "dash") {
    return ["dash", "special"];
  }

  return [meta.key];
}

function getHallokinComboAction() {
  const availableMoves = HALL0KIN_COMBO_SEQUENCE.filter((key) => getAnimation(key));
  if (availableMoves.length === 0) {
    return null;
  }

  const action = availableMoves[state.comboIndex % availableMoves.length];
  state.comboIndex = (state.comboIndex + 1) % availableMoves.length;
  return action;
}

function randomBetween(min, max) {
  return min + (Math.random() * (max - min));
}

function getHallokinParticleProfile(actionName) {
  if (state.currentCharacterKey !== "hallokin") {
    return null;
  }

  const profileKey = getAnimation(actionName)?.particleProfile;
  return profileKey ? HALL0KIN_PARTICLE_PROFILES[profileKey] : null;
}

function spawnHallokinParticles(profile, amount = 1, burstScale = 1) {
  if (!profile) {
    return;
  }

  const total = Math.max(1, Math.round(amount * burstScale));

  for (let i = 0; i < total; i += 1) {
    const orientToFacing = profile.orientToFacing !== false;
    const facingScale = orientToFacing ? state.facing : 1;
    const particle = {
      x: state.x + ((profile.offsetX ?? 0) * facingScale) + randomBetween(-(profile.spreadX ?? 0), profile.spreadX ?? 0),
      y: state.y + (profile.offsetY ?? 0) + randomBetween(-(profile.spreadY ?? 0), profile.spreadY ?? 0),
      vx: randomBetween(profile.vxMin, profile.vxMax) * facingScale,
      vy: randomBetween(profile.vyMin, profile.vyMax),
      size: randomBetween(profile.sizeMin, profile.sizeMax),
      life: randomBetween(profile.lifeMin, profile.lifeMax),
      maxLife: 0,
      alpha: randomBetween(0.5, 0.95),
      gravity: profile.gravity ?? 220,
      layer: profile.layer ?? "front",
      color: SHADOW_PARTICLE_COLORS[Math.floor(Math.random() * SHADOW_PARTICLE_COLORS.length)]
    };

    particle.maxLife = particle.life;
    state.particles.push(particle);
  }

  if (state.particles.length > 280) {
    state.particles.splice(0, state.particles.length - 280);
  }
}

function updateParticles(dt) {
  state.particles = state.particles.filter((particle) => {
    particle.life -= dt;
    if (particle.life <= 0) {
      return false;
    }

    particle.vy += particle.gravity * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.96;
    return true;
  });

  const profile = getHallokinParticleProfile(state.activeAction);
  if (!profile) {
    state.particleTimer = 0;
    return;
  }

  state.particleTimer += dt * profile.rate;
  while (state.particleTimer >= 1) {
    spawnHallokinParticles(profile, 1);
    state.particleTimer -= 1;
  }
}

function drawParticles(layer) {
  ctx.save();

  state.particles.forEach((particle) => {
    if (particle.layer !== layer) {
      return;
    }

    const lifeRatio = particle.life / particle.maxLife;
    const size = Math.max(1, Math.round(particle.size * (0.45 + (lifeRatio * 0.7))));
    const drawX = Math.round(particle.x - (size * 0.5));
    const drawY = Math.round(particle.y - (size * 0.5));

    ctx.globalAlpha = particle.alpha * lifeRatio;
    ctx.fillStyle = particle.color;
    ctx.fillRect(drawX, drawY, size, size);

    if (size >= 4) {
      ctx.globalAlpha = particle.alpha * lifeRatio * 0.42;
      ctx.fillStyle = "#050608";
      ctx.fillRect(drawX - 1, drawY - 1, size + 2, size + 2);
    }
  });

  ctx.restore();
}

function getStatusMessage() {
  if (state.currentCharacterKey === "hallokin") {
    return "Testing Hallokin. Click or press J to cycle his combo, use K for a heavier move, or use the extra attack buttons for the full set.";
  }

  return `Testing ${getCharacter().name}. Click or press J for the main attack, and use K for the extra move.`;
}

function refreshHud() {
  currentCharacterLabel.textContent = getCharacter().name;
  currentAnimationLabel.textContent = ANIMATION_LABELS[state.currentAnimation] || state.currentAnimation;
  currentPositionLabel.textContent = `${Math.round(state.x)}, ${Math.round(STAGE.groundY - state.y)}`;
}

function setAnimation(name, restart = false) {
  if (!getAnimation(name)) {
    return;
  }

  if (state.currentAnimation !== name || restart) {
    state.currentAnimation = name;
    state.currentFrame = 0;
    state.frameTimer = 0;
  }
}

function resetPlayer() {
  state.x = STAGE.width * 0.5;
  state.y = STAGE.groundY;
  state.vx = 0;
  state.vy = 0;
  state.facing = 1;
  state.onGround = true;
  state.activeAction = null;
  state.transition = null;
  state.comboIndex = 0;
  state.particleTimer = 0;
  state.particles = [];
  state.pendingJump = false;
  setAnimation("idle", true);
  refreshHud();
  setStatus(getStatusMessage());
}

function chooseAction(preferredKeys) {
  const animations = getCharacter().animations;
  return preferredKeys.find((key) => animations[key]) || null;
}

function triggerAction(actionName) {
  const animation = getAnimation(actionName);

  if (!animation || state.activeAction) {
    return;
  }

  state.activeAction = actionName;
  state.transition = null;
  state.vx = 0;
  state.particleTimer = 0;
  setAnimation(actionName, true);

  const particleProfile = getHallokinParticleProfile(actionName);
  if (particleProfile) {
    spawnHallokinParticles(particleProfile, particleProfile.burst);
  }

  refreshHud();
}

function triggerPrimaryAction() {
  if (state.activeAction) {
    return;
  }

  const action = state.currentCharacterKey === "hallokin"
    ? getHallokinComboAction()
    : chooseAction(["attack", "special"]);

  if (action) {
    triggerAction(action);
  }
}

function triggerSecondaryAction() {
  if (state.activeAction) {
    return;
  }

  const action = state.currentCharacterKey === "hallokin"
    ? chooseAction(["burst", "dash", "special", "hit"])
    : chooseAction(["dash", "special", "hit"]);

  if (action) {
    triggerAction(action);
  }
}

function jump() {
  if (!state.onGround || state.activeAction === "death") {
    return;
  }

  state.onGround = false;
  state.vy = -getCharacter().jumpStrength;

  if (getAnimation("jump")) {
    setAnimation("jump", true);
  }
}

function applyInput() {
  const character = getCharacter();
  const moveLeft = pressedKeys.has("ArrowLeft") || pressedKeys.has("a");
  const moveRight = pressedKeys.has("ArrowRight") || pressedKeys.has("d");
  const moveDirection = Number(moveRight) - Number(moveLeft);

  if (state.activeAction && state.activeAction !== "death") {
    return;
  }

  state.vx = moveDirection * character.moveSpeed;

  if (moveDirection !== 0) {
    state.facing = moveDirection > 0 ? 1 : -1;
  }
}

function chooseMovementAnimation() {
  const character = getCharacter();

  if (state.activeAction) {
    return state.activeAction;
  }

  if (!state.onGround) {
    if (state.vy < 0 && character.animations.jump) {
      return "jump";
    }

    if (character.animations.fall) {
      return "fall";
    }
  }

  if (Math.abs(state.vx) > 8 && character.animations.run) {
    return "run";
  }

  return "idle";
}

function updateAnimation(dt) {
  const animation = getAnimation(state.currentAnimation);

  if (!animation) {
    return;
  }

  const frameDuration = 1 / animation.fps;
  state.frameTimer += dt;
  let completedAction = null;
  let completedFrame = state.currentFrame;

  while (state.frameTimer >= frameDuration) {
    state.frameTimer -= frameDuration;

    if (state.currentFrame < animation.frames - 1) {
      state.currentFrame += 1;
      continue;
    }

    if (animation.loop) {
      state.currentFrame = 0;
      continue;
    }

    if (state.activeAction === state.currentAnimation) {
      completedAction = state.currentAnimation;
      completedFrame = state.currentFrame;
      state.activeAction = null;
    }

    break;
  }

  if (completedAction) {
    const completionProfile = getHallokinParticleProfile(completedAction);
    if (completionProfile) {
      spawnHallokinParticles(completionProfile, Math.max(6, Math.round(completionProfile.burst * 0.5)));
    }

    const desiredAnimation = chooseMovementAnimation();

    if (desiredAnimation && desiredAnimation !== completedAction) {
      state.transition = {
        from: completedAction,
        frame: completedFrame,
        elapsed: 0,
        duration: 0.14
      };
      setAnimation(desiredAnimation, true);
    }
    return;
  }

  const desiredAnimation = chooseMovementAnimation();
  if (desiredAnimation !== state.currentAnimation && !state.activeAction) {
    setAnimation(desiredAnimation, true);
  }
}

function updatePhysics(dt) {
  state.x += state.vx * dt;
  state.x = Math.min(Math.max(state.x, 80), STAGE.width - 80);

  if (!state.onGround) {
    state.vy += STAGE.gravity * dt;
    state.y += state.vy * dt;
  }

  if (state.y >= STAGE.groundY) {
    state.y = STAGE.groundY;
    state.vy = 0;
    state.onGround = true;
  }

  if (state.onGround && state.pendingJump) {
    state.pendingJump = false;
    jump();
  }
}

function updateTransition(dt) {
  if (!state.transition) {
    return;
  }

  state.transition.elapsed += dt;

  if (state.transition.elapsed >= state.transition.duration) {
    state.transition = null;
  }
}

function drawShadow(centerX, drawWidth) {
  ctx.save();
  ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
  ctx.beginPath();
  ctx.ellipse(centerX, STAGE.groundY + 8, drawWidth * 0.24, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getFrameIndex(animation, frameNumber) {
  if (animation.frameOrder) {
    return animation.frameOrder[frameNumber] ?? animation.frameOrder[animation.frameOrder.length - 1];
  }

  return frameNumber;
}

function getDrawMetrics(animationName, frameNumber) {
  const character = getCharacter();
  const animation = getAnimation(animationName);
  const image = imageCache.get(animation.src);

  if (!image) {
    return null;
  }

  const resolvedImage = image instanceof Promise ? null : image;
  if (!resolvedImage) {
    return null;
  }

  const frameIndex = getFrameIndex(animation, frameNumber);
  const trim = animation.trim;
  const sourceX = (animation.frameWidth * frameIndex) + (trim?.x ?? 0);
  const sourceY = trim?.y ?? 0;
  const sourceWidth = trim?.width ?? animation.frameWidth;
  const sourceHeight = trim?.height ?? animation.frameHeight;
  const anchor = animation.anchor || character.anchor;
  const anchorX = anchor ? anchor.x - (trim?.x ?? 0) : sourceWidth * 0.5;
  const anchorY = anchor ? anchor.y - (trim?.y ?? 0) : sourceHeight;
  const drawWidth = sourceWidth * character.scale;
  const drawHeight = sourceHeight * character.scale;

  return {
    resolvedImage,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    effect: animation.effect || null,
    slashEffect: animation.slashEffect || null,
    drawWidth,
    drawHeight,
    drawX: -anchorX * character.scale,
    drawY: state.y - (anchorY * character.scale)
  };
}

function createShadowWarmHighlightFrame(metrics) {
  effectCanvas.width = metrics.sourceWidth;
  effectCanvas.height = metrics.sourceHeight;
  effectCtx.clearRect(0, 0, metrics.sourceWidth, metrics.sourceHeight);
  effectCtx.drawImage(
    metrics.resolvedImage,
    metrics.sourceX,
    metrics.sourceY,
    metrics.sourceWidth,
    metrics.sourceHeight,
    0,
    0,
    metrics.sourceWidth,
    metrics.sourceHeight
  );

  const imageData = effectCtx.getImageData(0, 0, metrics.sourceWidth, metrics.sourceHeight);
  const { data } = imageData;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0) {
      continue;
    }

    const red = data[i];
    const green = data[i + 1];
    const blue = data[i + 2];
    const maxChannel = Math.max(red, green, blue);
    const minChannel = Math.min(red, green, blue);
    const saturation = maxChannel - minChannel;
    const luminance = (red * 0.299) + (green * 0.587) + (blue * 0.114);
    const isWarm = red >= 110 && red > (green + 12) && green >= 45 && blue <= 145 && saturation >= 22;

    if (!isWarm || luminance < 72) {
      continue;
    }

    const level = Math.min(Math.max((luminance - 72) / 128, 0), 1);
    data[i] = getShadowChannel(level, 6, 54);
    data[i + 1] = getShadowChannel(level, 8, 68);
    data[i + 2] = getShadowChannel(level, 16, 98);
  }

  effectCtx.putImageData(imageData, 0, 0);

  const frameCanvas = document.createElement("canvas");
  frameCanvas.width = metrics.sourceWidth;
  frameCanvas.height = metrics.sourceHeight;
  const frameCtx = frameCanvas.getContext("2d");
  frameCtx.imageSmoothingEnabled = false;
  frameCtx.drawImage(effectCanvas, 0, 0);
  return frameCanvas;
}

function drawPixelBlock(drawCtx, x, y, w, h, color, scale) {
  drawCtx.fillStyle = color;
  drawCtx.fillRect(Math.round(x * scale), Math.round(y * scale), Math.round(w * scale), Math.round(h * scale));
}

function drawPixelLine(drawCtx, x0, y0, x1, y1, thickness, colorIndex, scale) {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;

  while (true) {
    drawPixelBlock(drawCtx, x - Math.floor(thickness * 0.5), y - Math.floor(thickness * 0.5), thickness, thickness, HALL0KIN_SLASH_PALETTE[colorIndex], scale);
    if (x === x1 && y === y1) {
      break;
    }

    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function renderHallokinSlashFrame(effectName, frameNumber, drawCtx, scale) {
  switch (effectName) {
    case "attack":
      drawPixelLine(drawCtx, 2, 9, 6 + frameNumber, 7 - frameNumber, 1, 1, scale);
      drawPixelLine(drawCtx, 3, 10, 8 + frameNumber, 6 - frameNumber, 2, 2, scale);
      drawPixelLine(drawCtx, 5, 10, 11 + frameNumber, 4 - frameNumber, 1, 3, scale);
      drawPixelBlock(drawCtx, 11 + frameNumber, 3 - frameNumber, 2, 2, HALL0KIN_SLASH_PALETTE[3], scale);
      break;
    case "attack2":
      drawPixelLine(drawCtx, 2, 11, 9 + frameNumber, 7 - Math.min(frameNumber, 3), 2, 1, scale);
      drawPixelLine(drawCtx, 3, 12, 12 + frameNumber, 5 - Math.min(frameNumber, 4), 3, 2, scale);
      drawPixelLine(drawCtx, 5, 12, 15 + frameNumber, 3 - Math.min(frameNumber, 4), 1, 3, scale);
      drawPixelBlock(drawCtx, 14 + frameNumber, 2, 2, 2, HALL0KIN_SLASH_PALETTE[3], scale);
      break;
    case "special":
      drawPixelLine(drawCtx, 8, 18, 8, 8 - frameNumber, 2, 1, scale);
      drawPixelLine(drawCtx, 7, 17, 4, 10 - frameNumber, 1, 2, scale);
      drawPixelLine(drawCtx, 9, 17, 12, 10 - frameNumber, 1, 2, scale);
      drawPixelLine(drawCtx, 8, 12, 5, 4 - Math.min(frameNumber, 4), 1, 3, scale);
      drawPixelLine(drawCtx, 8, 12, 11, 4 - Math.min(frameNumber, 4), 1, 3, scale);
      break;
    case "dash":
      drawPixelLine(drawCtx, 1, 6, 10 + (frameNumber * 3), 6, 2, 1, scale);
      drawPixelLine(drawCtx, 3, 4, 12 + (frameNumber * 2), 4, 1, 2, scale);
      drawPixelLine(drawCtx, 4, 8, 11 + (frameNumber * 3), 8, 1, 3, scale);
      drawPixelBlock(drawCtx, 16 + (frameNumber * 2), 5, 2, 2, HALL0KIN_SLASH_PALETTE[3], scale);
      break;
    case "burst": {
      const grow = Math.min(frameNumber, 4);
      drawPixelLine(drawCtx, 12, 12, 12 + (grow * 2), 12, 2, 3, scale);
      drawPixelLine(drawCtx, 12, 12, 12 - (grow * 2), 12, 2, 3, scale);
      drawPixelLine(drawCtx, 12, 12, 12, 12 - (grow * 2), 2, 2, scale);
      drawPixelLine(drawCtx, 12, 12, 12, 12 + (grow * 2), 2, 2, scale);
      drawPixelLine(drawCtx, 12, 12, 12 + grow, 12 - grow, 1, 1, scale);
      drawPixelLine(drawCtx, 12, 12, 12 - grow, 12 - grow, 1, 1, scale);
      drawPixelLine(drawCtx, 12, 12, 12 + grow, 12 + grow, 1, 1, scale);
      drawPixelLine(drawCtx, 12, 12, 12 - grow, 12 + grow, 1, 1, scale);
      drawPixelBlock(drawCtx, 11, 11, 2, 2, HALL0KIN_SLASH_PALETTE[Math.min(3, Math.floor(frameNumber / 2) + 1)], scale);
      break;
    }
    default:
      break;
  }
}

function drawHallokinSlashEffect(animationName, frameNumber, alpha = 1) {
  if (state.currentCharacterKey !== "hallokin") {
    return;
  }

  const slashEffect = getAnimation(animationName)?.slashEffect;
  if (!slashEffect) {
    return;
  }

  const effectConfig = HALL0KIN_SLASH_EFFECTS[slashEffect.key];
  if (!effectConfig) {
    return;
  }

  const frameIndex = Math.min(frameNumber, effectConfig.frames - 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(state.x, 0);
  ctx.scale(state.facing, 1);
  ctx.translate(effectConfig.offsetX, state.y + effectConfig.offsetY);
  renderHallokinSlashFrame(slashEffect.key, frameIndex, ctx, effectConfig.pixelScale);
  ctx.restore();
}

function getShadowChannel(level, dark, light) {
  return Math.round(dark + ((light - dark) * (1 - level)));
}

function createShadowHighlightFrame(metrics) {
  effectCanvas.width = metrics.sourceWidth;
  effectCanvas.height = metrics.sourceHeight;
  effectCtx.clearRect(0, 0, metrics.sourceWidth, metrics.sourceHeight);
  effectCtx.drawImage(
    metrics.resolvedImage,
    metrics.sourceX,
    metrics.sourceY,
    metrics.sourceWidth,
    metrics.sourceHeight,
    0,
    0,
    metrics.sourceWidth,
    metrics.sourceHeight
  );

  const imageData = effectCtx.getImageData(0, 0, metrics.sourceWidth, metrics.sourceHeight);
  const { data } = imageData;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0) {
      continue;
    }

    const red = data[i];
    const green = data[i + 1];
    const blue = data[i + 2];
    const maxChannel = Math.max(red, green, blue);
    const minChannel = Math.min(red, green, blue);
    const saturation = maxChannel - minChannel;
    const luminance = (red * 0.299) + (green * 0.587) + (blue * 0.114);

    if (luminance < 186 || saturation > 72) {
      continue;
    }

    const level = Math.min(Math.max((luminance - 186) / 69, 0), 1);
    data[i] = getShadowChannel(level, 8, 62);
    data[i + 1] = getShadowChannel(level, 10, 72);
    data[i + 2] = getShadowChannel(level, 16, 96);
  }

  effectCtx.putImageData(imageData, 0, 0);

  const frameCanvas = document.createElement("canvas");
  frameCanvas.width = metrics.sourceWidth;
  frameCanvas.height = metrics.sourceHeight;
  const frameCtx = frameCanvas.getContext("2d");
  frameCtx.imageSmoothingEnabled = false;
  frameCtx.drawImage(effectCanvas, 0, 0);
  return frameCanvas;
}

function getEffectFrame(metrics) {
  if (!metrics.effect) {
    return null;
  }

  const cacheKey = [
    metrics.effect.type,
    metrics.sourceX,
    metrics.sourceY,
    metrics.sourceWidth,
    metrics.sourceHeight,
    metrics.resolvedImage.src
  ].join("|");

  if (effectFrameCache.has(cacheKey)) {
    return effectFrameCache.get(cacheKey);
  }

  let frameImage = null;

  if (metrics.effect.type === "shadowHighlights") {
    frameImage = createShadowHighlightFrame(metrics);
  } else if (metrics.effect.type === "shadowWarmHighlights") {
    frameImage = createShadowWarmHighlightFrame(metrics);
  }

  effectFrameCache.set(cacheKey, frameImage);
  return frameImage;
}

function drawAnimationFrame(animationName, frameNumber, alpha = 1) {
  const metrics = getDrawMetrics(animationName, frameNumber);
  if (!metrics) {
    return null;
  }

  const frameImage = getEffectFrame(metrics);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(state.x, 0);
  ctx.scale(state.facing, 1);
  if (frameImage) {
    ctx.drawImage(
      frameImage,
      0,
      0,
      metrics.sourceWidth,
      metrics.sourceHeight,
      metrics.drawX,
      metrics.drawY,
      metrics.drawWidth,
      metrics.drawHeight
    );
  } else {
    ctx.drawImage(
      metrics.resolvedImage,
      metrics.sourceX,
      metrics.sourceY,
      metrics.sourceWidth,
      metrics.sourceHeight,
      metrics.drawX,
      metrics.drawY,
      metrics.drawWidth,
      metrics.drawHeight
    );
  }
  ctx.restore();

  return metrics;
}

function drawForeground() {
  ctx.strokeStyle = "rgba(28, 34, 44, 0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY + 24);
  ctx.lineTo(STAGE.width, STAGE.groundY + 24);
  ctx.stroke();
}

function render() {
  ctx.clearRect(0, 0, STAGE.width, STAGE.height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  const activeMetrics = getDrawMetrics(state.currentAnimation, state.currentFrame);
  const transitionMetrics = state.transition
    ? getDrawMetrics(state.transition.from, state.transition.frame)
    : null;
  const shadowWidth = Math.max(activeMetrics?.drawWidth ?? 0, transitionMetrics?.drawWidth ?? 0);

  if (shadowWidth > 0) {
    drawShadow(state.x, shadowWidth);
  }

  drawParticles("back");

  if (state.transition) {
    const blend = Math.min(state.transition.elapsed / state.transition.duration, 1);
    drawAnimationFrame(state.transition.from, state.transition.frame, 1 - blend);
    drawAnimationFrame(state.currentAnimation, state.currentFrame, blend);
    drawHallokinSlashEffect(state.transition.from, state.transition.frame, 1 - blend);
    drawHallokinSlashEffect(state.currentAnimation, state.currentFrame, blend);
  } else {
    drawAnimationFrame(state.currentAnimation, state.currentFrame);
    drawHallokinSlashEffect(state.currentAnimation, state.currentFrame);
  }

  drawParticles("front");
  drawForeground();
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
  updateTransition(dt);
  updateParticles(dt);
  render();
  refreshHud();
  requestAnimationFrame(step);
}

function createCharacterButtons() {
  characterPicker.innerHTML = "";

  Object.entries(CHARACTERS).forEach(([key, character]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character-card";
    button.dataset.character = key;
    button.innerHTML = `<strong>${character.name}</strong><span>${character.description}</span>`;
    button.addEventListener("click", () => {
      state.currentCharacterKey = key;
      updateCharacterButtons();
      updateActionButtons();
      resetPlayer();
    });
    characterPicker.appendChild(button);
  });
}

function updateCharacterButtons() {
  [...characterPicker.querySelectorAll(".character-card")].forEach((button) => {
    button.classList.toggle("active", button.dataset.character === state.currentCharacterKey);
  });
}

function createActionButton(meta) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action-button";
  button.dataset.action = meta.key;
  button.innerHTML = `<strong>${meta.label}</strong><span>${meta.hint}</span>`;

  button.addEventListener("click", () => {
    const actionToPlay = chooseAction(getActionKeys(meta));
    if (actionToPlay) {
      triggerAction(actionToPlay);
    }
  });

  return button;
}

function updateActionButtons() {
  actionButtons.innerHTML = "";

  getActionMeta().forEach((meta) => {
    const button = createActionButton(meta);
    const availableAction = chooseAction(getActionKeys(meta));
    button.disabled = !availableAction;
    actionButtons.appendChild(button);
  });
}

function normalizeKey(key) {
  return key.length === 1 ? key.toLowerCase() : key;
}

window.addEventListener("keydown", (event) => {
  const key = normalizeKey(event.key);
  const blockKeys = new Set(["ArrowLeft", "ArrowRight", " ", "Spacebar"]);

  if (blockKeys.has(event.key)) {
    event.preventDefault();
  }

  if (key === " " || key === "Spacebar") {
    state.pendingJump = true;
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

  if (key === "r") {
    resetPlayer();
    return;
  }

  pressedKeys.add(key);
});

window.addEventListener("keyup", (event) => {
  const key = normalizeKey(event.key);

  if (key === " " || key === "Spacebar") {
    return;
  }

  pressedKeys.delete(key);
});

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) {
    return;
  }

  triggerPrimaryAction();
});

resetButton.addEventListener("click", resetPlayer);

async function init() {
  forceWhiteStage();
  createCharacterButtons();
  updateCharacterButtons();
  updateActionButtons();

  try {
    setStatus("Loading character sheets...");
    await preloadAssets();

    for (const [source, promise] of imageCache.entries()) {
      imageCache.set(source, await promise);
    }

    state.ready = true;
    resetPlayer();
    setStatus(getStatusMessage());
  } catch (error) {
    setStatus(error.message, true);
    console.error(error);
  }

  requestAnimationFrame(step);
}

init();
