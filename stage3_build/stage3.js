"use strict";

const canvas = document.getElementById("stage3-canvas");
const ctx = canvas.getContext("2d");
const zoneLabel = document.getElementById("zone-label");
const positionLabel = document.getElementById("position-label");
const stageStatus = document.getElementById("stage3-status");
const progressFill = document.getElementById("progress-fill");
const progressCopy = document.getElementById("progress-copy");

ctx.imageSmoothingEnabled = false;

const MASK_GID = 0x1fffffff;
const FLIP_H = 0x80000000;
const FLIP_V = 0x40000000;
const FLIP_D = 0x20000000;
const TILE_SCALE = 3;
const SECTION_GAP = 12;
const MAP_IMAGE_ROOT = "maps/stage 3 map - water/Tiled_files/";
const SOURCE_LAYERS_FOR_BOUNDS = ["Floor", "Floor2_pool", "Walls", "water_floor3", "Objects", "Objects2"];
const FLOOR_LAYERS = ["Floor", "Floor_darker_surface", "Floor2_pool", "Floor2_darker_surface"];
const PLAYER_COLLISION_RADIUS = 10;
const PLAYER_DRAW_HEIGHT = 72;
const PLAYER_STEP = 6;
const CLEAR_LAYERS_FOR_WALK = [
  "Walls",
  "water_floor3",
  "water_detailization",
  "water_detailization2",
  "traps",
  "Objects",
  "Objects2",
  "Objects_under_wall"
];
const COLLISION_POINTS = [
  [0, 0],
  [0, -PLAYER_COLLISION_RADIUS],
  [PLAYER_COLLISION_RADIUS, 0],
  [0, PLAYER_COLLISION_RADIUS],
  [-PLAYER_COLLISION_RADIUS, 0],
  [PLAYER_COLLISION_RADIUS * 0.72, PLAYER_COLLISION_RADIUS * 0.72],
  [PLAYER_COLLISION_RADIUS * 0.72, -PLAYER_COLLISION_RADIUS * 0.72],
  [-PLAYER_COLLISION_RADIUS * 0.72, PLAYER_COLLISION_RADIUS * 0.72],
  [-PLAYER_COLLISION_RADIUS * 0.72, -PLAYER_COLLISION_RADIUS * 0.72]
];

const HALL0KIN_SHEETS = {
  idle: {
    src: "protagonist/Hallokin (protagonist)/png (free)/idle.png",
    frameWidth: 96,
    frameHeight: 128,
    frames: 6,
    fps: 10
  },
  run: {
    src: "protagonist/Hallokin (protagonist)/png (free)/run.png",
    frameWidth: 96,
    frameHeight: 128,
    frames: 4,
    fps: 12
  }
};

const INPUT = {
  left: false,
  right: false,
  up: false,
  down: false,
  dash: false
};

const state = {
  ready: false,
  timeMs: 0,
  source: null,
  tilesets: [],
  world: null,
  routeY: 0,
  spawnPoint: null,
  sections: [],
  camera: { x: 0, y: 0 },
  bossRect: null,
  mobPortals: [],
  player: {
    x: 0,
    y: 0,
    facing: 1,
    speed: 170,
    dashMultiplier: 1.68,
    animation: "idle",
    frameTime: 0,
    frameIndex: 0
  }
};

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") INPUT.left = true;
  if (key === "d" || key === "arrowright") INPUT.right = true;
  if (key === "w" || key === "arrowup") INPUT.up = true;
  if (key === "s" || key === "arrowdown") INPUT.down = true;
  if (key === "shift") INPUT.dash = true;
  if (key === "r") resetPlayer();

  if (["a", "d", "w", "s", "arrowleft", "arrowright", "arrowup", "arrowdown", "shift", "r"].includes(key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") INPUT.left = false;
  if (key === "d" || key === "arrowright") INPUT.right = false;
  if (key === "w" || key === "arrowup") INPUT.up = false;
  if (key === "s" || key === "arrowdown") INPUT.down = false;
  if (key === "shift") INPUT.dash = false;
});

init().catch((error) => {
  console.error(error);
  stageStatus.textContent = "Stage 3 failed to load.";
});

async function init() {
  stageStatus.textContent = "Loading stage tiles and Hallokin...";

  const source = hydrateStageSource(window.STAGE3_SOURCE);
  const tilesets = await loadTilesets(source.tilesets);
  const hallokinAnimations = await loadHallokinAnimations();

  state.source = source;
  state.tilesets = tilesets;
  state.hallokinAnimations = hallokinAnimations;
  buildWorld();
  resetPlayer();
  state.ready = true;
  stageStatus.textContent = "Stage 3 ready. Travel east to the boss sanctum.";

  let lastTime = performance.now();
  requestAnimationFrame(function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  });
}

function hydrateStageSource(raw) {
  return {
    ...raw,
    tilesets: raw.tilesets.map((tileset) => ({
      ...tileset,
      imagePath: MAP_IMAGE_ROOT + tileset.image.source,
      animationsByGid: buildAnimationLookup(tileset)
    })),
    layers: raw.layers.map((layer) => ({
      ...layer,
      data: Uint32Array.from(layer.data.split(",").map((value) => Number(value) >>> 0))
    }))
  };
}

function buildAnimationLookup(tileset) {
  const lookup = new Map();
  Object.entries(tileset.animations).forEach(([tileId, frames]) => {
    const absoluteGid = tileset.firstgid + Number(tileId);
    const totalDuration = frames.reduce((sum, frame) => sum + frame.duration, 0);
    lookup.set(absoluteGid, {
      totalDuration,
      frames: frames.map((frame) => ({
        gid: tileset.firstgid + frame.tileid,
        duration: frame.duration
      }))
    });
  });
  return lookup;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to load image: " + src));
    image.src = src;
  });
}

async function loadTilesets(tilesets) {
  return Promise.all(
    tilesets.map(async (tileset) => ({
      ...tileset,
      image: await loadImage(tileset.imagePath)
    }))
  );
}

async function loadHallokinAnimations() {
  const entries = await Promise.all(
    Object.entries(HALL0KIN_SHEETS).map(async ([key, config]) => {
      const image = await loadImage(config.src);
      return [key, { ...config, image, trimFrames: buildTrimFrames(image, config) }];
    })
  );

  return Object.fromEntries(entries);
}

function buildTrimFrames(image, config) {
  const scratch = document.createElement("canvas");
  scratch.width = config.frameWidth;
  scratch.height = config.frameHeight;
  const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });
  const trims = [];

  for (let frame = 0; frame < config.frames; frame += 1) {
    scratchCtx.clearRect(0, 0, scratch.width, scratch.height);
    scratchCtx.drawImage(
      image,
      frame * config.frameWidth,
      0,
      config.frameWidth,
      config.frameHeight,
      0,
      0,
      config.frameWidth,
      config.frameHeight
    );
    const { data, width, height } = scratchCtx.getImageData(0, 0, scratch.width, scratch.height);
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 12) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      trims.push({ x: 0, y: 0, width: config.frameWidth, height: config.frameHeight });
      continue;
    }

    trims.push({
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1
    });
  }

  return trims;
}

function buildWorld() {
  const usedBounds = computeUsedBounds(state.source);
  const crop = cropSource(state.source, usedBounds);
  const palette = buildPalette(state.source);
  const roomX = 8;
  const roomY = 10;
  const routeY = roomY + 14;
  const entryRect = makeSection("Stage Entry", "Leaving the original Stage 3 water chamber.", roomX, roomY, crop.width, crop.height);
  const gateRect = makeSection("Flooded Gate", "Crossing the first extended mob lane.", entryRect.x + entryRect.width + SECTION_GAP, 8, 64, crop.height + 6);
  const cisternRect = makeSection("Cistern Ring", "Circling the widened flooded cistern.", gateRect.x + gateRect.width + SECTION_GAP, 6, 78, crop.height + 10);
  const bridgeRect = makeSection("Broken Causeway", "Crossing the long bridge gauntlet above deep water.", cisternRect.x + cisternRect.width + SECTION_GAP, 7, 92, crop.height + 8);
  const reservoirRect = makeSection("Sunken Reservoir", "Pushing through the final mob-ready arena before the boss.", bridgeRect.x + bridgeRect.width + SECTION_GAP, 5, 84, crop.height + 12);
  const bossRect = makeSection("Boss Sanctum", "Hallokin reached the boss-fight space.", reservoirRect.x + reservoirRect.width + SECTION_GAP, 4, 78, crop.height + 16);
  const sections = [entryRect, gateRect, cisternRect, bridgeRect, reservoirRect, bossRect];
  const worldWidth = bossRect.x + bossRect.width + 10;
  const worldHeight = Math.max(...sections.map((section) => section.y + section.height)) + 8;
  const world = createEmptyWorld(worldWidth, worldHeight, state.source.layers.map((layer) => layer.name));

  blitCrop(world, crop, entryRect.x, entryRect.y);
  paintRoomOpening(world, entryRect.x + entryRect.width - 1, routeY - 2, 5, 6, palette, "Floor", "Floor_darker_surface");

  paintConnectorHall(world, makeConnectorRect(entryRect, gateRect, routeY), palette, 0, routeY);
  paintFloodedGate(world, gateRect, palette, routeY);

  paintConnectorHall(world, makeConnectorRect(gateRect, cisternRect, routeY), palette, 1, routeY);
  paintCisternRing(world, cisternRect, palette, routeY);

  paintConnectorHall(world, makeConnectorRect(cisternRect, bridgeRect, routeY), palette, 2, routeY);
  paintBrokenCauseway(world, bridgeRect, palette, routeY);

  paintConnectorHall(world, makeConnectorRect(bridgeRect, reservoirRect, routeY), palette, 3, routeY);
  paintSunkenReservoir(world, reservoirRect, palette, routeY);

  paintConnectorHall(world, makeConnectorRect(reservoirRect, bossRect, routeY), palette, 4, routeY);
  paintBossArena(world, bossRect, palette, routeY);

  state.world = world;
  state.palette = palette;
  state.routeY = routeY;
  state.sections = sections;
  state.bossRect = bossRect;
  state.mobPortals = buildMobPortals(gateRect, cisternRect, bridgeRect, reservoirRect, bossRect);
  world.walkable = buildWalkableMask(world);
  state.spawnPoint = findSpawnTile(world, entryRect, routeY);
}

function makeSection(name, copy, x, y, width, height) {
  return { name, copy, x, y, width, height };
}

function makeConnectorRect(leftSection, rightSection, routeY) {
  return {
    x: leftSection.x + leftSection.width,
    y: routeY - 8,
    width: rightSection.x - (leftSection.x + leftSection.width),
    height: 17
  };
}

function computeUsedBounds(source) {
  let minX = source.bounds.width;
  let minY = source.bounds.height;
  let maxX = 0;
  let maxY = 0;

  source.layers.forEach((layer) => {
    if (!SOURCE_LAYERS_FOR_BOUNDS.includes(layer.name)) {
      return;
    }
    for (let y = 0; y < layer.height; y += 1) {
      for (let x = 0; x < layer.width; x += 1) {
        const raw = layer.data[x + y * layer.width] >>> 0;
        const gid = raw & MASK_GID;
        if (!gid) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  });

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1
  };
}

function cropSource(source, rect) {
  return {
    width: rect.width,
    height: rect.height,
    layers: source.layers.map((layer) => {
      const data = new Uint32Array(rect.width * rect.height);
      for (let y = 0; y < rect.height; y += 1) {
        for (let x = 0; x < rect.width; x += 1) {
          data[x + y * rect.width] = layer.data[(x + rect.x) + (y + rect.y) * layer.width] >>> 0;
        }
      }
      return { name: layer.name, data };
    })
  };
}

function buildPalette(source) {
  return {
    floor: mostCommonGid(source, ["Floor"]),
    floorDark: mostCommonGid(source, ["Floor_darker_surface"]),
    floorPool: mostCommonGid(source, ["Floor2_pool"]),
    floorPoolDark: mostCommonGid(source, ["Floor2_darker_surface"]),
    wall: mostCommonGid(source, ["Walls"]),
    water: mostCommonGid(source, ["water_floor3"]),
    shimmerA: mostCommonGid(source, ["water_detailization"]),
    shimmerB: secondMostCommonGid(source, ["water_detailization2"]),
    lightA: mostCommonGid(source, ["Lights"]),
    lightB: secondMostCommonGid(source, ["Lights"]),
    trapA: mostCommonGid(source, ["traps"]),
    trapB: secondMostCommonGid(source, ["traps"])
  };
}

function mostCommonGid(source, layerNames) {
  return nthMostCommonGid(source, layerNames, 0);
}

function secondMostCommonGid(source, layerNames) {
  return nthMostCommonGid(source, layerNames, 1);
}

function nthMostCommonGid(source, layerNames, index) {
  const counts = new Map();
  source.layers.forEach((layer) => {
    if (!layerNames.includes(layer.name)) return;
    layer.data.forEach((raw) => {
      const gid = raw & MASK_GID;
      if (!gid) return;
      counts.set(gid, (counts.get(gid) ?? 0) + 1);
    });
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[index]?.[0] ?? 0;
}

function createEmptyWorld(width, height, layerNames) {
  return {
    width,
    height,
    layers: Object.fromEntries(layerNames.map((name) => [name, new Uint32Array(width * height)]))
  };
}

function blitCrop(world, crop, dx, dy) {
  crop.layers.forEach((layer) => {
    const target = world.layers[layer.name];
    for (let y = 0; y < crop.height; y += 1) {
      for (let x = 0; x < crop.width; x += 1) {
        target[(x + dx) + (y + dy) * world.width] = layer.data[x + y * crop.width] >>> 0;
      }
    }
  });
}

function paintRoomShell(world, rect, floorLayer, floorGid, accentLayer, accentGid, palette, thickness = 2) {
  fillRect(world, floorLayer, rect.x, rect.y, rect.width, rect.height, floorGid);
  fillChecker(world, rect.x, rect.y, rect.width, rect.height, accentGid, [accentLayer]);
  paintWallFrame(world, rect, palette.wall, thickness);
}

function paintConnectorHall(world, rect, palette, index, routeY) {
  paintRoomShell(world, rect, "Floor", palette.floor, "Floor_darker_surface", palette.floorDark, palette, 1);
  paintWaterRect(world, { x: rect.x + 1, y: rect.y + 1, width: rect.width - 2, height: 3 }, palette);
  paintWaterRect(world, { x: rect.x + 1, y: rect.y + rect.height - 4, width: rect.width - 2, height: 3 }, palette);
  paintTravelLane(world, rect.x, routeY - 2, rect.width, 5, palette, "Floor", "Floor_darker_surface");

  if (index % 2 === 0) {
    placeTorchStack(world, rect.x + Math.floor(rect.width / 2), rect.y + 1, rect.y + rect.height - 2, palette);
  } else if (palette.trapA) {
    setTile(world, "traps", rect.x + Math.floor(rect.width / 2), rect.y + 4, palette.trapA);
  }
}

function paintFloodedGate(world, rect, palette, routeY) {
  paintRoomShell(world, rect, "Floor", palette.floor, "Floor_darker_surface", palette.floorDark, palette, 2);
  paintWaterRect(world, { x: rect.x + 3, y: rect.y + 4, width: rect.width - 6, height: 5 }, palette);
  paintWaterRect(world, { x: rect.x + 3, y: rect.y + rect.height - 9, width: rect.width - 6, height: 5 }, palette);
  paintWaterRect(world, { x: rect.x + 12, y: rect.y + 11, width: 8, height: 4 }, palette);
  paintWaterRect(world, { x: rect.x + rect.width - 22, y: rect.y + rect.height - 15, width: 10, height: 4 }, palette);
  paintTravelLane(world, rect.x, routeY - 2, rect.width, 5, palette, "Floor", "Floor_darker_surface");

  for (let x = rect.x + 9; x < rect.x + rect.width - 8; x += 14) {
    stampWallBlock(world, x, rect.y + 4, 2, 2, palette.wall);
    stampWallBlock(world, x, rect.y + rect.height - 6, 2, 2, palette.wall);
    placeTorchStack(world, x + 1, rect.y + 2, rect.y + rect.height - 3, palette);
  }

  paintRoomOpening(world, rect.x, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
  paintRoomOpening(world, rect.x + rect.width - 3, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
}

function paintCisternRing(world, rect, palette, routeY) {
  paintRoomShell(world, rect, "Floor2_pool", palette.floorPool, "Floor2_darker_surface", palette.floorPoolDark, palette, 2);
  const basin = { x: rect.x + 12, y: rect.y + 5, width: rect.width - 24, height: rect.height - 10 };
  paintWaterRect(world, basin, palette);
  paintTravelLane(world, rect.x, routeY - 2, rect.width, 5, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + 8, rect.y + 5, rect.width - 16, 4, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + 8, rect.y + rect.height - 9, rect.width - 16, 4, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + 8, rect.y + 8, 4, rect.height - 16, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + rect.width - 12, rect.y + 8, 4, rect.height - 16, palette, "Floor", "Floor_darker_surface");

  stampWallBlock(world, basin.x - 3, basin.y - 1, 2, 2, palette.wall);
  stampWallBlock(world, basin.x + basin.width + 1, basin.y - 1, 2, 2, palette.wall);
  stampWallBlock(world, basin.x - 3, basin.y + basin.height - 1, 2, 2, palette.wall);
  stampWallBlock(world, basin.x + basin.width + 1, basin.y + basin.height - 1, 2, 2, palette.wall);

  placeTorchStack(world, rect.x + 8, rect.y + 2, rect.y + rect.height - 3, palette);
  placeTorchStack(world, rect.x + rect.width - 9, rect.y + 2, rect.y + rect.height - 3, palette);

  paintRoomOpening(world, rect.x, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
  paintRoomOpening(world, rect.x + rect.width - 3, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
}

function paintBrokenCauseway(world, rect, palette, routeY) {
  paintRoomShell(world, rect, "Floor2_pool", palette.floorPool, "Floor2_darker_surface", palette.floorPoolDark, palette, 2);
  paintWaterRect(world, { x: rect.x + 3, y: rect.y + 3, width: rect.width - 6, height: rect.height - 6 }, palette);

  const nodes = [];
  const yPattern = [routeY - 2, routeY - 6, routeY + 2, routeY - 5, routeY + 1];
  for (let x = rect.x + 2, index = 0; x < rect.x + rect.width - 12; x += 15, index += 1) {
    nodes.push({ x, y: yPattern[index % yPattern.length], width: 10, height: 5 });
  }
  nodes.push({ x: rect.x + rect.width - 12, y: routeY - 2, width: 10, height: 5 });
  paintNodePath(world, nodes, palette);

  for (let x = rect.x + 10; x < rect.x + rect.width - 10; x += 18) {
    placeTorchStack(world, x, rect.y + 2, rect.y + rect.height - 3, palette);
  }

  paintWaterRect(world, { x: rect.x + 15, y: rect.y + 5, width: 8, height: 4 }, palette);
  paintWaterRect(world, { x: rect.x + 46, y: rect.y + rect.height - 10, width: 9, height: 4 }, palette);
  if (palette.trapA) {
    setTile(world, "traps", rect.x + 25, rect.y + 4, palette.trapA);
    setTile(world, "traps", rect.x + 60, rect.y + rect.height - 5, palette.trapB || palette.trapA);
  }

  paintRoomOpening(world, rect.x, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
  paintRoomOpening(world, rect.x + rect.width - 3, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
}

function paintSunkenReservoir(world, rect, palette, routeY) {
  paintRoomShell(world, rect, "Floor", palette.floor, "Floor_darker_surface", palette.floorDark, palette, 2);
  paintWaterRect(world, { x: rect.x + 9, y: rect.y + 4, width: rect.width - 18, height: 6 }, palette);
  paintWaterRect(world, { x: rect.x + 7, y: rect.y + rect.height - 10, width: rect.width - 14, height: 6 }, palette);
  paintWaterRect(world, { x: rect.x + 18, y: routeY + 4, width: 12, height: 6 }, palette);
  paintWaterRect(world, { x: rect.x + rect.width - 28, y: routeY - 10, width: 12, height: 18 }, palette);
  paintTravelLane(world, rect.x, routeY - 2, rect.width, 5, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + 10, rect.y + 11, 11, 4, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + rect.width - 22, rect.y + rect.height - 15, 12, 4, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + 20, rect.y + 10, 4, rect.height - 20, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, rect.x + rect.width - 24, rect.y + 10, 4, rect.height - 20, palette, "Floor", "Floor_darker_surface");

  for (let y = rect.y + 9; y < rect.y + rect.height - 10; y += 9) {
    stampWallBlock(world, rect.x + 12, y, 2, 2, palette.wall);
    stampWallBlock(world, rect.x + rect.width - 15, y + 2, 2, 2, palette.wall);
  }

  placeTorchStack(world, rect.x + 8, rect.y + 2, rect.y + rect.height - 3, palette);
  placeTorchStack(world, rect.x + rect.width - 9, rect.y + 2, rect.y + rect.height - 3, palette);

  paintRoomOpening(world, rect.x, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
  paintRoomOpening(world, rect.x + rect.width - 3, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
}

function paintBossArena(world, rect, palette, routeY) {
  paintRoomShell(world, rect, "Floor2_pool", palette.floorPool, "Floor2_darker_surface", palette.floorPoolDark, palette, 2);
  paintWaterRect(world, { x: rect.x + 4, y: rect.y + 4, width: rect.width - 8, height: rect.height - 8 }, palette);
  paintTravelLane(world, rect.x, routeY - 2, 20, 5, palette, "Floor", "Floor_darker_surface");

  const platform = { x: rect.x + 18, y: rect.y + 8, width: rect.width - 30, height: rect.height - 16 };
  fillRect(world, "Floor", platform.x, platform.y, platform.width, platform.height, palette.floor);
  fillChecker(world, platform.x, platform.y, platform.width, platform.height, palette.floorDark, ["Floor_darker_surface"]);

  const dais = { x: rect.x + rect.width - 16, y: rect.y + 10, width: 10, height: rect.height - 20 };
  fillRect(world, "Floor", dais.x, dais.y, dais.width, dais.height, palette.floorPoolDark);
  fillChecker(world, dais.x, dais.y, dais.width, dais.height, palette.floorDark, ["Floor_darker_surface"]);
  paintWallFrame(world, { x: dais.x - 1, y: dais.y - 1, width: dais.width + 2, height: dais.height + 2 }, palette.wall, 1);

  paintTravelLane(world, rect.x + 18, routeY - 2, 10, 5, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, platform.x + 10, platform.y + 5, platform.width - 20, 4, palette, "Floor", "Floor_darker_surface");
  paintTravelLane(world, platform.x + 10, platform.y + platform.height - 9, platform.width - 20, 4, palette, "Floor", "Floor_darker_surface");

  for (let x = platform.x + 8; x < platform.x + platform.width - 8; x += 10) {
    setTile(world, "traps", x, platform.y + 3, palette.trapA);
    setTile(world, "traps", x, platform.y + platform.height - 4, palette.trapB || palette.trapA);
  }

  placeTorchStack(world, rect.x + 10, rect.y + 2, rect.y + rect.height - 3, palette);
  placeTorchStack(world, rect.x + rect.width - 10, rect.y + 2, rect.y + rect.height - 3, palette);
  placeTorchStack(world, platform.x + 6, platform.y + 2, platform.y + platform.height - 2, palette);
  paintRoomOpening(world, rect.x, routeY - 2, 4, 6, palette, "Floor", "Floor_darker_surface");
}

function paintWallFrame(world, rect, wallGid, thickness) {
  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const onFrame =
        x < rect.x + thickness ||
        x >= rect.x + rect.width - thickness ||
        y < rect.y + thickness ||
        y >= rect.y + rect.height - thickness;
      if (onFrame) setTile(world, "Walls", x, y, wallGid);
    }
  }
}

function paintWaterRect(world, rect, palette) {
  fillRect(world, "water_floor3", rect.x, rect.y, rect.width, rect.height, palette.water);
  clearRect(world, "water_detailization", rect.x, rect.y, rect.width, rect.height);
  clearRect(world, "water_detailization2", rect.x, rect.y, rect.width, rect.height);
  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      if ((x + y) % 2 === 0) {
        setTile(world, "water_detailization", x, y, palette.shimmerA);
      } else if (palette.shimmerB) {
        setTile(world, "water_detailization2", x, y, palette.shimmerB);
      }
    }
  }
}

function placeTorchStack(world, x, topY, bottomY, palette) {
  if (!palette.lightA) return;
  setTile(world, "Lights", x, topY, palette.lightA);
  setTile(world, "Lights", x, bottomY, palette.lightB || palette.lightA);
}

function stampWallBlock(world, x, y, width, height, wallGid) {
  fillRect(world, "Walls", x, y, width, height, wallGid);
}

function paintTravelLane(world, x, y, width, height, palette, floorLayer, accentLayer) {
  eraseLayers(world, CLEAR_LAYERS_FOR_WALK, x, y, width, height);
  fillRect(world, floorLayer, x, y, width, height, palette.floor);
  fillChecker(world, x, y, width, height, palette.floorDark, [accentLayer]);
}

function paintRoomOpening(world, x, y, width, height, palette, floorLayer, accentLayer) {
  eraseLayers(world, CLEAR_LAYERS_FOR_WALK, x, y, width, height);
  fillRect(world, floorLayer, x, y, width, height, palette.floor);
  fillChecker(world, x, y, width, height, palette.floorDark, [accentLayer]);
}

function paintNodePath(world, nodes, palette) {
  nodes.forEach((node) => {
    paintTravelLane(world, node.x, node.y, node.width, node.height, palette, "Floor", "Floor_darker_surface");
  });

  for (let index = 0; index < nodes.length - 1; index += 1) {
    const current = nodes[index];
    const next = nodes[index + 1];
    const currentCenterY = current.y + Math.floor(current.height / 2) - 1;
    const nextCenterY = next.y + Math.floor(next.height / 2) - 1;
    const startX = current.x + current.width - 1;
    const width = next.x - startX + 2;
    const topY = Math.min(currentCenterY, nextCenterY);
    const height = Math.abs(nextCenterY - currentCenterY) + 3;
    paintTravelLane(world, startX, topY, width, height, palette, "Floor", "Floor_darker_surface");
  }
}

function buildMobPortals(gateRect, cisternRect, bridgeRect, reservoirRect, bossRect) {
  return [
    { x: gateRect.x + 20, y: gateRect.y + 6, size: 1.08 },
    { x: gateRect.x + 42, y: gateRect.y + gateRect.height - 7, size: 1.18 },
    { x: cisternRect.x + 24, y: cisternRect.y + cisternRect.height - 7, size: 1.2 },
    { x: bridgeRect.x + 54, y: bridgeRect.y + 6, size: 1.12 },
    { x: reservoirRect.x + 22, y: reservoirRect.y + 6, size: 1.24 },
    { x: reservoirRect.x + 58, y: reservoirRect.y + reservoirRect.height - 8, size: 1.3 },
    { x: bossRect.x + bossRect.width - 18, y: bossRect.y + 8, size: 1.36 }
  ];
}

function fillRect(world, layerName, x, y, width, height, gid) {
  const target = world.layers[layerName];
  if (!target || !gid) return;
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      if (px < 0 || py < 0 || px >= world.width || py >= world.height) continue;
      target[px + py * world.width] = gid >>> 0;
    }
  }
}

function fillChecker(world, x, y, width, height, gid, layerNames) {
  if (!gid) return;
  layerNames.forEach((layerName) => clearRect(world, layerName, x, y, width, height));
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      if ((px + py) % 3 === 0 || ((px * 2 + py) % 7 === 0)) {
        layerNames.forEach((layerName) => setTile(world, layerName, px, py, gid));
      }
    }
  }
}

function clearRect(world, layerName, x, y, width, height) {
  const target = world.layers[layerName];
  if (!target) return;
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      if (px < 0 || py < 0 || px >= world.width || py >= world.height) continue;
      target[px + py * world.width] = 0;
    }
  }
}

function eraseLayers(world, layerNames, x, y, width, height) {
  layerNames.forEach((layerName) => clearRect(world, layerName, x, y, width, height));
}

function setTile(world, layerName, x, y, gid) {
  const target = world.layers[layerName];
  if (!target || !gid) return;
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return;
  target[x + y * world.width] = gid >>> 0;
}

function buildWalkableMask(world) {
  const mask = new Uint8Array(world.width * world.height);
  const walls = world.layers.Walls;
  const water = world.layers.water_floor3;

  for (let index = 0; index < mask.length; index += 1) {
    const hasFloor = FLOOR_LAYERS.some((name) => (world.layers[name]?.[index] ?? 0) !== 0);
    const blocked = (walls?.[index] ?? 0) !== 0 || (water?.[index] ?? 0) !== 0;
    mask[index] = hasFloor && !blocked ? 1 : 0;
  }

  return mask;
}

function resetPlayer() {
  if (!state.world || !state.spawnPoint) return;
  state.player.x = (state.spawnPoint.x + 0.5) * sourceTileSize();
  state.player.y = (state.spawnPoint.y + 0.5) * sourceTileSize();
  state.player.facing = 1;
  state.player.animation = "idle";
  state.player.frameIndex = 0;
  state.player.frameTime = 0;
}

function findSpawnTile(world, entryRect, routeY) {
  for (let y = routeY - 2; y <= routeY + 2; y += 1) {
    for (let x = entryRect.x + 5; x < entryRect.x + entryRect.width - 8; x += 1) {
      if (isWalkableTile(world, x, y) && isWalkableTile(world, x + 1, y) && isWalkableTile(world, x, y + 1)) {
        return { x, y };
      }
    }
  }
  return { x: entryRect.x + 6, y: routeY };
}

function sourceTileSize() {
  return state.source.tileWidth * TILE_SCALE;
}

function isWalkableTile(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  return world.walkable[x + y * world.width] === 1;
}

function update(dt) {
  if (!state.ready) return;
  state.timeMs += dt * 1000;
  updatePlayer(dt);
  updateCamera(dt);
  updateHud();
}

function updatePlayer(dt) {
  let moveX = 0;
  let moveY = 0;
  if (INPUT.left) moveX -= 1;
  if (INPUT.right) moveX += 1;
  if (INPUT.up) moveY -= 1;
  if (INPUT.down) moveY += 1;

  const moving = moveX !== 0 || moveY !== 0;
  if (moving) {
    const length = Math.hypot(moveX, moveY) || 1;
    moveX /= length;
    moveY /= length;
  }

  const speed = state.player.speed * (INPUT.dash ? state.player.dashMultiplier : 1);
  movePlayerAxis("x", moveX * speed * dt);
  movePlayerAxis("y", moveY * speed * dt);

  if (moveX !== 0) {
    state.player.facing = moveX > 0 ? 1 : -1;
  }

  state.player.animation = moving ? "run" : "idle";
  const config = state.hallokinAnimations[state.player.animation];
  state.player.frameTime += dt;
  const advanceEvery = 1 / config.fps;
  while (state.player.frameTime >= advanceEvery) {
    state.player.frameTime -= advanceEvery;
    state.player.frameIndex = (state.player.frameIndex + 1) % config.frames;
  }
}

function movePlayerAxis(axis, amount) {
  if (!amount) return;
  let remaining = amount;
  const step = Math.sign(amount) * PLAYER_STEP;

  while (Math.abs(remaining) > 0.001) {
    const delta = Math.abs(remaining) > PLAYER_STEP ? step : remaining;
    const next = state.player[axis] + delta;
    const testX = axis === "x" ? next : state.player.x;
    const testY = axis === "y" ? next : state.player.y;
    if (canOccupy(testX, testY)) {
      state.player[axis] = next;
      remaining -= delta;
    } else {
      break;
    }
  }
}

function canOccupy(x, y) {
  return COLLISION_POINTS.every(([offsetX, offsetY]) => canStandAtPoint(x + offsetX, y + offsetY));
}

function canStandAtPoint(x, y) {
  const tileSize = sourceTileSize();
  const tileX = Math.floor(x / tileSize);
  const tileY = Math.floor(y / tileSize);
  return isWalkableTile(state.world, tileX, tileY);
}

function updateCamera(dt) {
  const worldPixelWidth = state.world.width * sourceTileSize();
  const worldPixelHeight = state.world.height * sourceTileSize();
  const targetX = clamp(state.player.x - canvas.width * 0.42, 0, Math.max(0, worldPixelWidth - canvas.width));
  const targetY = clamp(state.player.y - canvas.height * 0.52, 0, Math.max(0, worldPixelHeight - canvas.height));
  const blend = Math.min(1, dt * 7);
  state.camera.x += (targetX - state.camera.x) * blend;
  state.camera.y += (targetY - state.camera.y) * blend;
}

function updateHud() {
  const tileSize = sourceTileSize();
  const tileX = Math.floor(state.player.x / tileSize);
  const tileY = Math.floor(state.player.y / tileSize);
  const activeSection = state.sections.find((section) => tileX >= section.x && tileX < section.x + section.width)
    ?? state.sections[state.sections.length - 1];
  const worldPixelWidth = state.world.width * tileSize;
  const progress = clamp((state.player.x - (state.spawnPoint.x * tileSize)) / (worldPixelWidth - state.spawnPoint.x * tileSize), 0, 1);

  zoneLabel.textContent = activeSection.name;
  positionLabel.textContent = `${tileX}, ${tileY}`;
  progressFill.style.width = `${(progress * 100).toFixed(1)}%`;
  progressCopy.textContent = activeSection.copy;
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  drawMapLayers([
    "water_floor3",
    "walls_under_water",
    "water_detailization2",
    "water_detailization",
    "Floor2_pool",
    "Floor2_darker_surface",
    "Floor",
    "Floor_darker_surface",
    "Objects_under_wall",
    "traps"
  ]);
  drawBossSigil();
  drawMobPortals();
  drawPlayerShadow();
  drawPlayer();
  drawMapLayers(["Walls", "Windows", "Lights", "Objects", "Objects2"]);
  drawAtmosphere();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#07111d");
  gradient.addColorStop(0.45, "#0b1724");
  gradient.addColorStop(1, "#050a11");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(112, 205, 255, 0.08)";
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 215) - state.camera.x * 0.18) % (canvas.width + 180);
    const y = 44 + i * 88;
    ctx.fillRect(x - 40, y, 120, 2);
  }

  ctx.fillStyle = "rgba(255, 210, 145, 0.06)";
  for (let i = 0; i < 5; i += 1) {
    const x = ((i * 310) - state.camera.x * 0.1) % (canvas.width + 220);
    const y = 120 + i * 128;
    ctx.fillRect(x, y, 70, 1);
  }
}

function drawMapLayers(layerNames) {
  const tileSize = sourceTileSize();
  const startX = Math.max(0, Math.floor(state.camera.x / tileSize) - 1);
  const endX = Math.min(state.world.width, Math.ceil((state.camera.x + canvas.width) / tileSize) + 1);
  const startY = Math.max(0, Math.floor(state.camera.y / tileSize) - 1);
  const endY = Math.min(state.world.height, Math.ceil((state.camera.y + canvas.height) / tileSize) + 1);

  layerNames.forEach((name) => {
    const layer = state.world.layers[name];
    if (!layer) return;

    for (let y = startY; y < endY; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const raw = layer[x + y * state.world.width] >>> 0;
        if (!raw) continue;
        drawTile(raw, x * tileSize - state.camera.x, y * tileSize - state.camera.y, tileSize);
      }
    }
  });
}

function drawTile(rawGid, dx, dy, tileSize) {
  let resolvedRaw = rawGid >>> 0;
  const flags = resolvedRaw & ~MASK_GID;
  const baseGid = resolvedRaw & MASK_GID;
  const animatedGid = resolveAnimatedGid(baseGid);
  resolvedRaw = (animatedGid | flags) >>> 0;
  const gid = resolvedRaw & MASK_GID;
  const tileset = getTilesetForGid(gid);
  if (!tileset) return;

  const localId = gid - tileset.firstgid;
  const sx = (localId % tileset.columns) * tileset.tilewidth;
  const sy = Math.floor(localId / tileset.columns) * tileset.tileheight;
  const h = Boolean(resolvedRaw & FLIP_H);
  const v = Boolean(resolvedRaw & FLIP_V);
  const d = Boolean(resolvedRaw & FLIP_D);

  ctx.save();
  ctx.translate(dx + tileSize / 2, dy + tileSize / 2);
  applyTiledFlipTransform(h, v, d);
  ctx.drawImage(
    tileset.image,
    sx,
    sy,
    tileset.tilewidth,
    tileset.tileheight,
    -tileSize / 2,
    -tileSize / 2,
    tileSize,
    tileSize
  );
  ctx.restore();
}

function resolveAnimatedGid(gid) {
  for (let index = state.tilesets.length - 1; index >= 0; index -= 1) {
    const tileset = state.tilesets[index];
    const animation = tileset.animationsByGid.get(gid);
    if (!animation) continue;

    const step = state.timeMs % animation.totalDuration;
    let elapsed = 0;
    for (const frame of animation.frames) {
      elapsed += frame.duration;
      if (step < elapsed) return frame.gid;
    }
  }
  return gid;
}

function getTilesetForGid(gid) {
  for (let index = state.tilesets.length - 1; index >= 0; index -= 1) {
    if (gid >= state.tilesets[index].firstgid) return state.tilesets[index];
  }
  return null;
}

function applyTiledFlipTransform(h, v, d) {
  if (d) {
    if (h && v) {
      ctx.rotate(Math.PI / 2);
      ctx.scale(-1, 1);
    } else if (h) {
      ctx.rotate(Math.PI / 2);
    } else if (v) {
      ctx.rotate(-Math.PI / 2);
    } else {
      ctx.rotate(Math.PI / 2);
      ctx.scale(1, -1);
    }
  } else {
    ctx.scale(h ? -1 : 1, v ? -1 : 1);
  }
}

function drawBossSigil() {
  const tileSize = sourceTileSize();
  const centerX = (state.bossRect.x + state.bossRect.width * 0.72) * tileSize - state.camera.x;
  const centerY = (state.bossRect.y + state.bossRect.height * 0.5) * tileSize - state.camera.y;
  const pulse = 1 + Math.sin(state.timeMs * 0.004) * 0.08;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = "rgba(106, 227, 255, 0.38)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(251, 191, 102, 0.22)";
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI * 2 * i) / 10 + state.timeMs * 0.0008;
    const x = Math.cos(angle) * 82;
    const y = Math.sin(angle) * 82;
    ctx.fillStyle = i % 2 === 0 ? "rgba(129, 220, 255, 0.5)" : "rgba(255, 141, 161, 0.28)";
    ctx.fillRect(x - 4, y - 4, 8, 8);
  }
  ctx.restore();
}

function drawMobPortals() {
  const tileSize = sourceTileSize();
  state.mobPortals.forEach((portal, index) => {
    const screenX = (portal.x + 0.5) * tileSize - state.camera.x;
    const screenY = (portal.y + 0.5) * tileSize - state.camera.y;
    const pulse = 1 + Math.sin(state.timeMs * 0.006 + index * 1.14) * 0.16;
    const radius = 18 * portal.size * pulse;

    ctx.fillStyle = "rgba(255, 109, 141, 0.18)";
    ctx.beginPath();
    ctx.arc(screenX, screenY, radius + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 164, 184, 0.42)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawPlayerShadow() {
  const screenX = state.player.x - state.camera.x;
  const screenY = state.player.y - state.camera.y;
  ctx.fillStyle = "rgba(6, 10, 16, 0.42)";
  ctx.beginPath();
  ctx.ellipse(screenX, screenY + 26, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer() {
  const config = state.hallokinAnimations[state.player.animation];
  const frameIndex = state.player.frameIndex % config.frames;
  const trim = config.trimFrames[frameIndex];
  const scale = PLAYER_DRAW_HEIGHT / trim.height;
  const drawWidth = trim.width * scale;
  const drawHeight = trim.height * scale;
  const screenX = state.player.x - state.camera.x;
  const screenY = state.player.y - state.camera.y - 8;

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(state.player.facing, 1);
  ctx.drawImage(
    config.image,
    frameIndex * config.frameWidth + trim.x,
    trim.y,
    trim.width,
    trim.height,
    -drawWidth / 2,
    -drawHeight + 20,
    drawWidth,
    drawHeight
  );
  ctx.restore();
}

function drawAtmosphere() {
  const step = 0.14;
  for (let index = 0; index < 24; index += 1) {
    const wave = Math.sin(state.timeMs * 0.001 + index) * 8;
    const x = ((index * 87) - state.camera.x * step) % (canvas.width + 120);
    const y = 74 + ((index * 39) % (canvas.height - 120)) + wave;
    ctx.fillStyle = index % 3 === 0 ? "rgba(121, 212, 255, 0.12)" : "rgba(255, 190, 120, 0.08)";
    ctx.fillRect(x, y, 3, 3);
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
