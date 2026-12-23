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
let shipHistory;
let gateGrab = false;
let blastHistory = new Map();
let clock = 0;
let alertAfter = 0;
let emitterSerial = 0;
const emitters = new WeakMap();

function kindFor(mob) {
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

function eventFor(mob, action) {
  const kind = kindFor(mob);
  const id = cueFor(kind, action);
  if (!catalog[id]) return null;
  const atTip = kind === 'kraken' && !mob.devour && (action === 'grab' || action === 'release' || action === 'tackle');
  const { x, y } = atTip && mob.tentacleTarget ? mob.tentacleTarget : mob;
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

const fields = [
  'windup', 'attackTimer', 'cooldown', 'dash', 'shock', 'flee', 'biteTimer', 'biteFlash',
  'minerSwing', 'spearThrust', 'clawSlash', 'tongue', 'slamFlash', 'cleaveTimer',
  'webCooldown', 'wasInSolid', 'aggroTimer', 'burstCount', 'venomIn', 'awakened',
  'cultAggro', 'engaged', 'pufferState', 'airborne', 'naturalBreach', 'breachingUp',
  'attackMode', 'gatePhase', 'gateKind', 'gateEnraged', 'enraged', 'stance',
  'territoryWarning', 'strikeImpact', 'grabbing', 'deathImploded', 'parasiteMode', 'parasiteAttack',
  'rageCast', 'battleTemper', 'counterTime', 'counterFlash', 'markArmed', 'beastDrinkTime',
  'feastSelecting', 'orbWindup', 'waveWindup', 'blinkFlash', 'pendingBurst',
  'ghostAttack', 'ghostTimer', 'ghostSummonSerial', 'atHelm', 'respawn', 'health',
];

function snapshot(mob, near) {
  const state = { kind: kindFor(mob), near, devour: mob.devour?.phase };
  for (const field of fields) state[field] = mob[field];
  const attack = mob.wardenAttack ?? mob.wayfarerAttack ?? mob.falseScholarAttack;
  state.championAttack = attack?.kind;
  state.championOverdraw = Boolean(attack?.overdraw);
  return state;
}

const positive = value => Number(value) > 0;
const rose = (a, b, key) => !positive(a[key]) && positive(b[key]);
const ended = (a, b, key) => positive(a[key]) && !positive(b[key]);
const began = (a, b, key) => a[key] == null && b[key] != null;
const changedTo = (a, b, key, value) => a[key] !== value && b[key] === value;

function telegraphed(before, after) {
  if (after.kind === 'pirate-captain' && after.atHelm) return false;
  return rose(before, after, 'windup') || rose(before, after, 'orbWindup') ||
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
      if (rose(a,b,'strikeImpact') && b.attackMode === 'tackle') return 'tackle';
      if (ended(a,b,'windup')) {
        if (a.attackMode === 'grab' || a.attackMode === 'tackle') return 'attack';
        if (['summon','ink-burst'].includes(a.attackMode)) return a.attackMode;
      }
      if (changedTo(a,b,'stance','surfaced')) return 'breach';
      if (changedTo(a,b,'stance','submerged')) return 'dive';
      if ((a.territoryWarning ?? 0) < .42 && b.territoryWarning >= .42) return 'territory';
      break;
    case 'gatekeeper':
      if (rose(a,b,'gateEnraged')) return 'enrage';
      if (changedTo(a,b,'gatePhase','impact')) return b.gateKind;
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
    shipHistory = undefined;
    gateGrab = false;
    blastHistory = new Map();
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
    const current = snapshot(mob, near);
    history.set(mob, current);
    if (previous && !switched) {
      const special = specialAction(previous, current);
      // Krakens have a delayed implosion after the lethal hit; other dead bodies are silent.
      if (special === 'implosion' || (mob.health > 0 && !mob.respawn && previous.health > 0)) {
        if (previous.kind !== current.kind && current.kind === 'frog') audible(eventFor(mob, 'transform'), player, play);
        else if (special) audible(eventFor(mob, special), player, play);
        else if (telegraphed(previous, current)) audible(eventFor(mob, 'telegraph'), player, play);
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
  const ship = world.pirates?.ship;
  if (ship) {
    const current = { id: ship.id, fuse: ship.fuse, recoil: ship.recoil, sinking: ship.sinking };
    const captain = world.mobs.find(mob => mob.kind === 'pirate-captain' && mob.pirateShipId === ship.id);
    const emitter = captain ?? { kind: 'pirate-captain', id: ship.id, x: ship.x, y: ship.y };
    if (shipHistory?.id === current.id && !switched) {
      const action = rose(shipHistory, current, 'sinking') ? 'sink'
        : rose(shipHistory, current, 'recoil') ? 'cannon' : rose(shipHistory, current, 'fuse') ? 'fuse' : null;
      if (action) audible(eventFor(emitter, action), player, play);
    }
    shipHistory = current;
  } else shipHistory = undefined;

  const nextBlasts = new Map();
  for (const blast of world.pirates?.blasts ?? []) {
    const key = blast.kind + ':' + Math.round(blast.x) + ':' + Math.round(blast.y);
    const previousAge = blastHistory.get(key);
    nextBlasts.set(key, blast.age);
    // The host advances blast ages and replicates the same state to guests.
    if (!switched && blast.age < .3 && (previousAge === undefined || blast.age + .1 < previousAge)) {
      const action = blast.kind === 'splash' ? 'cannon-splash' : 'cannon-impact';
      audible(eventFor({ kind: 'pirate-captain', id: key, x: blast.x, y: blast.y }, action), player, play);
    }
  }
  blastHistory = nextBlasts;
}
