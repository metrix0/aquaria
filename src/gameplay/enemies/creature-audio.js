import { catalog } from '../../audio/catalog.js';
import { playSound } from '../../audio/engine.js';

const peaceful = new Set(['ambient-ant', 'ambient-spider', 'ambient-bat', 'fish', 'crab', 'mermaid']);
export function isPeacefulCreature(mob) {
  return peaceful.has(mob.kind) && !mob.enemyType;
}

const eventsByWorld = new WeakMap();
const replicaHealth = new WeakMap();
let activeWorld;
let history = new WeakMap();
let gateGrab = false;
let clock = 0;
let alertAfter = 0;
let emitterSerial = 0;
const emitters = new WeakMap();

function kindFor(mob) {
  if (mob.kind === 'sawfish') return 'shark';
  if (mob.kind === 'volt-angler') return 'jellyfish';
  if (mob.kind === 'ghost' && mob.resident) return 'captain-ghost';
  if (mob.kind === 'fish' && mob.enemyType) {
    const name = mob.enemyType.name;
    if (name === 'Reef snapper') return 'reef-snapper';
    if (name === 'Lanternfish') return 'lanternfish';
  }
  return mob.kind;
}

function cueFor(kind, action) {
  const boss = 'sfx.boss.' + kind + '.' + action;
  return catalog[boss] ? boss : 'sfx.creature.' + kind + '.' + action;
}

function emitterFor(mob) {
  if (mob.id != null) return String(mob.id);
  if (!emitters.has(mob)) emitters.set(mob, 'creature-' + ++emitterSerial);
  return emitters.get(mob);
}

function eventFor(mob, action, listener) {
  const kind = kindFor(mob);
  const id = kind === 'mimic' && action === 'wake' ? 'sfx.world.mimic.open' : cueFor(kind, action);
  if (!catalog[id]) return null;
  const atTip = kind === 'kraken' && !mob.devour && (action === 'grab' || action === 'release' || action === 'tackle');
  let { x, y } = atTip && mob.tentacleTarget ? mob.tentacleTarget : mob;
  // At arena edges the caster can be almost inaudible. Localize the warning
  // to the locked strike, with a single rupture cue per listener.
  if (kind === 'gatekeeper' && listener && mob.gateKind === 'eruption' && mob.gateMarks?.length &&
      (action === 'telegraph' || action === 'eruption')) {
    x = mob.gateMarks.reduce((a, b) => Math.abs(b - listener.x) < Math.abs(a - listener.x) ? b : a);
  } else if (kind === 'kraken' && action === 'telegraph' && mob.aim &&
      ['grab', 'tackle', 'smash', 'geysers'].includes(mob.attackMode)) {
    ({ x, y } = mob.aim);
  }
  return { id, emitter: emitterFor(mob), position: { x, y }, time: performance.now() };
}

// Record confirmed events before the entity can be removed or reset. The active world's
// simulation consumer checks locality and freshness, so off-zone host AI stays inaudible.
export function queueCreatureSound(world, mob, action) {
  const event = eventFor(mob, action);
  if (!event) return;
  const queue = eventsByWorld.get(world) ?? [];
  queue.push(event);
  if (queue.length > 64) queue.shift();
  eventsByWorld.set(world, queue);
}

export function queueCreatureDamage(world, mob, previousHealth, poisonTick) {
  if (mob.health >= previousHealth) return;
  if (mob.health <= 0) queueCreatureSound(world, mob, 'death');
  else if (!poisonTick) queueCreatureSound(world, mob, 'hit');
}

// Track the host's confirmed values independently of the guest's predicted hit flash.
export function receiveCreatureHealth(world, mob) {
  let health = replicaHealth.get(world);
  if (!health) replicaHealth.set(world, health = new Map());
  const previous = health.get(mob.id);
  if (previous?.health > 0) queueCreatureDamage(world, mob, previous.health, false);
  health.set(mob.id, { health: mob.health, mob: { id: mob.id, kind: mob.kind, resident: mob.resident,
    enemyType: mob.enemyType, x: mob.x, y: mob.y }, seen: performance.now() });
}

export function receiveCreatureDefeat(world, id, effect) {
  const previous = replicaHealth.get(world)?.get(id);
  if (!previous || previous.health <= 0) return;
  previous.health = 0;
  queueCreatureSound(world, { ...previous.mob, x: effect.x, y: effect.y }, 'death');
}

export function pruneCreatureHealth(world, ids) {
  const health = replicaHealth.get(world);
  if (health) for (const [id, entry] of health) {
    if (!ids.has(id) && performance.now() - entry.seen > 15000) health.delete(id);
  }
}

// Capture the same state on every tick without building a dictionary of
// dynamic properties for every audible creature.
function snapshot(mob, kind, near) {
  const attack = mob.wardenAttack ?? mob.wayfarerAttack ?? mob.falseScholarAttack;
  return {
    kind, near, devour: mob.devour?.phase,
    windup: mob.windup, attackTimer: mob.attackTimer, cooldown: mob.cooldown,
    dash: mob.dash, shock: mob.shock, flee: mob.flee, biteTimer: mob.biteTimer, biteFlash: mob.biteFlash,
    minerSwing: mob.minerSwing, spearThrust: mob.spearThrust, clawSlash: mob.clawSlash, tongue: mob.tongue,
    slamFlash: mob.slamFlash, cleaveTimer: mob.cleaveTimer, webCooldown: mob.webCooldown,
    wasInSolid: mob.wasInSolid, aggroTimer: mob.aggroTimer, burstCount: mob.burstCount,
    venomIn: mob.venomIn, awakened: mob.awakened, cultAggro: mob.cultAggro, engaged: mob.engaged,
    pufferState: mob.pufferState, airborne: mob.airborne, naturalBreach: mob.naturalBreach, breachingUp: mob.breachingUp,
    attackMode: mob.attackMode, gatePhase: mob.gatePhase, gateKind: mob.gateKind, gateEnraged: mob.gateEnraged,
    enraged: mob.enraged, stance: mob.stance, territoryWarning: mob.territoryWarning,
    strikeImpact: mob.strikeImpact, grabbing: mob.grabbing, deathImploded: mob.deathImploded,
    parasiteMode: mob.parasiteMode, parasiteAttack: mob.parasiteAttack,
    leaping: mob.leaping, rageCast: mob.rageCast, battleTemper: mob.battleTemper,
    counterTime: mob.counterTime, counterFlash: mob.counterFlash, markArmed: mob.markArmed,
    beastDrinkTime: mob.beastDrinkTime, feastSelecting: mob.feastSelecting,
    orbWindup: mob.orbWindup, waveWindup: mob.waveWindup, blinkFlash: mob.blinkFlash, pendingBurst: mob.pendingBurst,
    ghostAttack: mob.ghostAttack, ghostTimer: mob.ghostTimer, ghostSummonSerial: mob.ghostSummonSerial,
    atHelm: mob.atHelm, respawn: mob.respawn, health: mob.health,
    championAttack: attack?.kind, championOverdraw: Boolean(attack?.overdraw),
  };
}

const positive = value => Number(value) > 0;
const rose = (a, b, key) => !positive(a[key]) && positive(b[key]);
const ended = (a, b, key) => positive(a[key]) && !positive(b[key]);
const began = (a, b, key) => a[key] == null && b[key] != null;
const changedTo = (a, b, key, value) => a[key] !== value && b[key] === value;

function telegraphed(before, after) {
  if (after.kind === 'pirate-captain' && after.atHelm) return false;
  return rose(before, after, 'windup') || rose(before, after, 'orbWindup') ||
    (after.kind === 'false-warden' && rose(before, after, 'leaping')) ||
    rose(before, after, 'waveWindup') || changedTo(before, after, 'gatePhase', 'windup') ||
    changedTo(before, after, 'parasiteMode', 'windup') || changedTo(before, after, 'pufferState', 'windup') ||
    (before.ghostAttack !== after.ghostAttack && after.ghostAttack === 'hand');
}

function specialAction(a, b) {
  switch (b.kind) {
    case 'kraken':
      if (rose(a,b,'enraged')) return 'enrage';
      if (rose(a,b,'deathImploded')) return 'implosion';
      if (a.devour !== b.devour) {
        if (b.devour === 'lash') return 'devour-lash';
        if (b.devour === 'wrap') return 'grab';
        if (b.devour === 'pull') return 'devour-pull';
        if (a.devour === 'pull' && b.health > 0) return 'release';
      }
      if (a.grabbing && !b.grabbing && b.health > 0) return 'release';
      if (rose(a,b,'grabbing')) return 'grab';
      if (rose(a,b,'strikeImpact') && ['tackle','smash'].includes(b.attackMode)) return 'tackle';
      if (ended(a,b,'windup')) {
        if (a.attackMode === 'geysers') return 'breach';
        if (['grab','tackle','smash'].includes(a.attackMode)) return 'attack';
        if (['summon','ink-burst'].includes(a.attackMode)) return a.attackMode;
      }
      if (changedTo(a,b,'stance','surfaced')) return 'breach';
      if (changedTo(a,b,'stance','submerged')) return 'dive';
      if ((a.territoryWarning ?? 0) < .42 && b.territoryWarning >= .42) return 'territory';
      break;
    case 'gatekeeper':
      if (rose(a,b,'gateEnraged')) return 'enrage';
      if (changedTo(a,b,'gatePhase','impact')) return b.gateKind === 'crush' ? 'fist' : b.gateKind;
      break;
    case 'bone-parasite':
      if (changedTo(a,b,'parasiteMode','strike')) return b.parasiteAttack;
      break;
    case 'false-warden':
      if (rose(a,b,'battleTemper')) return 'enrage';
      if (rose(a,b,'rageCast')) return 'rage';
      if (b.championAttack === 'slam' && a.championAttack !== 'slam') return 'slam';
      if (ended(a,b,'windup') && ['bash','cleave'].includes(a.championAttack) && b.championAttack) return a.championAttack;
      break;
    case 'false-wayfarer':
      if (rose(a,b,'counterFlash')) return 'counter';
      if (rose(a,b,'markArmed')) return 'mark';
      if (ended(a,b,'windup')) {
        if (a.championAttack === 'bow' && b.attackTimer > a.attackTimer) return a.championOverdraw ? 'overdraw' : 'arrow';
        if (a.championAttack === 'horizon' && b.attackTimer > a.attackTimer) return 'horizon';
        if (b.championAttack === 'slash') return 'slash';
      }
      break;
    case 'false-scholar':
      if (rose(a,b,'beastDrinkTime')) return 'beast';
      if (rose(a,b,'feastSelecting')) return 'feast';
      if (ended(a,b,'windup')) {
        if (b.championAttack === 'scepter-strike') return 'strike';
        if (b.attackTimer > a.attackTimer) {
          if (a.championAttack === 'scepter') return 'bolt';
          if (a.championAttack === 'codex') return 'orb';
          if (a.championAttack === 'hyper-beam') return 'hyper-beam';
        }
      }
      break;
    case 'captain-ghost':
      if ((b.ghostSummonSerial ?? 0) > (a.ghostSummonSerial ?? 0)) return 'summon';
      if (a.ghostAttack === 'hand' && a.ghostTimer > .28 && (b.ghostAttack === 'recover' || b.ghostTimer <= .28)) return 'hand';
      break;
    case 'temple-priest':
      if (rose(a,b,'enraged')) return 'enrage';
      if (rose(a,b,'blinkFlash')) return 'blink';
      if (ended(a,b,'orbWindup') && b.attackTimer > a.attackTimer) return 'orb';
      if (ended(a,b,'waveWindup') && b.attackTimer > a.attackTimer) return 'wave';
      break;
    case 'temple-guardian':
      if (rose(a,b,'cleaveTimer')) return 'cleave';
      if (a.pendingBurst && !b.pendingBurst && b.attackTimer > a.attackTimer) return 'burst';
      break;
    case 'jade-serpent':
      if (rose(a,b,'biteFlash')) return 'bite';
      break;
    case 'giant-spider':
      if (a.wasInSolid !== b.wasInSolid && a.wasInSolid != null) return 'burrow';
      if ((b.webCooldown ?? 0) > (a.webCooldown ?? 0) && positive(a.windup)) return 'web';
      break;
    case 'worm':
      if (a.wasInSolid !== b.wasInSolid && a.wasInSolid != null) return 'burrow';
      break;
    case 'pufferfish':
      if (changedTo(a,b,'pufferState','inflated')) return 'inflate';
      if (changedTo(a,b,'pufferState','deflating')) return 'deflate';
      break;
    case 'pink-dolphin':
      if (rose(a,b,'airborne')) return b.naturalBreach ? 'breach' : 'leap';
      break;
    case 'hollow-king':
      if (rose(a,b,'shock')) return 'fissure';
      break;
    case 'ceiling-stalker':
      if (rose(a,b,'airborne')) return 'drop';
      break;
    case 'crystal-mimic':
    case 'mimic':
      if (rose(a,b,'awakened')) return 'wake';
      break;
    case 'jellyfish':
      if (rose(a,b,'shock')) return 'shock';
      break;
    case 'scorpion':
      if (ended(a,b,'venomIn')) return 'venom';
      break;
    case 'mermaid':
      if (rose(a,b,'flee')) return 'flee';
      break;
    default:
      break;
  }
  return null;
}

function attackReleased(a, b) {
  // The Kraken resets its timer at the end of recovery, well after the strike.
  if (b.kind === 'kraken' || peaceful.has(b.kind) || (b.kind === 'pirate-captain' && b.atHelm)) return false;
  // These enemies also reset timers on wake, landing or interruption.
  // Reserve their release sounds for the actual attack motion.
  if (b.kind === 'ceiling-stalker') return rose(a,b,'biteTimer');
  if (b.kind === 'lantern-keeper') return rose(a,b,'shock');
  if (b.kind === 'chained-knight' || b.kind === 'hollow-king' || b.kind === 'crystal-mimic') return rose(a,b,'dash');
  if (rose(a,b,'dash') || rose(a,b,'biteTimer') || rose(a,b,'biteFlash') || rose(a,b,'slamFlash') ||
      rose(a,b,'cleaveTimer') || began(a,b,'minerSwing') || began(a,b,'spearThrust') ||
      began(a,b,'clawSlash') || began(a,b,'tongue')) return true;
  if (changedTo(a,b,'ghostAttack','dash')) return true;
  if ((b.burstCount ?? 0) > (a.burstCount ?? 0)) return true;
  // Attack cooldowns are armed by the actual release, as opposed to a cancelled windup.
  if ((b.attackTimer ?? 0) > (a.attackTimer ?? 0) + .12 && (!b.windup || b.kind === 'blood-bat')) return true;
  return ended(a,b,'windup') && (b.cooldown ?? 0) > (a.cooldown ?? 0) + .1;
}

function audible(event, player, play) {
  if (!event || performance.now() - event.time > 500) return;
  const cue = catalog[event.id];
  if (Math.hypot(event.position.x - player.x, event.position.y - (player.y + player.height / 2)) >= cue.radius) return;
  play(event.id, { position: event.position, emitter: event.emitter });
}

/** Read discrete gameplay edges after simulation, using the same route for host and
 * reconciled guest entities. No rendering hooks, polling audio loops or gameplay mutations. */
export function stepCreatureAudio(game, dt, playing, play = playSound) {
  const { world, player } = game;
  const switched = activeWorld !== world;
  if (switched || !playing) {
    activeWorld = world;
    history = new WeakMap();
    gateGrab = false;
    alertAfter = clock;
  }
  clock += dt;
  const queue = eventsByWorld.get(world);
  eventsByWorld.delete(world);
  if (!playing) return;
  if (!switched && queue) for (const event of queue) audible(event, player, play);

  for (const mob of world.mobs ?? []) {
    // Cheap squared-distance cull before allocating snapshots or resolving IDs.
    const dx = mob.x - player.x, dy = mob.y - (player.y + player.height / 2);
    const d2 = dx * dx + dy * dy;
    const range = mob.kind === 'kraken' ? catalog['sfx.creature.kraken.telegraph'].radius : 600;
    if (d2 > range * range) {
      history.delete(mob);
      continue;
    }
    const kind = kindFor(mob);
    if (!catalog[cueFor(kind, 'idle')]) continue;
    const d = Math.sqrt(d2);
    const previous = history.get(mob);
    const near = d < (peaceful.has(kind) ? 110 : 215);
    const current = snapshot(mob, kind, near);
    history.set(mob, current);
    if (previous && !switched) {
      const special = specialAction(previous, current);
      // Krakens have a delayed implosion after the lethal hit; other dead bodies are silent.
      if (special === 'implosion' || (mob.health > 0 && !mob.respawn && previous.health > 0)) {
        if (previous.kind !== current.kind && current.kind === 'frog') audible(eventFor(mob, 'transform'), player, play);
        else if (special) audible(eventFor(mob, special, player), player, play);
        else if (telegraphed(previous, current)) audible(eventFor(mob, 'telegraph', player), player, play);
        else if (attackReleased(previous, current)) audible(eventFor(mob, 'attack'), player, play);
        else if (near && !previous.near && !peaceful.has(kind) &&
                 (current.engaged || current.awakened || current.aggroTimer > 0 || current.cultAggro) && clock >= alertAfter) {
          audible(eventFor(mob, 'alert'), player, play);
          alertAfter = clock + 4;
        }
      }
    }
  }

  const grab = world.gatekeeperGrab;
  if (grab && !gateGrab && !switched) {
    const gate = world.mobs.find(mob => mob.kind === 'gatekeeper');
    if (gate) audible(eventFor({ ...gate, x: grab.x, y: grab.y }, 'grab'), player, play);
  }
  gateGrab = Boolean(grab);
}
