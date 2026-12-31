import { guardianParticipant, guardianSpecs, isPyramidGuardian, stepPyramidGuardian } from './enemies/pyramid-guardians.js';
import { combatSegments } from './enemies/kraken-pose.js';
import { combatSound } from './combat-audio.js';
import { bossId } from './boss-encounter.js';
import { rollHeartGemstone } from '../lives.js';
import { isPeacefulCreature, queueCreatureDamage, queueCreatureSound } from './enemies/creature-audio.js';
import { combatTarget } from '../multiplayer/combat-sync.js';
import { undergroundEnemies } from './enemies/underground.js';
import { gatekeeperSpec, stepGatekeeper, resetGatekeeper, gatekeeperBypass } from './enemies/gatekeeper.js';
import { boneParasiteSpec, resetBoneParasite, stepBoneParasite } from './enemies/bone-parasite.js';
import { mobSoulReward, rollMobLoot } from '../loot.js';
import { inWater, solidAt } from '../world.js';
import { spawnCaveFaunaNear } from '../world/cave-ambience.js';
import { ambientMobSpecs, stepAmbientMob } from './ambient-fauna.js';
import { TILE, WEST_EXTENSION } from '../world/generation.js';
import { isCaveRefuge } from '../world/island-cave.js';

import { playerWaterborne, takeDamage } from './player.js';
import { crabCollides, crabSpec, stepCrab } from './friends/crab.js';
import { fishCollides, fishSpec, stepFish, huntingFish, snapshotFishSchools, stepSchoolFish } from './friends/fish.js';
import { mermaidCollides, mermaidSpec, stepMermaid } from './friends/mermaid.js';
import { naturalSpawnHidden, updateEnemySpawns } from './enemies/enemy-fish.js';
import { jellyfishShockRadius, jellyfishSpec, stepJellyfish } from './enemies/jellyfish.js';
import { KRAKEN_DEATH_DURATION, krakenTerritoryX, krakenSpec, releaseKrakenGrab, stepKraken, stepKrakenDeath } from './enemies/kraken.js';
import { openSeaEnemies } from './enemies/open-sea.js';
import { sharkSpec, stepShark } from './enemies/shark.js';
import { pinkDolphinSpec, stepPinkDolphin } from './enemies/pink-dolphin.js';
import { lionfishSpec, stepLionfish, stepLionfishSpine, stepNeurotoxinCloud } from './enemies/lionfish.js';
import { pufferfishSpec, stepPufferfish, triggerPufferfishWindup } from './enemies/pufferfish.js';
import { squidSpec, stepInkBubble, stepSquid } from './enemies/squid.js';
import { captainGhostSpec, removeGhostMinions, stepWreckGhost, wreckGhostSpec } from './enemies/wreck-ghost.js';
import { caveSpiderSpec, stepCaveSpider } from './enemies/cave-spider.js';
import { skeletonArcherSpec, stepCaveArrow, stepSkeletonArcher } from './enemies/skeleton-archer.js';
import { skeletalMinerSpec, stepSkeletalMiner } from './enemies/skeletal-miner.js';
import { caveScorpionSpec, stepCaveScorpion, stepScorpionVenom } from './enemies/cave-scorpion.js';
import { hammerSkeletonSpec, stepHammerSkeleton } from './enemies/hammer-skeleton.js';
import { greatswordSkeletonSpec, stepGreatswordSkeleton } from './enemies/greatsword-skeleton.js';
import { armoredSkeletonSpec, stepArmoredSkeleton } from './enemies/armored-skeleton.js';
import { falseWayfarerSpec, stepFalseWayfarer } from './enemies/false-wayfarer.js';
import { falseWardenSpec, stepFalseWarden } from './enemies/false-warden.js';
import { falseScholarDamageResistance, falseScholarSpec, stepFalseScholar, stepScholarProjectile } from './enemies/false-scholar.js';
import { advanceFalseChampionTargeting, recordFalseChampionThreat, selectFalseChampionTarget } from './enemies/false-champion-targeting.js';
import { WATER_TEMPLE_ZONE } from '../world/water-temple-interior.js';
import { mimicSpec, stepMimic, wakeMimic } from './enemies/mimic.js';
import { bloodBatSpec, stepBloodBat } from './enemies/blood-bat.js';
import { cannibalBowSpec, cannibalSpearSpec, stepCannibalBow, stepCannibalSpear } from './enemies/cannibal.js';
import { aggroJungleCult, frogCultistSpec, idolFacing, stepFrogCultist } from './enemies/frog-cultist.js';
import { jungleWormSpec, stepJungleWorm } from './enemies/jungle-worm.js';
import { giantSpiderSpec, stepGiantSpider, stepSpiderWeb } from './enemies/giant-spider.js';
import { nativeShamanSpec, stepNativeShaman, stepShamanSkull } from './enemies/jungle-shaman.js';
import { caveFrogSpec, stepCaveFrog } from './enemies/cave-frog.js';
import { stepTribalBrute, tribalBruteSpec } from './enemies/tribal-brute.js';
import { jadeSerpentSpec, stepJadeSerpent } from './enemies/jade-serpent.js';
import { stepTempleGuardian, templeGuardianSpec } from './enemies/temple-guardian.js';
import { stepTemplePriest, templePriestSpec } from './enemies/temple-priest.js';
import { harmful } from './effect-potency.js';
import { pirateMobSpecs } from './pirate-body.js';

export { jellyfishShockRadius };

function atPeace(x, y) {
  const column = Math.floor(x / TILE) - WEST_EXTENSION;
  const row = Math.floor(y / TILE);
  return isCaveRefuge(column, row);
}

const seaEnemySteps = {
  ...openSeaEnemies,
  'bone-parasite': { spec: boneParasiteSpec, step: stepBoneParasite },
  jellyfish: { spec: jellyfishSpec, step: stepJellyfish },
  squid: { spec: squidSpec, step: stepSquid },
  shark: { spec: sharkSpec, step: stepShark },
  'pink-dolphin': { spec: pinkDolphinSpec, step: stepPinkDolphin },
  lionfish: { spec: lionfishSpec, step: stepLionfish },
  pufferfish: { spec: pufferfishSpec, step: stepPufferfish },
  kraken: { spec: krakenSpec, step: stepKraken },
};

const caveEnemyModules = {
  ...undergroundEnemies,
  gatekeeper: { spec: gatekeeperSpec, step: stepGatekeeper },
  spider: { spec: caveSpiderSpec, step: stepCaveSpider },
  archer: { spec: skeletonArcherSpec, step: stepSkeletonArcher },
  miner: { spec: skeletalMinerSpec, step: stepSkeletalMiner },
  scorpion: { spec: caveScorpionSpec, step: stepCaveScorpion },
  hammer: { spec: hammerSkeletonSpec, step: stepHammerSkeleton },
  greatsword: { spec: greatswordSkeletonSpec, step: stepGreatswordSkeleton },
  'armored-skeleton': { spec: armoredSkeletonSpec, step: stepArmoredSkeleton },
  'false-warden': { spec: falseWardenSpec, step: stepFalseWarden },
  'false-wayfarer': { spec: falseWayfarerSpec, step: stepFalseWayfarer },
  'false-scholar': { spec: falseScholarSpec, step: stepFalseScholar },
  mimic: { spec: mimicSpec, step: stepMimic },
  'blood-bat': { spec: bloodBatSpec, step: stepBloodBat },
};

const jungleEnemyModules = {
  'cannibal-spear': { spec: cannibalSpearSpec, step: stepCannibalSpear },
  'cannibal-bow': { spec: cannibalBowSpec, step: stepCannibalBow },
  shaman: { spec: nativeShamanSpec, step: stepNativeShaman },
  'cave-frog': { spec: caveFrogSpec, step: stepCaveFrog },
  frog: { spec: frogCultistSpec, step: stepFrogCultist },
  worm: { spec: jungleWormSpec, step: stepJungleWorm },
  'giant-spider': { spec: giantSpiderSpec, step: stepGiantSpider },
  'tribal-brute': { spec: tribalBruteSpec, step: stepTribalBrute },
  'jade-serpent': { spec: jadeSerpentSpec, step: stepJadeSerpent },
  'temple-guardian': { spec: templeGuardianSpec, step: stepTempleGuardian },
  'temple-priest': { spec: templePriestSpec, step: stepTemplePriest },
};

export const caveEnemySpecs = Object.fromEntries(
  Object.entries(caveEnemyModules).map(([kind, entry]) => [kind, entry.spec]),
);

export const jungleEnemySpecs = Object.fromEntries(
  Object.entries(jungleEnemyModules).map(([kind, entry]) => [kind, entry.spec]),
);

const seaEnemySpecs = Object.fromEntries(
  Object.entries(seaEnemySteps).map(([kind, entry]) => [kind, entry.spec]),
);

const mobSpecs = {
  ...guardianSpecs,
  ...ambientMobSpecs,
  crab: crabSpec,
  fish: fishSpec,
  mermaid: mermaidSpec,
  ...seaEnemySpecs,
  ...caveEnemySpecs,
  ...jungleEnemySpecs,
  ghost: wreckGhostSpec,
  // Pirate crew are stepped by pirates.js; they are listed here so attacks can target and hurt them.
  ...pirateMobSpecs,
};

function clearKrakenState(mob) {
  Object.assign(mob, {
    attackMode: 'idle',
    actionTime: 0,
    attackIndex: 0,
    attackHit: false,
    devour: null,
    enraged: false,
    surgeTime: 0,
    geysers: null,
    breakTarget: null,
    brokenDecks: null,
    territoryWarning: 0,
    armRelease: 0,
    armRecovering: false,
    gripOffset: null,
    surfaceHit: null,
    strikeImpact: false,
    strikeSide: 0,
    roamVx: 0,
    roamVy: 0,
    retreat: 0,
    aim: null,
    segments: null,
    freedPush: false,
    grabbing: false,
    tentacleReach: 0,
    tentacleTarget: null,
    sonarTime: 0,
    deathTime: 0,
    deathImploded: false,
  });
}

function removeKrakenMinions(world) {
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    if (world.mobs[i].krakenMinion) world.mobs.splice(i, 1);
  }
}

export function stepCaveEnemy(world, player, mob, dt, effects) {
  caveEnemyModules[mob.kind]?.step(world, player, mob, dt, effects);
}

function stepTempleProjectile(world, player, hazard, dt, effects) {
  hazard.life -= dt;
  if (hazard.life <= 0) return false;
  if (hazard.kind === 'temple-wave') {
    const nextX = hazard.x + hazard.dx * dt;
    const tx = Math.floor(nextX / TILE);
    const floorTy = Math.floor(hazard.y / TILE);
    if (solidAt(world, tx, floorTy - 1)) return false;
    if (!solidAt(world, tx, floorTy)) {
      if (solidAt(world, tx, floorTy + 1)) hazard.y += TILE;
      else return false;
    }
    hazard.x = nextX;
    if (
      !player.flightOrigin &&
      Math.abs(player.x - hazard.x) <= player.width / 2 + 10 &&
      player.y + player.height >= hazard.y - 16 &&
      player.y <= hazard.y + 4
    ) {
      if (player.hurt <= 0) {
        takeDamage(player, hazard.damage ?? 28);
        player.hurt = 1;
        player.dx = Math.sign(hazard.dx) * 130;
        player.dy = Math.min(player.dy, -110);
        effects?.push({
          x: hazard.x,
          y: hazard.y - 8,
          color: '#6ef4b2',
          count: 10,
          spread: 58,
          message: 'Struck by the Idol High Priest!',
        });
      }
      return false;
    }
    return true;
  }

  const prevX = hazard.x;
  const prevY = hazard.y;
  hazard.x += hazard.dx * dt;
  hazard.y += hazard.dy * dt;
  const steps = Math.max(1, Math.ceil(Math.hypot(hazard.x - prevX, hazard.y - prevY) / 5));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const sx = prevX + (hazard.x - prevX) * t;
    const sy = prevY + (hazard.y - prevY) * t;
    if (solidAt(world, Math.floor(sx / TILE), Math.floor(sy / TILE))) return false;
  }
  const radius = hazard.kind === 'temple-orb' ? 6 : 4;
  if (
    !player.flightOrigin &&
    Math.abs(player.x - hazard.x) < player.width / 2 + radius &&
    hazard.y + radius >= player.y &&
    hazard.y - radius < player.y + player.height
  ) {
    if (player.hurt <= 0) {
      const prevHp = player.health;
      takeDamage(player, hazard.damage ?? 24);
      player.hurt = 1;
      player.dx = Math.sign(hazard.dx) * 95;
      player.dy = -55;
      if (hazard.poisonDuration && player.health < prevHp) {
        player.poison = Math.max(player.poison ?? 0, harmful(player, hazard.poisonDuration));
        if (!(player.poisonTick > 0)) player.poisonTick = 1;
      }
      effects?.push({
        x: hazard.x,
        y: hazard.y,
        color: hazard.kind === 'temple-dart' ? '#6de079' : '#74f0a8',
        count: 8,
        spread: 52,
        message: hazard.kind === 'temple-dart'
          ? 'Hit by a temple poison dart! Poisoned!'
          : hazard.kind === 'temple-orb'
            ? 'Struck by the Idol High Priest!'
            : 'Hit by a Jade Sentinel!',
      });
    }
    return false;
  }
  return true;
}

export function stepCaveHazard(world, player, hazard, dt, effects) {
  if (hazard.kind === 'cave-arrow') {
    return stepCaveArrow(world, player, hazard, dt, effects);
  }
  if (hazard.kind === 'shaman-skull') {
    return stepShamanSkull(world, player, hazard, dt, effects);
  }
  if (hazard.kind === 'scholar-bolt' || hazard.kind === 'scholar-orb') {
    return stepScholarProjectile(world, player, hazard, dt, effects);
  }
  if (hazard.kind === 'temple-dart' || hazard.kind === 'temple-bolt' || hazard.kind === 'temple-orb' || hazard.kind === 'temple-wave') {
    return stepTempleProjectile(world, player, hazard, dt, effects);
  }
  if (hazard.kind === 'spider-web') {
    return stepSpiderWeb(world, player, hazard, dt, effects);
  }
  return stepScorpionVenom(world, player, hazard, dt, effects);
}

function stepProjectiles(world, player, dt, time, effects) {
  if (!world.projectiles) world.projectiles = [];

  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const projectile = world.projectiles[i];
    const target = combatTarget(world, player, projectile.x, projectile.y);
    if (
      projectile.kind === 'cave-arrow' ||
      projectile.kind === 'venom' ||
      projectile.kind === 'shaman-skull' ||
      projectile.kind === 'scholar-bolt' ||
      projectile.kind === 'scholar-orb' ||
      projectile.kind === 'temple-dart' ||
      projectile.kind === 'temple-bolt' ||
      projectile.kind === 'temple-orb' ||
      projectile.kind === 'temple-wave' ||
      projectile.kind === 'spider-web'
    ) {
      if (atPeace(target.x, target.y + 11) && Math.abs(projectile.x - target.x) < 350) {
        world.projectiles.splice(i, 1);
        continue;
      }
      if (!stepCaveHazard(world, target, projectile, dt, effects)) {
        world.projectiles.splice(i, 1);
      }
      continue;
    }
    if (projectile.kind === 'lionfish-spine') {
      if (!stepLionfishSpine(world, target, projectile, dt, effects)) {
        world.projectiles.splice(i, 1);
      }
      continue;
    }
    if (projectile.kind === 'neurotoxin-cloud') {
      if (!stepNeurotoxinCloud(world, target, projectile, dt)) {
        world.projectiles.splice(i, 1);
      }
      continue;
    }
    if (!stepInkBubble(world, target, projectile, dt, time, effects)) {
      world.projectiles.splice(i, 1);
    }
  }
}

export function syncMobs(world, player) {
  for (const mob of world.mobs) {
    if (isPyramidGuardian(mob) || ambientMobSpecs[mob.kind] || caveEnemySpecs[mob.kind] || jungleEnemySpecs[mob.kind] || mob.kind === 'ghost' || mob.kind === 'kraken' || mob.pirateCrew) continue;
    if (mob.kind === 'crab') {
      while (mob.y > TILE && crabCollides(world, player, mob.x, mob.y)) mob.y -= TILE;
    } else {
      const spec = mobSpec(mob);
      const collides = mob.kind === 'mermaid' ? mermaidCollides
        : (world, player, x, y) => fishCollides(world, player, x, y, spec?.width ?? 12, spec?.height ?? 8);
      if (!collides(world, player, mob.x, mob.y)) continue;
      for (let offset = 1; offset <= 4; offset++) {
        if (!collides(world, player, mob.x, mob.y - offset * TILE)) {
          mob.y -= offset * TILE;
          break;
        }
        if (!collides(world, player, mob.x, mob.y + offset * TILE)) {
          mob.y += offset * TILE;
          break;
        }
      }
    }
  }
}

function syncCannibalForms(world, night, effects) {
  for (const mob of world.mobs) {
    if (mob.kind === 'cannibal-spear' || mob.kind === 'cannibal-bow') {
      mob.dayKind ??= mob.kind;
    }
    if (!mob.dayKind) continue;
    const targetKind = night ? 'frog' : mob.dayKind;
    if (mob.kind === targetKind) continue;
    const nextSpec = mobSpecs[targetKind];
    if (!nextSpec) continue;
    const prevMax = mob.maxHealth || mobSpecs[mob.kind]?.maxHealth || nextSpec.maxHealth;
    const wasAlive = mob.health > 0 && !(mob.respawn > 0);
    mob.kind = targetKind;
    mob.maxHealth = nextSpec.maxHealth;
    mob.health = wasAlive ? Math.max(1, Math.round((mob.health / prevMax) * nextSpec.maxHealth)) : 0;
    mob.windup = 0;
    mob.spearThrust = null;
    mob.spearHit = false;
    mob.clawSlash = null;
    mob.clawHit = false;
    mob.leapCooldown = 0;
    mob.praying = false;
    mob.cultAggro = targetKind === 'frog';
    if (wasAlive) {
      effects?.push({
        x: mob.x,
        y: mob.y - 12,
        color: targetKind === 'frog' ? '#7cb356' : '#d95c48',
        count: 10,
        spread: 48,
      });
    }
  }
}

const FALSE_CHAMPION_KINDS = new Set(['false-warden', 'false-wayfarer', 'false-scholar']);
const FALSE_CHAMPION_DISSOLVE_SECONDS = 1.25;

function confusionTarget(mobs, mob) {
  let nearest, range = 8 * TILE;
  for (const other of mobs) {
    const dx = other.x - mob.x;
    if (Math.abs(dx) >= range || other === mob || !(other.health > 0) || other.respawn || other.scholarConfused) continue;
    const kind = other.kind;
    if (!seaEnemySteps[kind] && !caveEnemyModules[kind] && !jungleEnemyModules[kind] && kind !== 'ghost') continue;
    const distance = Math.hypot(dx, other.y - mob.y);
    // Keep the first candidate on ties.
    if (distance < range) {
      nearest = other;
      range = distance;
    }
  }
  return nearest;
}

export function stepMobs(world, localPlayer, dt, time, mining, night, enemies, effects, camera) {
  if (world.combatReplica) return;
  const targets = world.combatTargets?.length ? world.combatTargets : [localPlayer];
  const hidden = (x,y) => targets.every(p=>naturalSpawnHidden(p,x,y,p===localPlayer?camera:undefined));
  if (world.zone !== WATER_TEMPLE_ZONE) {
    for(const player of targets) spawnCaveFaunaNear(world, player, hidden);
  }
  const active=targets.filter(p=>!p.downed&&p.health>0&&!p.godMode&&!p.flightOrigin);
  const player=active.length>1 ? active[Math.floor(time/16)%active.length] : active[0]??localPlayer;
  syncCannibalForms(world, night, effects);
  if (world.zone !== WATER_TEMPLE_ZONE) {
    updateEnemySpawns(enemies, world.mobs, player, night, dt, (x, y) =>
      atPeace(x, y) || fishCollides(world, player, x, y),
      player===localPlayer?camera:undefined,targets,
    );
  }
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    const mob = world.mobs[i];
    if (mob.dying) {
      mob.dissolveTime = (mob.dissolveTime ?? 0) + dt;
      if (mob.dissolveTime >= (mob.dissolveDuration ?? FALSE_CHAMPION_DISSOLVE_SECONDS)) world.mobs.splice(i, 1);
      continue;
    }
    if (mob.krakenMinion || mob.ghostMinion) {
      mob.remainingLife -= dt;
      if (mob.remainingLife <= 0 || mob.health <= 0 || (mob.ghostMinion && !world.mobs.some(parent => parent.id === mob.ghostParent && parent.health > 0))) world.mobs.splice(i, 1);
    }
  }
  enemies.hitCooldown = Math.max(0, enemies.hitCooldown - dt);
  const waterborne = new Map();
  for (const target of targets) waterborne.set(target, playerWaterborne(world, target));
  const inWaterAtStart = p => waterborne.get(p) ?? playerWaterborne(world, p);
  // An earlier hit can change the target's velocity before a fish or crab reacts.
  const moving = p => Math.hypot(p.dx || 0, p.dy || 0) > 14 || (p === localPlayer && mining);
  const predators = huntingFish(world.mobs);
  const fishSchools = snapshotFishSchools(world.mobs, player.x, player.y+11, inWaterAtStart(player), Math.hypot(player.dx,player.dy)>14||mining, predators);
  let bite;

  for (const mob of [...world.mobs]) {
    if (mob.dying) continue;
    const isFalseChampion = FALSE_CHAMPION_KINDS.has(mob.kind);
    if (isFalseChampion) advanceFalseChampionTargeting(mob, dt);
    let player = isFalseChampion
      ? selectFalseChampionTarget(world, mob, localPlayer)
      : combatTarget(world,localPlayer,mob.x,mob.y,
        mob.devour || (mob.kind==='gatekeeper' && world.gatekeeperGrab) || mob.grabbing ? mob.netTarget : null);
    if(world.combatTargets) {
      if(mob.kind==='gatekeeper'&&!world.gatekeeperGrab&&!mob.testSpawn)
        player=targets.find(p=>!p.downed&&!p.godMode&&!p.flightOrigin&&p.health>0&&gatekeeperBypass(p))??player;
      if(mob.kind==='kraken'&&!mob.devour&&!mob.testSpawn)
        player=targets.find(p=>!p.downed&&!p.godMode&&!p.flightOrigin&&p.health>0&&p.x>krakenTerritoryX(mob))??player;
      mob.netTarget=player.netPeerId;
    }
    // Only redirect ordinary foes. Attacks on the apparition must never affect the wearer.
    if (player.mirage?.life > 0 && !mob.grabbing && !mob.wardenTaunt && isOrdinaryEnemy(mob) &&
        Math.hypot(mob.x - player.mirage.x, mob.y - player.mirage.y) < 125) {
      player = { ...player.mirage, width: 12, height: 23, dx: 0, dy: 0, health: 1, oxygen: 1, hurt: 1,
        infinityHealth: true, remoteCombat: true, inkSplats: [] };
    }
    const px=player.x, py=player.y+11;
    mob.hurt = Math.max(0, (mob.hurt ?? 0) - dt);
    if (mob.markedTime > 0) mob.markedTime = Math.max(0, mob.markedTime - dt);
    if (mob.wardenTaunt > 0) {
      mob.wardenTaunt = Math.max(0, mob.wardenTaunt - dt);
      if (mob.wardenTaunt === 0) mob.wardenTauntBy = null;
      mob.flee = 0;
    }
    if (mob.kind === 'gatekeeper') {
      if (mob.health > 0) stepGatekeeper(world, player, mob, dt, effects);
      continue;
    }
    if (mob.kind === 'kraken' && (mob.deathTime ?? 0) > 0) {
      stepKrakenDeath(world, mob, dt, effects);
      if (mob.deathTime === 0) {
        world.mobs.splice(world.mobs.indexOf(mob), 1);
        continue;
      }
    }
    if (mob.respawn > 0) {
      if (mob.respawn <= dt && !hidden(mob.homeX, mob.homeY)) {
        mob.respawn = .1;
        continue;
      }
      mob.respawn = Math.max(0, mob.respawn - dt);
      if (mob.respawn === 0) {
        Object.assign(mob, {
          x: mob.homeX,
          y: mob.homeY,
          dx: 0,
          dy: 0,
          poison: 0,
          poisonTick: 0,
          flee: 0,
          cooldown: 0,
          hurt: 0,
          rooted: 0,
          markedTime: 0,
          blind: 0,
          scholarConfused: 0, scholarAttack: 0,
          rootLift: 0,
          health: mob.maxHealth,
          grounded: mob.kind === 'crab' || mob.kind === 'mimic',
          awakened: false,
          ghostAttack: null, ghostTimer: 0, ghostHit: false, ghostSummonCooldown: 0, ghostSummonSerial: 0,
          biteHit: false,
          attackTimer: 1.4 + (mob.phase % 1.5),
          webCooldown: 0.75,
          windup: 0,
          minerSwing: null,
          spearThrust: null,
          spearHit: false,
          clawSlash: null,
          clawHit: false,
          tongue: null,
          biteTimer: 0,
          leapCooldown: 0,
          airborne: false,
          leapPending: false,
          breachingUp: false,
          diveTime: 0,
          naturalBreach: false,
          segments: null,
          praying: (mob.kind === 'frog' || mob.kind === 'temple-priest') && !mob.dayKind && !world.jungleCultAggro,
          cultAggro: (mob.kind === 'frog' || mob.kind === 'temple-priest') && (Boolean(mob.dayKind) || Boolean(world.jungleCultAggro)),
          facing: mob.kind === 'mimic' ? 1 : (mob.kind === 'frog' || mob.kind === 'temple-priest') && !mob.dayKind ? idolFacing(mob.homeX) : (mob.facing ?? 1),
          hammerSlam: 0, greatswordSwing: null, morningstarWindup: null, flail: null,
          slamFlash: 0,
          cleaveTimer: 0,
          pendingBurst: false,
          orbWindup: 0,
          waveWindup: 0,
          blinkFlash: 0,
          retreatTimer: 0,
          biteCooldown: 0,
          biteFlash: 0,
          jumpCooldown: 0,
          airDx: 0,
          lastSeenPlayer: null,
          dash: 0,
          dashDx: 0,
          dashDy: 0,
          shock: 0,
          sunBurn: 0,
          shockHit: false,
          burstCount: 0,
        });
        if (mob.kind === 'kraken') clearKrakenState(mob);
      }
      continue;
    }
    if (mob.sunBurn > 0 && mob.health > 0) {
      const remaining = Math.max(0, mob.sunBurn - dt);
      const ticks = Math.ceil(mob.sunBurn) - Math.ceil(remaining);
      mob.sunBurn = remaining;
      if (ticks > 0) {
        const spark = damageMob(world, mob, ticks, 0, 0, effects, { poisonTick: true });
        if (spark && mob.health > 0) spark.color = '#ff9c55';
        if (mob.health <= 0) continue;
      }
    }
    if ((mob.poison ?? 0) > 0 && mob.health > 0) {
      mob.poison = Math.max(0, mob.poison - dt);
      mob.poisonTick = (mob.poisonTick ?? 1) - dt;
      while (mob.poisonTick <= 0 && mob.poison > 0 && mob.health > 0) {
        mob.poisonTick += 1;
        if (damageMob(world, mob, 1, 0, 0, effects, { poisonTick: true }) && !world.combatTargets && !localPlayer.godMode) combatSound('poison.tick', mob);
      }
      if (mob.poison === 0) mob.poisonTick = 0;
      if (mob.health <= 0) continue;
    }
    if (isPyramidGuardian(mob)) {
      stepPyramidGuardian(world, mob, targets, dt, effects);
      continue;
    }
    if (mob.rooted > 0 && mob.health > 0) {
      if(mob.scholarConfused>0) mob.scholarConfused=Math.max(0,mob.scholarConfused-dt);
      mob.rooted = Math.max(0, mob.rooted - dt);
      if (!mob.rooted) mob.frostRoot = false;
      if (mob.rootLift > 0) {
        const spec = mobSpec(mob);
        const lift = Math.min(mob.rootLift, dt * 56);
        const ceiling = Math.floor((mob.y + spec.centerY - spec.height / 2 - lift) / TILE);
        const left = Math.floor((mob.x - spec.width / 2) / TILE);
        const right = Math.floor((mob.x + spec.width / 2 - .01) / TILE);
        let clear = true;
        for (let tx = left; tx <= right; tx++) {
          if (solidAt(world, tx, ceiling)) {
            clear = false;
            break;
          }
        }
        if (clear) mob.y -= lift;
        mob.rootLift = clear ? mob.rootLift - lift : 0;
      }
      mob.dx = 0;
      mob.dy = 0;
      continue;
    }
    if (mob.scholarConfused > 0 && mob.health > 0) {
      mob.scholarConfused = Math.max(0,mob.scholarConfused-dt);
      mob.scholarAttack = Math.max(0,(mob.scholarAttack||0)-dt);
      const spec=mobSpec(mob);
      const other = confusionTarget(world.mobs, mob);
      mob.dx=mob.dy=0;
      if(other && spec) {
        const os=mobSpec(other), dx=other.x-mob.x,dy=other.y+(os?.centerY||0)-mob.y-spec.centerY;
        const distance=Math.hypot(dx,dy)||1;
        const reach=(spec.width+(os?.width||12))/2+8;
        let clear=true;
        for(let t=4;t<distance;t+=4) if(solidAt(world,Math.floor((mob.x+dx*t/distance)/TILE),Math.floor((mob.y+spec.centerY+dy*t/distance)/TILE))) {clear=false;break;}
        mob.facing=dx<0?-1:1;
        if(clear && distance<=reach && !mob.scholarAttack) {
          mob.scholarAttack=.8;
          damageMob(world,other,Math.max(1,(spec.maxHealth||10)*.15),Math.atan2(dy,dx),65,effects);
        } else if(clear && distance>reach) {
          const step=Math.min(distance-reach,50*dt), nx=mob.x+dx/distance*step, ny=mob.y+dy/distance*step;
          if(!solidAt(world,Math.floor(nx/TILE),Math.floor((ny+spec.centerY)/TILE))) { mob.x=nx;mob.y=ny; }
        }
      }
      continue;
    }
    if (mob.blind > 0 && mob.health > 0) {
      // Inked foes lose the player: they hold still, cancel attacks and drift with the water.
      mob.blind = Math.max(0, mob.blind - dt);
      mob.windup = 0;
      mob.dx = 0;
      mob.dy = 0;
      continue;
    }
    if (mob.kind === 'ghost') {
      stepWreckGhost(world, player, mob, dt, time, effects);
      continue;
    }
    if (mob.health <= 0) continue;
    mob.flee = Math.max(0, mob.flee - dt);
    if (mob.kind === 'fish' && mob.schoolId && !mob.enemyType) {
      if (Math.abs(mob.x - px) < 1000 && Math.abs(mob.y - py) < 800) {
        const school = fishSchools.get(mob.schoolId);
        if (school) stepSchoolFish(world, player, mob, dt, time, school);
      }
    } else if (ambientMobSpecs[mob.kind]) {
      if (Math.abs(mob.x - px) < 900 && Math.abs(mob.y - py) < 700) stepAmbientMob(world, mob, dt);
    } else if (caveEnemyModules[mob.kind]) {
      stepCaveEnemy(world, player, mob, dt, effects);
    } else if (jungleEnemyModules[mob.kind]) {
      jungleEnemyModules[mob.kind].step(world, player, mob, dt, effects);
    } else if (mob.kind === 'mermaid') {
      stepMermaid(world, player, mob, dt);
    } else if (mob.kind === 'fish') {
      const diffX = mob.x - px, diffY = mob.y - py;
      const fishHit = stepFish(world, player, mob, dt, time, enemies, {
        predators, diffX, diffY, dist: Math.hypot(diffX, diffY) || 1,
        playerInWater: inWaterAtStart(player), playerMoving: moving(player),
      });
      if (fishHit && !bite) bite = { player, mob, hit: fishHit };
    } else if (mob.kind === 'crab') {
      const diffX = mob.x - px, dist = Math.hypot(diffX, mob.y - 4 - py) || 1;
      stepCrab(world, player, mob, dt, time, { dist, diffX, playerMoving: moving(player) }, inWater);
    } else if (mob.kind === 'kraken') {
      stepKraken(world, player, mob, dt, time, effects);
    } else if (seaEnemySteps[mob.kind]) {
      seaEnemySteps[mob.kind].step(world, player, mob, dt, time, effects, {
        px, py, dist: Math.hypot(mob.x - px, mob.y - py) || 1, playerInWater: inWaterAtStart(player),
      });
    }
  }
  stepProjectiles(world, localPlayer, dt, time, effects);
  // Resolve contact bites after committed attacks, regardless of spawn order.
  // The same protection window applies to the host and every remote target.
  if (!bite || bite.player.hurt > 0 || bite.player.health <= 0) return;
  const { player: target, mob, hit } = bite;
  queueCreatureSound(world, mob, 'attack');
  enemies.hitCooldown = 3;
  target.hurt = .85;
  takeDamage(target, hit.healthLoss ?? 10);
  target.oxygen = Math.max(0, target.oxygen - hit.airLoss);
  if (!target.remoteCombat) return hit;
}

export function mobSpec(mob) {
  const spec = mobSpecs[mob.kind];
  if (mob.kind === 'ghost' && mob.resident) return captainGhostSpec;
  if (mob.kind === 'fish' && mob.schoolId && !mob.enemyType) {
    const scale = mob.fishScale ?? 1;
    return { ...spec, width: spec.width * scale, height: spec.height * scale, radius: spec.radius * scale };
  }
  return spec;
}

export function isOrdinaryEnemy(mob) {
  return !isPeacefulCreature(mob) && !isPyramidGuardian(mob) && !bossId(mob) && mob.kind !== 'pirate-captain' &&
    !mob.krakenMinion && !mob.ghostMinion;
}

// The dev bar works in flight and before an encounter has acquired HUD focus.
export function killNearestBoss(game) {
  const { world, player, effects } = game;
  if (world.combatReplica) return 'Only the host can kill a shared boss from the dev bar.';
  if (player.downed) return 'Respawn first.';
  let nearest = null, distance = Infinity;
  for (const mob of world.mobs) {
    if (!(mob.health > 0) || mob.respawn > 0 || mob.dying || mob.deathTime > 0 || !bossId(mob)) continue;
    const d = Math.hypot(mob.x - player.x, mob.y - player.y);
    if (d < distance) {
      nearest = mob;
      distance = d;
    }
  }
  if (!nearest) return 'No living boss in this zone.';
  if (nearest.kind === 'gatekeeper') nearest.awakened = true;
  // Cover the champions' damage resistance while preserving normal death and loot handling.
  damageMob(world, nearest, nearest.health * 2, 0, 0, effects, { attacker: player });
  game.dirty = true;
}

function formatMobHp(value) {
  return Number(value).toFixed(1).replace(/\.0$/, '');
}

// Recoil is also the time a creature can't start another attack. Keep
// ordinary fighters responsive between swings, with less downtime for heavies.
const recoilSeconds = {
  'crystal-mimic': .18, 'lantern-keeper': .2, 'ceiling-stalker': .16, 'chained-knight': .14,
  spider: .36, scorpion: .36, miner: .38, archer: .42,
  hammer: .22, 'tribal-brute': .22, 'cannibal-bow': .42, 'cannibal-spear': .45,
  'bone-parasite': .38, shark: .6, sawfish: .45, 'volt-angler': .65, 'pink-dolphin': .6, frog: .32, mimic: .22,
};

export function raiseShade(wearer, zone, fallen, random = Math.random) {
  if (!wearer || wearer.downed || wearer.shade || wearer.addons?.head !== 'pharaohs-mask' ||
      Math.hypot(wearer.x - fallen.x, wearer.y + 10 - fallen.y) > 120 || random() >= .20) return;
  wearer.shade = { zone, kind: fallen.kind, x: fallen.x, y: fallen.y, cooldown: .4, life: 12 };
}

export function damageMob(world, mob, damage, angle, knockback, effects, options = {}) {
  const result = applyMobDamage(world, mob, damage, angle, knockback, effects, options);
  const attacker = options.attacker;
  // Hostile contacts drive battle music; all contacts retain their hit effects.
  if (result && attacker && !attacker.remoteCombat && !options.poisonTick) {
    if (!isPeacefulCreature(mob)) attacker.audioCombatSerial = (attacker.audioCombatSerial ?? 0) + 1;
    if (effects && Number.isFinite(angle)) {
      // Predicted and deflected strikes have no ordinary damage effect to decorate.
      const effect = result.pending || result.bounced
        ? { x: mob.x, y: mob.y + mobSpec(mob).centerY, count: 0 } : result;
      effect.contact = {
        x: options.impact?.x ?? effect.x, y: options.impact?.y ?? effect.y,
        hitTarget: !result.bounced && mob.health > 0 ? mob.id ?? mob.kind : null,
        angle, melee: Boolean(options.melee), blocked: Boolean(result.bounced),
        heavy: !result.bounced && (mob.health <= 0 || damage >= 8 || knockback >= 150),
      };
      if (effect !== result) effects.push(effect);
    }
  }
  return result;
}

function applyMobDamage(world, mob, damage, angle, knockback, effects, options) {
  const spec = mobSpec(mob);
  if (!spec || mob.health <= 0 || mob.respawn > 0) return null;
  if (mob.kind === 'gatekeeper' && !mob.awakened) return null;
  if (isPyramidGuardian(mob) && options.attacker && !guardianParticipant(mob, options.attacker)) return null;
  const cy = mob.y + spec.centerY;
  if (mob.kind === 'pufferfish' && mob.pufferState === 'inflated' && options.melee) {
    if (!world.combatReplica) queueCreatureSound(world, mob, 'bounce');
    const attacker = options.attacker;
    if (attacker && !attacker.flightOrigin) {
      attacker.dx = -Math.cos(angle) * 145;
      attacker.dy = -Math.sin(angle) * 95 - 12;
      if ((attacker.hurt ?? 0) <= 0) {
        attacker.hurt = 0.45;
        const recoil = takeDamage(attacker, 2);
        effects?.push({
          x: mob.x,
          y: cy,
          color: '#f5e8ba',
          count: 6,
          spread: 54,
          message: 'Attack bounced off inflated pufferfish! −' + recoil + ' health',
        });
        return { killed: false, bounced: true };
      }
    }
    effects?.push({ x: mob.x, y: cy, color: '#f5e8ba', count: 6, spread: 54 });
    return { killed: false, bounced: true };
  }
  if (world.remoteMobDamage) return world.remoteMobDamage(mob,damage,angle,knockback,effects,options);
  if(world.combatTargets && options.attacker?.netPeerId && !options.poisonTick) mob.combatLastHitter=options.attacker.netPeerId;
  const dir = Math.cos(angle) >= 0 ? 1 : -1;
  if (options.attacker?.infinityDamage) {
    damage = Math.max(damage, Math.max(99999, spec.maxHealth * 10, mob.health * 10));
  }
  if (mob.markedTime > 0) damage *= 1.1;
  const hadTemper = mob.kind === 'false-warden' && mob.health < spec.maxHealth * 0.5;
  if (hadTemper) damage *= 0.8;
  if (mob.kind === 'false-scholar') {
    damage *= 1 - falseScholarDamageResistance(mob);
  }
  const previousHealth = mob.health ?? spec.maxHealth;
  mob.health = Math.max(0, previousHealth - damage);
  queueCreatureDamage(world, mob, previousHealth, options.poisonTick);
  if (FALSE_CHAMPION_KINDS.has(mob.kind) && options.attacker && !options.poisonTick) {
    recordFalseChampionThreat(mob, options.attacker, Math.max(0, previousHealth - mob.health));
  }
  if (mob.kind === 'false-warden' && mob.health > 0) {
    const nowTemper = mob.health < spec.maxHealth * 0.5;
    mob.battleTemper = nowTemper;
    if (!hadTemper && nowTemper) {
      effects?.push({
        x: mob.x,
        y: cy,
        color: '#e8ae88',
        count: 14,
        spread: 64,
      });
    }
  }
  if (!options.poisonTick) {
    mob.hurt = 0.32;
    if (isOrdinaryEnemy(mob)) mob.hitLoss = previousHealth - mob.health;
    if ((mob.kind === 'frog' || mob.kind === 'temple-priest') && !mob.dayKind) aggroJungleCult(world);
    if (mob.kind === 'temple-guardian') mob.awakened = true;
  }

  if (options.poisonTick) {
    // Poison damage ticks without knockback, flee resets, or white hurt flash.
  } else if (mob.kind === 'kraken') {
    mob.facing = -1;
    mob.dx = 0;
    mob.dy = 0;
    mob.flee = 0;
    releaseKrakenGrab(mob, effects);
  } else if (mob.kind === 'greatsword' || mob.kind === 'armored-skeleton' || spec.noKnockback ||
      (mob.windup > 0 && mob.windup <= spec.bracedWindup)) {
    // A braced slam still takes damage, but hitting it cannot reset the attack.
    mob.dx = 0;
    mob.dy = 0;
    mob.flee = 0;
  } else if (mob.kind === 'worm' || mob.kind === 'giant-spider') {
    mob.dx *= 0.65;
    mob.dy *= 0.65;
    mob.flee = 0;
    mob.aggroTimer = 5;
  } else if (ambientMobSpecs[mob.kind]) {
    mob.facing = dir;
    mob.dx = dir * Math.min(knockback ?? 65, 65);
    mob.dy = mob.kind === 'ambient-bat' ? Math.sin(angle) * 35 : 0;
    mob.flee = .7;
  } else if (mob.kind === 'crab') {
    mob.facing = dir;
    mob.dx = dir * (knockback ?? 95);
    mob.dy = -65;
    mob.grounded = false;
    mob.flee = 1.8;
  } else if (mob.kind === 'fish') {
    mob.facing = dir;
    const force = knockback ?? 115;
    mob.dx = Math.cos(angle) * force;
    mob.dy = Math.sin(angle) * (force * 0.74);
    mob.flee = 1.8;
  } else {
    const force = knockback ?? (mob.kind === 'shark' || mob.kind === 'pink-dolphin' ? 85 : 115);
    mob.dx = Math.cos(angle) * force;
    mob.dy = Math.sin(angle) * (force * 0.75);
    mob.flee = recoilSeconds[mob.kind] ?? 1.6;
    mob.cooldown = Math.max(mob.cooldown ?? 0, 0.9);
    if (mob.kind === 'bone-parasite') { mob.parasiteMode='stagger'; mob.parasiteTimer=.38; }
    if (mob.kind === 'mimic' && !mob.awakened) wakeMimic(world, mob, null, effects);
    if (mob.kind === 'pufferfish' && mob.health > 0) {
      mob.flee = 0;
      if ((mob.pufferState ?? 'idle') === 'idle' && (mob.exhausted ?? 0) <= 0) {
        triggerPufferfishWindup(mob);
      }
    }
  }

  const label = mob.enemyType ? mob.enemyType.name.toLowerCase() : spec.name;
  let effect;
  if (mob.health <= 0) {
    if (mob.kind === 'hollow-king' && !mob.testSpawn) {
      world.harvested.add('hollow-king');
      effects?.push({ x: mob.x, y: cy, color: '#ffc57e', count: 48, spread: 171,
        shake: { intensity: 7, duration: .55 }, message: 'The Hollow King has fallen.' });
    }
    if (isPyramidGuardian(mob) && !mob.testSpawn) {
      world.harvested.add(mob.id);
      effects?.push({ x: mob.x, y: cy, color: spec.color, count: 48, spread: 162,
        shake: { intensity: 6, duration: .58 } });
    }
    if (mob.kind === 'gatekeeper' && !mob.testSpawn) {
      world.gatekeeperDefeated = true;
      world.gatekeeperGrab = null;
      effects?.push({ x: mob.x, y: cy, color: '#eac78b', count: 65, spread: 240,
        shake: { intensity: 13, duration: 1.15 }, message: 'The Gatekeeper has fallen. The Undergrounds are open.' });
    }
    if (mob.kind === 'false-warden' && !mob.testSpawn) {
      if (world.coliseumTrial) {
        world.coliseumTrial.wardenDefeated = true;
        world.coliseumTrial.wayfarerLit = true;
      }
      effects?.push({
        x: mob.x, y: cy, color: '#e8ae88', count: 32, spread: 130,
        shake: { intensity: 7, duration: 0.55 }, message: 'False Warden has fallen!',
      });
    }
    if (mob.kind === 'false-wayfarer' && !mob.testSpawn) {
      if (world.coliseumTrial) {
        world.coliseumTrial.wayfarerDefeated = true;
        world.coliseumTrial.scholarLit = true;
      }
      effects?.push({
        x: mob.x, y: cy, color: '#b4dda1', count: 32, spread: 130,
        shake: { intensity: 7, duration: 0.55 }, message: 'False Wayfarer has fallen!',
      });
    }
    if (mob.kind === 'false-scholar' && !mob.testSpawn) {
      if (world.coliseumTrial) world.coliseumTrial.scholarDefeated = true;
      effects?.push({
        x: mob.x, y: cy, color: '#ceaff2', count: 32, spread: 130,
        shake: { intensity: 7, duration: 0.55 }, message: 'False Scholar has fallen!',
      });
    }
    if (mob.kind === 'temple-priest' && !mob.testSpawn) {
      effects?.push({
        x: mob.x, y: cy, color: '#78f5ae', count: 48, spread: 180,
        shake: { intensity: 9, duration: 0.85 }, message: 'The Idol High Priest has fallen!',
      });
    }
    if (mob.kind === 'bone-parasite' && !mob.testSpawn) world.harvested.add('leviathan-bell');
    if (FALSE_CHAMPION_KINDS.has(mob.kind)) {
      mob.dying = true;
      mob.dissolveTime = 0;
      mob.dissolveDuration = FALSE_CHAMPION_DISSOLVE_SECONDS;
      mob.dx = 0;
      mob.dy = 0;
      mob.windup = 0;
      mob.cleave = 0;
      mob.slash = 0;
      mob.bowWindup = 0;
      mob.strike = 0;
      mob.scepterWindup = 0;
      mob.codexWindup = 0;
      mob.slamWave = null;
      mob.wardenAttack = null;
      mob.battleTemper = false;
      mob.rageTime = 0;
      mob.rageCast = 0;
      mob.rageHealFlash = 0;
    } else if (isPyramidGuardian(mob) || mob.kind === 'gatekeeper' || mob.kind === 'hollow-king' || mob.kind === 'bone-parasite' || mob.enemyType || mob.krakenMinion || mob.ghostMinion || mob.pirateCrew || (mob.testSpawn && mob.kind !== 'kraken')) {
      const index = world.mobs.indexOf(mob);
      if (index !== -1) world.mobs.splice(index, 1);
    } else if (mob.kind !== 'kraken') {
      mob.respawn = mob.respawnDelay ?? 45;
    }
    const rewardType = mobSoulReward(mob);
    let soulReward;
    if (rewardType) {
      world.soulRewards ??= [];
      soulReward={ id: mob.id ?? mob.kind + ':' + Math.floor(mob.homeX || mob.x), type: rewardType };
      if (world.shareSoulReward?.(soulReward)) soulReward = undefined;
      else world.soulRewards.push(soulReward);
    }
    if (mob.kind === 'kraken') {
      clearKrakenState(mob);
      mob.windup = 0;
      mob.deathTime = KRAKEN_DEATH_DURATION;
      mob.deathImploded = false;
      if (!mob.testSpawn) world.krakenDefeated = true;
      removeKrakenMinions(world);
    }
    if (mob.kind === 'ghost' && mob.resident) removeGhostMinions(world, mob.id);
    const drop = rollMobLoot(mob, options.random ?? Math.random);
    const gem = !mob.ghostMinion && !mob.krakenMinion ? rollHeartGemstone(options.random ?? Math.random) : null;
    if (gem) {
      const rare = { x: mob.x, y: cy, color: "#ff7f9c", count: 20, spread: 44, message: "An ancient heart gleams!", drop: gem };
      if (!(options.poisonTick && mob.combatLastHitter && world.combatPoisonReward?.(mob.combatLastHitter, rare))) effects?.push(rare);
    }
    effect = {
      x: mob.x,
      y: cy,
      material: spec.material,
      color: spec.color,
      count: ambientMobSpecs[mob.kind] ? 4 : 14,
      spread: ambientMobSpecs[mob.kind] ? 22 : 72,
      message: 'Defeated ' + label + '!',
      ...(drop ? { drop } : {}),
    };
    if (isOrdinaryEnemy(mob)) {
      const fallen = { kind: mob.kind, x: mob.x, y: cy };
      raiseShade(world.maskWearer ?? options.attacker, world.zone, fallen, options.random);
      if (world.combatTargets) effect.fallen = fallen;
    }
    if(options.poisonTick && mob.combatLastHitter && world.combatPoisonReward?.(mob.combatLastHitter,effect,soulReward)){
      delete effect.drop;
      if(soulReward)world.soulRewards.splice(world.soulRewards.indexOf(soulReward),1);
    }
  } else if (options.poisonTick) {
    effect = {
      x: mob.x,
      y: cy,
      color: '#79d956',
      count: 4,
      spread: 36,
    };
  } else {
    effect = {
      x: mob.x,
      y: cy,
      material: spec.material,
      color: spec.color,
      count: ambientMobSpecs[mob.kind] ? 3 : mob.kind === 'squid' ? 12 : 7,
      spread: ambientMobSpecs[mob.kind] ? 22 : 58,
      damageOnBar: mob.hitLoss > 0,
      message: 'Hit ' + label + ' (' + formatMobHp(mob.health) + '/' + formatMobHp(mob.maxHealth) + ' HP)',
    };
  }
  if (mob.kind === 'kraken' && options.impact && mob.health > 0) {
    effect.x = options.impact.x;
    effect.y = options.impact.y;
  }
  effects?.push(effect);
  return effect;
}

export function targetMobAt({ world, player }, wx, wy) {
  let best = null;
  let bestDist = Infinity;
  for (const mob of world.mobs) {
    if (mob.health <= 0 || mob.respawn > 0) continue;
    const maxRange = mob.kind === 'kraken' ? 8 * TILE : 5 * TILE;
    const segments = combatSegments(mob);
    // Arms and tails can be in reach even when their origin is far away.
    if (!segments && Math.abs(mob.x - player.x) > maxRange) continue;
    const spec = mobSpec(mob);
    if (!spec) continue;
    const points = segments ?? [{ x: mob.x, y: mob.y + spec.centerY, radius: spec.radius }];
    for (const pt of points) {
      if (Math.abs(wx - pt.x) > pt.radius + 12) continue;
      const pointerDist = Math.hypot(wx - pt.x, wy - pt.y);
      const playerDist = Math.hypot(pt.x - player.x, pt.y - (player.y + 11));
      const reach = maxRange + (mob.kind === 'kraken' ? pt.radius : 0);
      if (pointerDist <= pt.radius + 12 && playerDist <= reach && pointerDist < bestDist) {
        best = mob;
        bestDist = pointerDist;
      }
    }
  }
  return best;
}

export function resetHostiles(world) {
  if (world.projectiles) world.projectiles.length = 0;
  world.jungleCultAggro = false;
  world.gatekeeperGrab = null;
  removeKrakenMinions(world);
  removeGhostMinions(world);
  for (let i = world.mobs.length - 1; i >= 0; i--) {
    if (isPyramidGuardian(world.mobs[i])) world.mobs.splice(i, 1);
  }
  for (const mob of world.mobs) {
    if (mob.kind === 'kraken' && (mob.health <= 0 || world.krakenDefeated)) continue;
    if ((seaEnemySpecs[mob.kind] || caveEnemySpecs[mob.kind] || jungleEnemySpecs[mob.kind] || mob.kind === 'ghost') && !(mob.respawn > 0)) {
      if (mob.dayKind && mob.kind !== mob.dayKind) {
        mob.kind = mob.dayKind;
        mob.maxHealth = mobSpecs[mob.dayKind].maxHealth;
      }
      Object.assign(mob, {
        x: mob.homeX,
        y: mob.homeY,
        dx: 0,
        dy: 0,
        flee: 0,
        cooldown: 0,
        rooted: 0,
        rootLift: 0,
        blind: 0,
        ghostAttack: null, ghostTimer: 0, ghostHit: false, ghostSummonCooldown: 0, ghostSummonSerial: 0,
        health: mob.maxHealth,
        attackTimer: 1.4 + (mob.phase % 1.5),
        windup: 0,
        minerSwing: null,
        spearThrust: null,
        spearHit: false,
        clawSlash: null,
        clawHit: false,
        tongue: null,
        biteTimer: 0,
        biteHit: false,
        awakened: false,
        leapCooldown: 0,
        segments: null,
        praying: (mob.kind === 'frog' || mob.kind === 'temple-priest') && !mob.dayKind,
        cultAggro: false,
        hammerSlam: 0, greatswordSwing: null, morningstarWindup: null, flail: null,
        slamFlash: 0,
        cleaveTimer: 0,
        pendingBurst: false,
        orbWindup: 0,
        waveWindup: 0,
        blinkFlash: 0,
        retreatTimer: 0,
        biteCooldown: 0,
        biteFlash: 0,
        facing: mob.kind === 'mimic' ? 1 : mob.kind === 'frog' && !mob.dayKind ? idolFacing(mob.homeX) : (mob.facing ?? 1),
        jumpCooldown: 0,
        airDx: 0,
        lastSeenPlayer: null,
        dash: 0,
        dashDx: 0,
        dashDy: 0,
        shock: 0,
        shockHit: false,
        burstCount: 0,
        falseScholarAttack: null,
        hyperBeamTime: 0,
        hyperBeam: null,
        beastDrinkTime: 0,
        beastTime: 0,
        feastSelecting: 0,
        feastCycle: 0,
        feastTarget: null,
        feastPulse: null,
        spinachTime: 0,
        carrotTime: 0,
      });
      if (mob.kind === 'kraken') clearKrakenState(mob);
      if (mob.kind === 'gatekeeper') resetGatekeeper(mob);
      if (mob.kind === 'ceiling-stalker') Object.assign(mob, { grounded:false, airborne:false, hurt:0 });
      if (mob.kind === 'bone-parasite') resetBoneParasite(mob);
    }
  }
}
