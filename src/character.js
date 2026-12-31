import { drawHairBack, drawHairFront } from './hair.js';
import { drawCityAccessory } from './city-accessories.js';
import { drawEveryday } from './city-everyday-art.js';
import { CITY_OUTFIT_BY_ID } from './city-outfits.js';
import { drawCityHeadwear } from './city-headwear.js';
import { drawCostumeBack, drawCostume } from './city-costume-art.js';
import { drawPickaxe } from './pickaxe-art.js';
import { APPEARANCE, ARMOR, CAPTAINS_CUTLASS, CHARACTER_BODIES, COBALT_SPEAR, COPPER_SPEAR, FEET_GEAR, SNORKELS, SPEAR } from './content.js';
import { FLAIL_HANDLE, flailReach, flailSpin, PLAYER_SWING_ARC_SCALE, characterTilt, frontShoulder, meleePose, pickaxePose } from './gameplay/melee.js';
import { CRAWL_HEIGHT } from './gameplay/player.js';
import { ITEMS } from './inventory.js';
import { SPELLS } from './spells.js';
import { TILE, clamp } from './world/generation.js';

const eye = '#35303d';
const sole = '#554851';
const boot = '#8b6353';
const bootLight = '#b78a69';
const turn = 2 * Math.PI;

function walkFoot(phase, weight, restX, direction) {
  const stance = 0.55;
  const reach = 6;
  const swing = clamp((phase - stance) / (1 - stance), 0, 1);
  const travel = phase < stance
    ? reach * (1 - 2 * phase / stance)
    : reach * (2 * swing * swing * (3 - 2 * swing) - 1);
  const lift = Math.sin(swing * Math.PI) ** 1.4 * weight;
  return [
    restX + (travel * direction - restX) * weight,
    22 - Math.round(2.5 * lift),
    (0.8 + 1.8 * lift) * weight,
  ];
}

function swimFoot(phase, effort, far) {
  const stroke = Math.sin(phase) * effort;
  return [
    (far ? -6 : -4) - 2.2 * stroke,
    (far ? 21 : 22) + 1.8 * Math.cos(phase) * effort,
    0.7 + 1.6 * Math.max(0, -stroke),
  ];
}

function climbStep(y, restY, rung, cycle) {
  // Hold a rung for half the cycle, then reach for the next one. Using the
  // player's position keeps the same contacts when pausing or reversing.
  const phase = (y + restY - rung) / cycle;
  const step = Math.floor(phase);
  const reach = clamp((phase - step - .5) * 2, 0, 1);
  return [rung + (step + reach * reach * (3 - 2 * reach)) * cycle - y,
    Math.sin(reach * Math.PI)];
}

export function createCharacterRenderer(ctx) {
  function rect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  }

  function silkDrape(id, silk, lift) {
    if (id === 2) {
      // Two narrow sash tails trail from the hip.
      rect(-7, 15, 6, 2, silk.wet);
      rect(-9 - lift, 16, 5 + lift, 2, silk.base);
      rect(-10 - lift, 16, 2, 1, silk.trim);
      rect(-7 - lift, 18, 3 + lift, 2, silk.trim);
      rect(-8 - lift, 19, 2, 2, silk.light);
      return;
    }
    const edge = -9 - lift;
    const hem = (id === 1 ? 20 : 18) - Math.round(lift / 2);
    rect(-6, 10, 5, hem - 10, silk.wet);
    rect(-7, 11, 3, hem - 11, silk.light);
    rect(edge + 1, 13, -4 - edge, hem - 12, silk.base);
    rect(edge, 15, 2, hem - 14, silk.wet);
    rect(edge, hem, -3 - edge, 1, silk.trim);
    if (id === 4) {
      rect(edge, 12, 4, 1, silk.trim);
      rect(edge - 1, 13, 2, 4, silk.light);
      rect(edge - 2, 16, 2, 4, silk.wet);
      rect(edge - 2, 19, 2, 2, silk.trim);
      rect(edge + 2, 14, 2, 2, silk.trim);
    } else if (id === 1) {
      rect(edge + 2, 15, 1, hem - 15, silk.light);
      rect(edge + 1, hem - 2, 2, 1, silk.trim);
      rect(-6, hem + 1, 2, 1, silk.light);
    } else {
      rect(edge + 1, 14, 3, 1, silk.trim);
      rect(edge + 2, 13, 1, 3, silk.trim);
      rect(edge + 4, 16, 1, 1, silk.trim);
      rect(edge + 1, hem + 1, 1, 1, silk.light);
    }
  }

  function pixelLine(from, to, width, color) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const steps = Math.ceil(Math.max(1, Math.abs(dx), Math.abs(dy)));
    const offset = Math.floor(width / 2);
    for (let i = 0; i <= steps; i++) {
      rect(from[0] + i * dx / steps - offset, from[1] + i * dy / steps - offset, width, width, color);
    }
  }

  function leg(hip, foot, pants, far, swimming, feetGear, bareSkin) {
    const [x, y, bend = 0] = foot;
    const ankle = [x, y - 1];
    let knee = [Math.round((hip[0] + x) / 2) + 1, Math.min(19, y - 2)];
    if (bend) {
      const dx = x - hip[0];
      const dy = ankle[1] - hip[1];
      const offset = bend / Math.hypot(dx, dy);
      knee = [hip[0] + dx / 2 + dy * offset, hip[1] + dy / 2 - dx * offset];
    }
    const back = bareSkin?.shade ?? pants.back;
    const front = bareSkin?.face ?? pants.front;
    const light = bareSkin?.arm ?? pants.light;
    pixelLine(hip, knee, 3, back);
    pixelLine(knee, ankle, 3, back);
    const trimWidth = far ? 1 : 2;
    pixelLine(hip, knee, trimWidth, far ? front : light);
    pixelLine(knee, ankle, trimWidth, front);
    if (feetGear) {
      const [finShade, finMain, finLight] = feetGear.colors;
      if (swimming) {
        rect(x - 8, y - 2, 3, 3, finShade);
        rect(x - 6, y - 1, 8, 2, finShade);
        rect(x - 7, y - 1, 7, 1, far ? finShade : finMain);
        if (!far) rect(x - 7, y - 1, 3, 1, finLight);
      } else {
        rect(x - 2, y - 1, far ? 6 : 8, 2, finShade);
        rect(x - 1, y - 1, far ? 4 : 6, 1, far ? finShade : finMain);
        if (!far) rect(x + 3, y - 1, 2, 1, finLight);
      }
      return;
    }
    const bootLeft = x - (swimming ? 3 : 2);
    if (pants.shoes) {
      rect(bootLeft, y - 1, far ? 4 : 5, 2, pants.shoes.wet);
      rect(bootLeft + 1, y - 1, far ? 2 : 4, 1, far ? pants.shoes.base : pants.shoes.light);
      if (!far) rect(bootLeft + 2, y - 2, 2, 1, pants.shoes.trim);
      return;
    }
    rect(bootLeft, y - 1, far ? 4 : 5, 2, sole);
    rect(bootLeft + 1, y - 1, far ? 2 : 4, 1, far ? '#625051' : boot);
    if (!far) rect(x + (swimming ? -2 : 1), y - 1, 1, 1, bootLight);
  }

  function drawTome(x, y, spellId) {
    const spell = SPELLS[spellId];
    if (!spell) return;
    // The two leaves form a shallow V in three-quarter view. The gutter
    // slopes toward the reader and ends at the hand supporting the spine.
    const ink = '#302b32';
    const paper = '#f5e4bb';
    const shade = '#d3b78a';
    const edge = '#ab8b66';
    const at = (dx, dy, w, h, color) => rect(x + dx, y + dy, w, h, color);
    const rows = (top, spans, color) => spans.forEach(([left, right], i) =>
      at(left, top + i, right - left + 1, 1, color));

    // Leather boards, with an exposed lower lip and rounded corners.
    rows(-10, [[2,4],[1,6],[0,10],[-1,11],[-1,10],[-2,10],[-2,9],[-3,8],[-3,7],[-2,7],[-1,6],[0,5],[1,4]], ink);
    rows(-9, [[2,4],[1,9],[0,10],[0,9],[-1,9],[-1,8],[-2,7],[-2,6],[-1,6],[0,5],[1,4]], spell.cover);

    // Layered parchment edges, slightly inset from the leather.
    rows(-9, [[2,3],[1,4],[1,4],[0,3],[0,3],[-1,2],[-1,1],[-2,0],[-1,0]], edge);
    rows(-8, [[7,9],[6,10],[5,9],[5,9],[4,8],[3,7],[3,6],[2,6],[2,5]], edge);
    rows(-9, [[2,3],[1,4],[1,4],[0,3],[0,3],[-1,2],[-1,1],[-1,0]], shade);
    rows(-8, [[7,9],[6,10],[5,9],[5,9],[4,8],[3,7],[3,6],[2,5]], shade);

    // Far leaf and broad near leaf, each with a separate page face.
    rows(-8, [[2,3],[1,4],[1,3],[0,3],[0,2],[-1,1],[-1,0]], '#e9d5ac');
    rows(-7, [[7,9],[6,9],[6,8],[5,8],[4,7],[4,6],[3,5]], paper);
    at(2,-8,2,1,paper);
    at(7,-7,3,1,'#fff0cf');

    // The crease is recessed rather than painted over a single flat page.
    for (const [gx,gy] of [[5,-8],[5,-7],[4,-6],[4,-5],[3,-4],[2,-3],[2,-2],[1,-1],[1,0]]) {
      at(gx,gy,1,1,'#80664f');
    }

    // Fine ink lines follow the page angle. Distinct miniature spell seals
    // remain legible at the native pixel resolution.
    at(2,-7,2,1,'#9c8062');
    at(1,-5,2,1,'#9c8062');
    at(0,-3,2,1,'#b79a76');
    if (spellId === 'firebolt') {
      at(8,-6,1,1,spell.color);
      at(7,-5,2,1,spell.cover);
      at(6,-4,2,1,spell.color);
    } else if (spellId === 'frost-lance') {
      at(8,-6,1,1,spell.cover);
      at(7,-5,2,1,spell.color);
      at(6,-4,1,1,spell.cover);
    } else if (spellId === 'storm-arc') {
      at(8,-6,1,1,spell.color); at(7,-5,2,1,spell.color); at(6,-4,1,1,spell.cover);
    } else if (spellId === 'tidal-pulse') {
      at(7,-6,2,1,spell.color); at(6,-5,3,1,spell.cover); at(7,-4,2,1,spell.color);
    } else {
      at(8,-6,1,1,spell.cover);
      at(7,-5,2,1,spell.cover);
      at(7,-4,1,1,spell.color);
    }
    at(4,-2,2,1,'#9c8062');
    // Gilt corner and a small bookmark hanging from the fore-edge.
    at(10,-7,1,1,'#d8b578');
    at(5,0,1,2,spell.cover);
    at(5,1,1,1,spell.color);
    at(0,1,1,1,'#d8b578');
  }

  function bentArm(shoulder, elbow, hand, skin, shirt, far, ring = false, venom) {
    pixelLine(shoulder, elbow, 3, shirt.wet);
    pixelLine(elbow, hand, 3, shirt.longSleeves ? shirt.wet : skin.shade);
    pixelLine(shoulder, elbow, 2, far ? shirt.wet : shirt.base);
    pixelLine(elbow, hand, 2, shirt.longSleeves ? (far ? shirt.wet : shirt.base) : (far ? skin.shade : skin.face));
    if (!far) {
      rect(elbow[0], elbow[1], 1, 1, shirt.light);
      rect(hand[0], hand[1] - 1, 1, 1, skin.arm);
      rect(hand[0], hand[1], 1, 1, ring ? '#a8f184' : skin.hand);
      venom?.(hand[0], hand[1]);
    }
  }

  function arm(x, y, swing, skin, shirt, far, ring = false, venom) {
    bentArm([x, y], [x + Math.round(swing * 0.4), y + 3],
      [x + swing, y + 5 - Math.floor(Math.abs(swing) / 2)], skin, shirt, far, ring, venom);
  }

  function head(style, hair, skin, x, y, sway, blink, costume, accessory) {
    ctx.save();
    ctx.translate(x, y);
    drawHairBack(rect, style, hair, sway);
    if (style === 'ponytail') {
      rect(-7, 4, 4, 5, hair.shade);
      rect(-8 + sway, 6, 4, 4, hair.shade);
      rect(-7 + sway, 6, 2, 3, hair.base);
      rect(-7 + sway, 6, 1, 2, hair.light);
      rect(-6, 4, 2, 2, '#e8ba79');
    }
    rect(-4, 1, 9, 8, skin.shade);
    rect(-3, 0, 7, 2, style === 'shaved' ? skin.shade : hair.shade);
    rect(-2, 2, 6, 7, skin.shade);
    rect(-1, 3, 5, 5, skin.face);
    rect(4, 5, 2, 2, skin.arm);
    rect(1, 8, 3, 1, skin.face);
    if (blink) rect(2, 5, 2, 1, skin.shade);
    else rect(3, 4, 1, 2, eye);
    rect(-2, 6, 1, 1, skin.hand);
    rect(2, 7, 2, 1, skin.hand);
    if (style !== 'shaved') {
      rect(-4, 1, 8, 3, hair.base);
      rect(-3, 0, 6, 1, hair.shade);
      rect(-3, 1, 4, 1, hair.light);
      rect(0, 2, 2, 1, hair.light);
      rect(-4, 3, 3, 3, hair.shade);
    }
    if (style === 'swept') {
      rect(0, 2, 5, 2, hair.base);
      rect(1, 2, 3, 1, hair.light);
    }
    if (style === 'cropped') rect(-3, 2, 7, 1, hair.light);
    if (style === 'bob') {
      rect(-5, 3, 3, 7, hair.shade);
      rect(-4, 3, 2, 6, hair.base);
      rect(-1, 2, 6, 2, hair.base);
      rect(-4, 4, 1, 3, hair.light);
    }
    if (style === 'shaved') rect(-2, 1, 5, 1, skin.face);
    drawHairFront(rect, style, hair, sway);
    if (costume) drawCityHeadwear(rect, costume, sway);
    if (accessory) drawCityAccessory(rect, accessory, sway, true);
    ctx.restore();
  }

  function chestArmor(x, y, width, armor) {
    const [shade, metal, shine] = armor.colors;
    rect(x, y, width, 4, shade);
    rect(x + 1, y, width - 2, 3, metal);
    rect(x + 2, y, width - 4, 1, shine);
    rect(x + 1, y + 4, width - 2, 2, shade);
    rect(x + 2, y + 4, width - 4, 1, metal);
    if (armor.id === 'cobalt-breastplate') {
      for (const offset of [0, width - 2]) {
        rect(x + offset, y, 2, 2, '#deaa5d');
        rect(x + offset, y, 1, 1, '#ffeb92');
        rect(x + offset, y + 3, 2, 1, shine);
      }
    }
  }

  function chestRelic(x, y, item, time) {
    if (item === 'kraken-heart') {
      const beat = Math.sin(time * 4) > .75;
      rect(x - 2, y, 2, 2, '#61326d');
      rect(x + 1, y, 2, 2, '#61326d');
      rect(x - 1, y + 1, 3, 2, beat ? '#ef78f8' : '#b952d8');
      rect(x, y + 3, 1, 1, '#793499');
      rect(x - 1, y, 1, 1, '#fbb7fd');
      rect(x, y + 1, 1, 1, beat ? '#fff6ff' : '#ffb4fd');
    } else if (item === 'scarab-brooch') {
      rect(x - 2, y, 5, 2, '#ecc15b');
      rect(x - 1, y, 3, 4, '#217f8b');
      rect(x, y + 1, 1, 2, '#82ede1');
    } else if (item === 'prospectors-brooch') {
      rect(x - 2, y + 1, 5, 2, '#8e512f');
      rect(x - 1, y, 3, 4, '#f6bd56');
      rect(x, y + 1, 1, 2, '#368190');
      rect(x, y + 1, 1, 1, '#bdfff6');
    }
  }

  function divingSnorkel(x, y, snorkel) {
    const [shade, light] = snorkel.colors;
    rect(x - 2, y + 4, 6, 1, shade);
    rect(x + 2, y + 3, 5, 3, '#314650');
    rect(x + 3, y + 4, 3, 1, '#b6e7e2');
    rect(x + 6, y + 1, 3, 7, shade);
    rect(x + 7, y + 1, 1, 6, light);
    rect(x + 6, y, 4, 2, shade);
    rect(x + 7, y, 2, 1, light);
    rect(x + 4, y + 7, 4, 2, shade);
    rect(x + 5, y + 7, 2, 1, light);
  }

  function pickaxeGrip(tier, skin) {
    drawPickaxe(rect, tier);
    rect(5, -1, 3, 3, skin.shade);
    rect(5, -1, 2, 2, skin.arm);
    rect(7, 0, 1, 1, skin.hand);
  }

  function carryPickaxe(x, y, sway, tilt, skin, shirt, tier, swimming, crawling, ring, venom) {
    const shoulder = [x, y];
    const elbow = [x + Math.round(sway * .2), y + 4];
    const hand = [x + 4 + Math.round(sway * .4), y + (crawling ? 3 : 5)];
    pixelLine(shoulder, elbow, 3, shirt.wet);
    pixelLine(shoulder, elbow, 2, shirt.base);
    pixelLine(elbow, hand, 3, shirt.longSleeves ? shirt.wet : skin.shade);
    pixelLine(elbow, hand, 2, shirt.longSleeves ? shirt.base : skin.face);

    ctx.save();
    ctx.translate(hand[0], hand[1]);
    ctx.rotate((swimming || crawling ? -.65 : -.95) + sway * .045 - tilt);
    ctx.translate(-6, 0);
    pickaxeGrip(tier, skin);
    if (ring) rect(7, 0, 1, 1, '#a8f184');
    venom?.(7, 0);
    ctx.restore();
  }

  function miningArm(x, y, targetX, targetY, tilt, phase, skin, shirt, tier, ring, venom) {
    const angle = clamp(Math.atan2(targetY - y, targetX - x), -1.05, 1.15);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pickaxePose(phase, angle, tier, PLAYER_SWING_ARC_SCALE).angle - tilt);
    rect(-2, -2, 6, 4, shirt.wet);
    rect(-1, -1, 4, 3, shirt.base);
    rect(2, -1, 5, 3, shirt.longSleeves ? shirt.base : skin.face);
    if (tier) pickaxeGrip(tier, skin);
    else rect(5, -1, 2, 2, skin.arm);
    if (ring) rect(6, 0, 1, 1, '#a8f184');
    venom?.(6, 0);
    ctx.restore();
  }

  function weaponArm(x, y, weapon, attack, swimming, tilt, skin, shirt, hasArrow, reducedMotion, ring, venom, time) {
    const active = attack?.kind === weapon;
    const melee = active && attack.hitMobs ? meleePose(attack) : null;
    const baseAngle = melee ? melee.angle - tilt
      : active && weapon === 'morningstar' ? Math.atan2(Math.sin(attack.angle), Math.abs(Math.cos(attack.angle))) - tilt
      : active ? clamp(Math.atan2(Math.sin(attack.angle), Math.max(0.15, Math.abs(Math.cos(attack.angle)))), -1.15, 1.15) - tilt
      : (weapon === 'bow' ? 0 : (swimming ? 0.08 : -0.18));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(baseAngle);
    if (melee?.bounds && !reducedMotion && melee.thrust == null) {
      // Trace the cutting edge back along the live swing, inside the mirrored arm transform.
      const [left, , width] = melee.bounds;
      const radius = left + width - 1;
      const sweep = melee.sweep;
      ctx.save();
      for (let i = 1; i <= 15; i++) {
        const a = -sweep * i / 15;
        const dx = Math.cos(a), dy = Math.sin(a);
        ctx.globalAlpha *= .89;
        rect(Math.round(dx * radius), Math.round(dy * radius), 2, 1, '#fff5cb');
        rect(Math.round(dx * (radius - 2)), Math.round(dy * (radius - 2)), 2, 2,
          attack.tier ? '#ffb669' : weapon === CAPTAINS_CUTLASS.id ? '#65ecda' : weapon === 'sunforged-scimitar' ? '#ff9f3e' : '#aadaff');
      }
      ctx.restore();
    }
    rect(-2, -2, 6, 4, shirt.wet);
    rect(-1, -1, 4, 3, shirt.base);
    if (weapon === 'melee' && !attack.tier) {
      rect(2, -1, 5 + melee.thrust, 3, shirt.longSleeves ? shirt.base : skin.face);
      rect(5 + melee.thrust, -2, 2, 4, skin.arm);
      if (ring) rect(6 + melee.thrust, 0, 1, 1, '#a8f184');
      venom?.(6 + melee.thrust, 0);
      ctx.restore();
      return;
    }
    rect(2, -1, 5, 3, shirt.longSleeves ? shirt.base : skin.face);
    if (weapon === 'melee') pickaxeGrip(attack.tier, skin);
    else rect(5, -1, 2, 2, skin.arm);
    const blade = ITEMS[weapon]?.weapon?.blade;
    if (weapon === 'morningstar') {
      const drawBall = (bx, by) => {
        const rx = Math.round(bx);
        const ry = Math.round(by);
        rect(rx - 3, ry - 3, 6, 6, '#4f5866');
        rect(rx - 2, ry - 2, 4, 4, '#7d8999');
        rect(rx - 1, ry - 1, 2, 2, '#bf4844');
        rect(rx - 1, ry - 1, 1, 1, '#ffe2a8');
        rect(rx - 2, ry - 3, 4, 1, '#d2a867');
        rect(rx - 2, ry + 2, 4, 1, '#93613f');
        rect(rx - 1, ry - 4, 2, 1, '#d8e0eb');
        rect(rx - 1, ry + 3, 2, 1, '#d8e0eb');
        rect(rx - 4, ry - 1, 1, 2, '#d8e0eb');
        rect(rx + 3, ry - 1, 1, 2, '#d8e0eb');
      };
      const drawChain = (x0, y0, x1, y1) => {
        const links = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
        for (let i = 1; i < links; i++) {
          const t = i / links;
          rect(Math.round(x0 + (x1 - x0) * t) - 1, Math.round(y0 + (y1 - y0) * t) - 1, 2, 2, i % 2 ? '#8f9cab' : '#5e6875');
        }
      };
      rect(3, -1, FLAIL_HANDLE - 3, 2, '#7a5438');
      rect(FLAIL_HANDLE - 1, -2, 2, 4, '#4f5866');
      if (active && attack.charging) {
        const spin = (attack.elapsed ?? 0) * 16;
        if (!reducedMotion) for (let i = 1; i <= 7; i++) {
          rect(FLAIL_HANDLE - 1 + Math.round(Math.cos(spin - i * .18) * 9), Math.round(Math.sin(spin - i * .18) * 9),
            i < 4 ? 3 : 2, 2, i < 4 ? '#e7f7ffac' : '#93cfff55');
        }
        const offset = flailSpin(attack.elapsed ?? 0);
        drawChain(FLAIL_HANDLE, 0, FLAIL_HANDLE + offset.x, offset.y);
        drawBall(FLAIL_HANDLE + offset.x, offset.y);
      } else if (active && attack.flail) {
        const bx = FLAIL_HANDLE + flailReach(attack.flail);
        drawChain(FLAIL_HANDLE, 0, bx, 0);
        drawBall(bx, 0);
      } else {
        rect(FLAIL_HANDLE + 1, -1, 13 - FLAIL_HANDLE, 2, '#8f9cab');
        drawBall(16, 0);
      }
    } else if (weapon === 'sunforged-scimitar') {
      rect(5, -1, 4, 2, '#723e37');
      rect(7, -3, 2, 6, '#e4a751');
      rect(7, -1, 2, 2, '#ff702f');
      rect(9, -1, 9, 3, '#f39c38');
      rect(10, -2, 9, 2, '#ffdc79');
      rect(15, -3, 5, 1, '#fff9be');
      rect(10, -1, 5, 1, '#fff9be');
    } else if (weapon === CAPTAINS_CUTLASS.id) {
      const [left, top, width, height] = blade;
      rect(5, -1, 4, 2, '#65483f');
      rect(5, 2, 5, 1, '#bd9659');
      rect(8, 3, 2, 1, '#bd9659');
      rect(8, -1, 2, 5, '#d8b872');
      rect(left, top + 2, width - 2, height - 2, '#638188');
      rect(left + 2, top + 1, width - 3, 2, '#a7c4bc');
      rect(left + width - 4, top, 4, 2, '#dce7c9');
      rect(7, -2, 2, 4, '#f2bc62');
      rect(7, -1, 2, 2, '#207d80');
      rect(7, -1, 1, 1, '#b3fff1');
      rect(left + 2, top + 3, width - 6, 1, '#38cabf');
      rect(left + width - 4, top + 2, 2, 1, '#7cf9da');
      const glint = Math.floor(time * 12) % 46;
      if (glint >= 2 && glint < width) rect(left + glint, top + 1, 1, 2, '#f4fff9');
    } else if (blade) {
      const [left, top, width, height] = blade;
      rect(5, -1, 4, 2, '#85604c');
      rect(7, -3, 2, 6, '#d5a467');
      rect(left, top, width - 1, height, '#637985');
      rect(left + 1, top, width - 2, 2, '#dae5dc');
      rect(left + width - 1, -1, 1, 2, '#a2bac0');
    } else if (weapon === SPEAR.id || weapon === COPPER_SPEAR.id || weapon === COBALT_SPEAR.id) {
      const reach = weapon === COBALT_SPEAR.id ? COBALT_SPEAR.reach : 0;
      const [shade, metal, shine] = reach ? ARMOR['cobalt-breastplate'].colors
        : weapon === COPPER_SPEAR.id ? ['#a35646', '#e09b71', '#ffd3a0'] : ['#6e888a', '#b5c6bd', '#d9e1cf'];
      const thrust = melee?.thrust ?? 0;
      rect(-3 + thrust, -1, 18 + reach, 2, '#85604c');
      rect(-1 + thrust, -1, 14 + reach, 1, '#d29c65');
      rect(4 + thrust, -1, 3, 2, '#483d42');
      rect(14 + thrust + reach, -2, 4, 4, shade);
      rect(15 + thrust + reach, -1, 5, 2, metal);
      rect(18 + thrust + reach, -1, 3, 1, shine);
      if (reach) {
        rect(12 + thrust + reach, -2, 2, 4, '#cc9252');
        rect(12 + thrust + reach, -2, 1, 2, '#ffe59b');
        rect(15 + thrust + reach, -1, 2, 1, '#86faff');
        rect(15 + thrust + reach, 0, 2, 1, shade);
      }
      if (melee?.bounds && !reducedMotion) {
        rect(9 + thrust + reach, -3, 10, 1, shine);
        rect(5 + thrust + reach, 2, 8, 1, '#f4d4a5a8');
      }
    } else if (weapon === 'bow') {
      const pull = attack?.charging ? Math.round(attack.drawProgress * 4) : active && !reducedMotion ? Math.round((attack.timer / attack.duration) * 3) : 0;
      rect(5 - pull, -6, 1, 12, '#bed8ba');
      rect(5, -7, 2, 2, '#85604c');
      rect(5, 5, 2, 2, '#85604c');
      rect(7, -6, 2, 12, '#85604c');
      rect(8, -5, 1, 10, '#d29c65');
      rect(7, -1, 2, 3, '#483d42');
      if (hasArrow && (!active || attack?.charging)) {
        rect(5-pull, -1, 8, 1, '#d29c65');
        rect(12-pull, -2, 3, 3, attack?.extra ? '#9affcc' : attack?.drawProgress >= 1 ? '#fff2a7' : '#b5c6bd');
      }
    }
    if (ring) rect(6, 0, 1, 1, '#a8f184');
    venom?.(6, 0);
    ctx.restore();
  }

  return function drawCharacter(player, appearance, { snorkel = null, ring = false, time = 0, miningSwing = null, held = null, attack = null, hasArrow = false, reducedMotion = false, swimming = false } = {}) {
    if (player.downed) {
      // Reuse the complete customized sprite, laid sideways with its back on the ground.
      ctx.save();
      const carried = Boolean(player.downed.carrier);
      ctx.translate(Math.round(player.x - (carried ? player.facing * 4 : 0)),
        Math.round(carried ? player.y + 3 : player.y + player.height - 7));
      ctx.rotate((carried ? -1.31 : -Math.PI / 2) * player.facing);
      drawCharacter({ ...player, downed: null, skillBonuses: null, x: 0, y: -11, height: 23, grounded: true, dx: 0, dy: 0, climb: null, hurt: 0 }, appearance, { snorkel, reducedMotion: true });
      ctx.restore();
      return;
    }
    const gear = SNORKELS[snorkel];
    const crawling = player.height === CRAWL_HEIGHT;
    const climb = !crawling && player.climb;
    const rope = climb?.kind === 'rope';
    const climbCenter = climb ? (climb.tx + .5) * TILE - Math.round(player.x) : 0;
    const speed = Math.abs(player.dx);
    const dancing = (player.dancing ?? 0) > 0 && !reducedMotion;
    const danceBeat = dancing ? Math.sin(time * 9) : 0;
    const danceBob = dancing ? Math.round(-Math.abs(danceBeat) * 2.5) : 0;
    const danceSway = dancing ? Math.round(Math.sin(time * 4.5) * 1.4) : 0;
    const strideWeight = !climb && !reducedMotion && player.grounded && !swimming
      ? clamp((speed - 8) / (crawling ? 32 : 52), 0, 1) : 0;
    const phase = player.walkPhase;
    const angle = phase * turn;
    const targetX = miningSwing ? (miningSwing.tx + 0.5) * TILE - player.x : 0;
    const climbFacing = rope && Math.abs(climbCenter) > 2 ? Math.sign(climbCenter) : player.facing;
    const facing = attack?.facing ?? (Math.sign(attack ? Math.cos(attack.angle) : targetX) || climbFacing);
    const pixelY = Math.round(player.y);
    const gripCenter = climbCenter * facing;
    const shaft = climb?.kind === 'shaft';
    const rungGap = shaft ? 7 : 8;
    const firstRung = shaft ? climb.floor * TILE - 3 : 4;
    const secondRung = firstRung + rungGap;
    const railReach = climb?.kind === 'headframe' ? 9 : shaft ? 6 : 4;
    const tilt = characterTilt(player, swimming, facing);
    const armSwing = dancing ? Math.round(danceBeat * 4) : Math.round(Math.cos(angle + 0.18) * (crawling ? 5 : 3) * strideWeight);
    const kick = swimming && !reducedMotion ? Math.round(Math.sin(time * 10) * (1 + 2 * clamp(speed / 70, 0, 1))) : 0;
    const { shoulder, waist } = CHARACTER_BODIES[appearance.body];
    const skin = APPEARANCE.skin[appearance.skin];
    const hair = APPEARANCE.hairColor[appearance.hairColor];
    const style = APPEARANCE.hair[appearance.hair].id;
    const outfit = CITY_OUTFIT_BY_ID.get(appearance.outfit);
    const costume = outfit?.cut ? outfit : null;
    const silk = outfit && !costume && !outfit.everyday ? outfit : null;
    const shirt = outfit ?? APPEARANCE.shirt[appearance.shirt];
    const pants = outfit?.leggings ?? APPEARANCE.pants[silk?.pants ?? appearance.pants];
    const bareSkin = outfit?.bareLegs ? skin : null;
    const { x: shoulderX, y: shoulderY } = frontShoulder(player, appearance);
    const walkDirection = player.dx * facing < 0 ? -1 : 1;
    const rising = player.dy < -35;
    const feetGear = FEET_GEAR[player.feet] ?? null;
    const swimPhase = time * (feetGear ? 9.5 : 7.5);
    const swimEffort = swimming && !reducedMotion
      ? 0.32 + 0.68 * clamp(Math.hypot(player.dx, player.dy) / 82, 0, 1) : 0;
    const nearFoot = swimming ? swimFoot(swimPhase, swimEffort, false)
      : player.grounded ? walkFoot(phase, strideWeight, 2, walkDirection) : [3, rising ? 19 : 21];
    const farFoot = swimming ? swimFoot(swimPhase + Math.PI, swimEffort, true)
      : player.grounded ? walkFoot((phase + 0.5) % 1, strideWeight, -3, walkDirection) : [-4, rising ? 20 : 22];
    const targetY = miningSwing ? (miningSwing.ty + 0.5) * TILE - player.y : 0;
    const swingPhase = reducedMotion ? 0 : (miningSwing?.phase ?? 0);
    const armor = ARMOR[player.armor];
    const heldItem = ITEMS[held];
    const weapon = attack?.kind ?? heldItem?.weapon?.id;
    const resting = !reducedMotion && player.grounded && !climb && !swimming && !dancing &&
      !attack && !miningSwing && speed < 3 && !(player.stun > 0) && !(player.beastDrinkTime > 0);
    const inhale = resting && Math.sin(time * 1.6) > .45 ? 1 : 0;

    const venom = player.skillBonuses?.confusingTouch && !(player.wardenCooldowns?.confusingTouch > 0)
      ? (x, y) => {
          const m = ctx.getTransform();
          const px = m.a * Math.round(x) + m.c * Math.round(y) + m.e;
          const py = m.b * Math.round(x) + m.d * Math.round(y) + m.f;
          const scale = Math.hypot(m.a, m.b);
          ctx.save();
          // Keep the drop attached to the moving hand but falling vertically.
          ctx.setTransform(scale, 0, 0, scale, px, py);
          rect(-1, 0, 2, 2, '#b2e97b');
          const drop = Math.floor(time * 14) % 5;
          rect(0, 2 + drop, 1, 2, '#7dcc65');
          ctx.restore();
        }
      : undefined;
    const tome = heldItem?.form === 'tome' ? heldItem.spell : null;
    const tomeHand = tome ? (x, y) => {
      drawTome(Math.round(x), Math.round(y), tome);
      rect(x, y, 1, 1, ring ? '#a8f184' : skin.hand);
      venom?.(x, y);
    } : venom;
    function drawParrot(x, y) {
      if (player.addons?.head !== 'parrot-pet') return;
      const flutter = !reducedMotion && player.parrotFlutterTime > 0;
      const flap = flutter ? Math.sin(time * 55) : 0;
      const idle = !reducedMotion && !flutter;
      const bob = flutter ? -1 - Math.round(Math.abs(flap)) : idle ? Math.round(Math.sin(time * 3.5) * .65) : 0;
      const headBob = idle && Math.sin(time * 1.8) > .85 ? -1 : 0;
      const blink = idle && time % 4.7 > 4.54;
      const ruffle = idle && time % 5.8 > 5.42;
      y += bob;
      // Tail and far wing, drawn behind the body.
      rect(x - 2, y + 3, 1, 4, '#304768');
      rect(x - 1, y + 2, 2, 5, '#4285a2');
      if (flutter) {
        const wingY = flap > 0 ? y - 5 : y + 1;
        rect(x+1, wingY, 5, 2, '#993b39');
        rect(x+4, wingY + (flap > 0 ? -1 : 1), 3, 2, '#e3af4d');
        rect(x+6, wingY + (flap > 0 ? -2 : 2), 2, 2, '#4386a5');
      }
      rect(x - 2, y - 2, 4, 5, '#b83d39');
      rect(x - 1, y - 3 + headBob, 4, 4, '#ee6545');
      rect(x, y - 4 + headBob, 3, 2, '#f39952');
      if (flutter || ruffle) {
        const lift = flutter ? (flap > 0 ? -3 : 3) : -1;
        rect(x - 4, y + lift, 4, 3, '#cc453c');
        rect(x - 6, y + lift - (lift < 0 ? 1 : 0), 4, 2, '#f2b54c');
        rect(x - 7, y + lift + (lift < 0 ? -2 : 2), 3, 2, '#448da9');
      } else {
        rect(x - 2, y, 3, 2, '#e6b74a');
        rect(x - 1, y + 2, 2, 2, '#398e9a');
      }
      rect(x + 2, y - 3 + headBob, 1, 2, '#ffe2b0');
      if (!blink) rect(x + 2, y - 3 + headBob, 1, 1, '#24303a');
      rect(x + 3, y - 2 + headBob, 2, 1, '#e6b34e');
      rect(x, y + 3, 2, 1, '#dbb480');
    }
    function drawClimbArm(side, rung) {
      const far = side < 0;
      const [y, lift] = reducedMotion ? [far ? 6 : 10, 0] : climbStep(pixelY, 12, rung, rungGap * 2);
      const grip = rope ? gripCenter + side : clamp(side * 5, gripCenter - railReach, gripCenter + railReach);
      const hand = [grip + (rope ? -lift : side * lift), y];
      const elbow = [(side * shoulderX + hand[0]) / 2 + side * 2, 12 - (12 - y) * .35];
      bentArm([side * shoulderX, 11], elbow, hand, skin, shirt, far, ring, far ? undefined : tomeHand);
    }

    function climbFoot(side, rung) {
      const [y, lift] = reducedMotion ? [side < 0 ? 22 : 20, 0] : climbStep(pixelY, 23, rung - 1, rungGap * 2);
      const boot = rope ? gripCenter + side * 2 : clamp(side * 4, gripCenter - railReach, gripCenter + railReach);
      return [boot + side * lift, Math.min(y, player.grounded ? 22 : 23)];
    }

    function drawFrontArm(restSwing, restY) {
      if (player.beastDrinkTime > 0) {
        // Raise the flask to the mouth, tilt it during the sip, then lower it.
        const phase = clamp(1 - player.beastDrinkTime / .7, 0, 1);
        const lift = reducedMotion ? 1 : Math.min(1, phase / .25, (1 - phase) / .2);
        const hand = [shoulderX + 5 - 3 * lift, restY + 4 - 8 * lift];
        const elbow = [shoulderX + 4, restY + 3 - 2 * lift];
        bentArm([shoulderX, restY], elbow, hand, skin, shirt, false, ring, venom);
        ctx.save();
        ctx.translate(Math.round(hand[0]), Math.round(hand[1] - 2));
        ctx.rotate(-lift * .65);
        rect(-2,-5,4,2,'#c8b58d'); rect(-1,-3,2,2,'#d6ddd0');
        rect(-3,-1,6,6,'#202f35'); rect(-2,0,4,4,'#a4dd72');
        rect(-2,0,1,3,'#ecf8c6'); rect(1,2,1,2,'#58854a');
        ctx.restore();
      } else if (attack || (weapon && !miningSwing)) {
        weaponArm(shoulderX, shoulderY, weapon, attack, swimming, tilt, skin, shirt, hasArrow, reducedMotion, ring, venom, reducedMotion ? 0 : time);
      } else if (miningSwing) {
        miningArm(shoulderX, shoulderY, Math.abs(targetX), targetY, tilt, swingPhase, skin, shirt, miningSwing.tier, ring, venom);
      } else if (tome) {
        const sway = Math.round(restSwing * .35);
        const hand = [shoulderX + 4 + sway, restY + (crawling ? 4 : 3)];
        bentArm([shoulderX, restY], [shoulderX + 2, restY + 4], hand, skin, shirt, false, ring, tomeHand);
      } else if (heldItem?.pickaxe) {
        carryPickaxe(shoulderX, shoulderY, -armSwing, tilt, skin, shirt, heldItem.pickaxe, swimming, crawling, ring, venom);
      } else if (dancing) {
        const lift = Math.round(danceBeat * 3);
        bentArm([shoulderX, restY], [shoulderX + 3, restY - 1 + Math.round(danceBeat * 2)], [shoulderX + 5, restY - 5 + lift], skin, shirt, false, ring, venom);
      } else {
        arm(shoulderX, restY, restSwing, skin, shirt, false, ring, venom);
      }
    }

    ctx.save();
    const flashTimer = player.hurt > 0 ? player.hurt : (player.confusedGrace ?? 0);
    if (flashTimer > 0 && Math.floor(flashTimer * 14) % 2 === 1) ctx.globalAlpha = 0.65;
    const jitter = (player.stun ?? 0) > 0 && !reducedMotion ? Math.round(Math.sin(time * 48)) : 0;
    ctx.translate(Math.round(player.x) + jitter + danceSway, pixelY + danceBob);
    if ((player.dancing ?? 0) > 0) {
      const noteY = -7 + (reducedMotion ? 0 : Math.round(Math.sin(time * 7) * 2));
      const noteX = (reducedMotion ? 4 : Math.round(Math.cos(time * 4.5) * 6));
      rect(noteX, noteY, 2, 2, '#ffe066');
      rect(noteX + 1, noteY - 3, 1, 3, '#ffe066');
      rect(noteX + 1, noteY - 3, 2, 1, '#fff3b0');
      rect(-noteX - 2, noteY - 2, 2, 2, '#a6eee0');
      rect(-noteX - 1, noteY - 5, 1, 3, '#a6eee0');
    }
    const drawElectricStun = (cy) => {
      if (!((player.stun ?? 0) > 0)) return;
      const tick = Math.floor(time * 24);
      if (tick % 4 === 0) {
        rect(-6, cy - 10, 12, 20, tick % 8 === 0 ? '#ffe44d38' : '#38bdf838');
      }
      for (let b = 0; b < 3; b++) {
        const isBlue = (b + tick) % 2 === 1;
        const color = isBlue ? '#38bdf8' : '#ffe44d';
        const core = isBlue ? '#7dd3fc' : '#fff4a3';
        const startY = cy - 8 + b * 6;
        let prev = [-8, startY];
        for (let s = 1; s <= 4; s++) {
          const next = [
            -8 + s * 4,
            Math.round(startY + Math.sin(time * 42 + b * 2.1 + s * 2.9) * 3),
          ];
          pixelLine(prev, next, 1, color);
          if (s % 2 === 0) rect(next[0], next[1], 1, 1, core);
          prev = next;
        }
      }
      for (let i = 0; i < 8; i++) {
        const spark = time * 16 + i * 0.78;
        const sx = Math.round(Math.cos(spark) * 9);
        const sy = Math.round(cy + Math.sin(spark * 1.3) * 10);
        rect(sx, sy, 2, 1, i % 2 ? '#38bdf8' : '#ffe44d');
        rect(sx + 1, sy - 1, 1, 2, i % 2 ? '#fff4a3' : '#7dd3fc');
      }
    };
    ctx.scale(facing, 1);
    const enlargedArms = player.spinachTime > 0 || player.beastTime > 0;
    const drawMuscles = (y) => {
      if(enlargedArms) {
        const w=player.beastTime>0?5:4;
        rect(-shoulderX-w,y,w,6,skin.shadow ?? skin.dark ?? '#9e795c');
        rect(shoulderX+2,y,w,6,skin.base ?? '#c99f7d');
        rect(shoulderX+2,y,w,1,skin.light ?? '#e3b998');
        if(player.beastTime>0) {rect(-5,y-3,11,3,'#78634a');rect(-5,y-4,2,2,'#e8d6af');rect(4,y-4,2,2,'#e8d6af');}
      }
    };
    if (crawling) {
      const shuffle = Math.round(armSwing * 0.4);
      if (feetGear) {
        const [finShade, finMain, finLight] = feetGear.colors;
        rect(-8 - shuffle, 13, 7, 3, finShade);
        rect(-7 - shuffle, 13, 5, 2, finMain);
        rect(-7 - shuffle, 13, 2, 1, finLight);
      } else {
        rect(-6 - shuffle, 13, 5, 3, sole);
      }
      rect(-5 - shuffle, 13, 3, 2, pants.back);
      rect(-5, 11, 6, 4, pants.front);
      rect(-6, 7, shoulder, 6, shirt.wet);
      rect(-5, 8, shoulder - 2, 4, swimming ? shirt.wet : shirt.base);
      rect(-5, 8, shoulder - 3, 1, shirt.light);
      if (outfit?.everyday) {
        rect(-6, 8, 2, 5, outfit.trim);
        rect(-2, 8, 1, 3, outfit.light);
      } else if (outfit) {
        rect(-9 - shuffle, 7, 7, 2, outfit.base);
        rect(-9 - shuffle, 7, 2, 2, outfit.trim);
        rect(-5, 9, 1, 4, outfit.trim);
      }
      if (armor) chestArmor(-6, 7, shoulder, armor);
      chestRelic(-2, 8, player.addons?.chest, reducedMotion ? 0 : time);
      head(style, hair, skin, 3, 2, Math.sign(shuffle), false, costume, appearance.accessory);
      if (gear) divingSnorkel(3, 2, gear);
      drawFrontArm(2 - shuffle, 9);
      drawMuscles(9);
      drawParrot(-5, 4);
      drawElectricStun(12);
      ctx.restore();
      return;
    }
    if (swimming && (!climb || attack || miningSwing)) ctx.rotate(tilt);
    const flutter = outfit && !silk && !reducedMotion ? Math.round(Math.sin(time * 5) * (.65 + strideWeight + swimEffort)) : 0;
    if (costume) {
      drawCostumeBack(rect, costume, flutter);
    } else if (silk) {
      const wave = reducedMotion ? 0 : Math.sin(time * 6) * .65;
      silkDrape(appearance.outfit, silk, Math.round((strideWeight + swimEffort) * (2.5 + wave)));
    } else if (player.addons?.legs === 'mirage-cloak') {
      const lift = Math.round(strideWeight * 3);
      rect(-6, 10, 5, 9, '#473f7c');
      rect(-7 - lift, 15, 5 + lift, 5, '#7765b8');
      rect(-7 - lift, 20, 5, 1, '#f3c276');
      rect(-5, 10, 2, 7, '#ac96df');
    }
    leg([-2, 17], climb ? climbFoot(-1, firstRung) : farFoot, pants, true, swimming && !climb, feetGear, bareSkin);
    if (strideWeight) leg([1, 17], nearFoot, pants, false, swimming, feetGear, bareSkin);
    if (climb) drawClimbArm(-1, secondRung);
    else arm(-shoulderX, 11, swimming ? 1 - kick : armSwing, skin, shirt, true);

    rect(-(shoulder - 1) / 2, 9, shoulder, 5, shirt.wet);
    rect(-(waist - 1) / 2, 13, waist, 5, pants.back);
    rect(-(shoulder - 3) / 2, 10, shoulder - 2, 4, shirt.base);
    rect(-(waist - 3) / 2, 13, waist - 2, 3, shirt.base);
    rect(-(waist - 3) / 2, 15, waist - 2, 1, shirt.wet);
    rect(-2, 10, 4, 1, shirt.light);
    rect(-2, 12, 1, 3, shirt.wet);
    // A small rise in the shirt fold suggests breathing while the neck and limbs stay planted.
    rect(-1, 13 - inhale, 2, 1, shirt.light);
    rect(-(waist - 3) / 2, 16, waist - 2, 1, '#5e4946');
    rect(-1, 16, 2, 1, '#d9ac75');
    if (!strideWeight) leg([1, 17], climb ? climbFoot(1, secondRung) : nearFoot, pants, false, swimming && !climb, feetGear, bareSkin);
    if (player.addons?.feet === 'sandwalkers-boots' && !feetGear && !climb) {
      for (const [x, y] of [farFoot, nearFoot]) {
        rect(x - 1, y - 2, 3, 2, '#eab764');
        rect(x - 2, y, 5, 1, '#91e8de');
      }
    }
    const blink = resting && time % 4.9 > 4.76;
    const sway = swimming ? -Math.sign(kick) : resting ? Math.round(Math.sin(time*1.8)*.7) : 0;
    rect(-2, 8, 5, 2, skin.face);
    rect(-2, 10, 2, 1, skin.shade);
    if (outfit?.everyday) drawEveryday(rect, outfit, waist, flutter, skin);
    head(style, hair, skin, 0, 0, sway, blink, player.addons?.head === 'pharaohs-mask' ? null : costume);
    if (costume) drawCostume(rect, costume, waist, flutter);
    if (silk) {
      if (appearance.outfit === 2) {
        pixelLine([-3, 10], [1, 15], 2, silk.trim);
        rect(-4, 15, 7, 1, silk.light);
        rect(-4, 16, 2, 2, silk.trim);
      } else {
        rect(-4, 10, 7, 1, silk.trim);
        rect(-3, 11, 3, 2, silk.wet);
        rect(-2, 11, 1, 2, silk.trim);
        rect(-3, 15, 6, 1, silk.trim);
        rect(-1, 15, 2, 2, silk.light);
      }
    }
    if (appearance.accessory) drawCityAccessory(rect, appearance.accessory, sway);
    if (player.addons?.head === 'pharaohs-mask') {
      rect(-5, 1, 11, 2, '#eac36f');
      rect(-5, 3, 3, 6, '#327c94');
      rect(-5, 5, 3, 1, '#eac36f');
      rect(-5, 8, 3, 1, '#eac36f');
      rect(0, 3, 5, 5, '#e2ac54');
      rect(1, 4, 3, 1, '#2a3457');
      rect(2, 0, 2, 3, '#71e6d4');
    }
    if (gear) divingSnorkel(0, 0, gear);

    if (armor) chestArmor(-(shoulder - 1) / 2, 10, shoulder, armor);
    chestRelic(-2, 11, player.addons?.chest, reducedMotion ? 0 : time);
    if (climb && !attack && !miningSwing && !(player.beastDrinkTime > 0)) drawClimbArm(1, firstRung);
    else drawFrontArm(swimming ? 4 + Math.sign(kick) : -armSwing, 11);
    drawMuscles(11);
    drawParrot(-shoulderX - 1, 5);

    if (swimming) {
      for (let i = 0; i < 3; i++) {
        const rise = (time * 18 + i * 9) % 27;
        const x = 7 + Math.sin(rise * .27 + i) * 3;
        rect(x, 5 - rise, 2, 1, '#a1d9cb');
        rect(x - 1, 6 - rise, 1, 1, '#7ebdbb');
      }
    }
    drawElectricStun(10);
    ctx.restore();
  };
}
