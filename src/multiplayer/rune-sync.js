import { canReachRune, POWERS } from '../gameplay/runes.js';
import { validMember } from './crew.js';

// The host seals a shared stone once, recording who was present. Each character
// spends their own invitation locally. Receiving the same snapshot cannot grant
// a second level, and a late joiner only sees a spent stone.
export function createRuneSync({ game, host, self, send, peer, show, dismiss, awaken, notice, save, authority,
  canShow = () => true, setPending = () => {} }) {
  const world = game.worlds.overworld;
  const member = game.progress.crew?.id ?? self;
  const pending = new Map();
  const later = new Set();
  let active, nextPing = 0, nextSnapshot = 0;
  function persist() { game.dirty = true; save(); }
  function display() {
    if (active || game.player.downed || !canShow()) return;
    for (const rune of pending.values()) {
      if (later.has(rune.id)) continue;
      active = { id:rune.id, stage:'reading', shared:true };
      setPending(false);
      show(rune);
      return;
    }
    setPending(pending.size > 0);
  }
  function remember(rune, receipt) {
    if (!Array.isArray(receipt.party) || !receipt.party.includes(member)) return;
    // A retired stone's receipt can move to a different slot with different
    // offers. The token still identifies the same shared awakening.
    const picked = Object.values(game.progress.crew?.picks ?? {}).find(pick => pick.token === receipt.token);
    if (picked && Object.hasOwn(POWERS, picked.power)) {
      rune.receipt = { ...receipt, power:picked.power };
    } else pending.set(rune.id, rune);
  }
  for (const rune of world.runes.values()) if (rune.receipt) remember(rune,rune.receipt);

  function flash(rune, target) {
    rune.flash = { at:performance.now(), x:target?.x ?? rune.x, y:target?.y ?? rune.y-24,
      recipient:target?.recipient, local:target?.recipient === self };
    awaken?.(rune);
  }
  function accept(id, receipt, target, live) {
    const rune = world.runes.get(id);
    if (!rune || !receipt || !rune.offers.includes(receipt.power) ||
        typeof receipt.token !== 'string' || receipt.token.length > 80) return;
    if (receipt.party && (!Array.isArray(receipt.party) || receipt.party.length > 65 ||
        !receipt.party.every(validMember))) return;
    if (active?.stage === 'opening' && active.id === id) active = null;
    if (!rune.receipt) {
      rune.receipt = receipt;
      remember(rune, receipt);
      persist();
      // A spectator sees the stone break once. Each participant gets their
      // own awakening in the color they select, even if they chose later.
      if (live && !pending.has(id)) flash(rune,target);
    }
    display();
  }
  function activate(sender, msg) {
    const rune = world.runes.get(msg.id);
    if (!rune || !validMember(msg.token)) return;
    if (rune.receipt) {
      send({type:'spent',id:rune.id,receipt:rune.receipt});
      return;
    }
    const actor = sender === self ? game.player : peer(sender);
    if (!canReachRune(actor,rune) || (sender === self && game.world !== world)) {
      send({type:'denied',target:sender,id:rune.id,token:msg.token});
      return;
    }
    const party = [...new Set([member,actor.member,...(game.wayfarerPeersAll ?? []).map(p=>p.member)].filter(validMember))];
    const receipt = {token:msg.token,power:rune.offers[0],party};
    const point = {recipient:sender, x:actor.targetX ?? actor.x, y:(actor.targetY ?? actor.y)+actor.height/2};
    accept(rune.id,receipt,point,true);
    send({type:'spent',id:rune.id,receipt,point,live:true});
  }
  function request() {
    const msg = {type:'request',id:active.id,token:active.token};
    if (host) activate(self,msg); else send(msg);
  }
  function cancel() {
    if (active?.shared) later.add(active.id);
    active = null;
    setPending(pending.size > 0);
  }
  return {
    open(rune) {
      if (active || rune.receipt || game.world !== world || !canReachRune(game.player,rune)) return;
      if (self === 'solo') {
        active = {id:rune.id,stage:'reading'};
        show(rune);
        return;
      }
      active = {id:rune.id,token:crypto.randomUUID(),stage:'opening',started:performance.now()};
      request();
    },
    choose(power) {
      if (active?.stage !== 'reading') return;
      const rune = world.runes.get(active.id);
      if (!rune?.offers.includes(power) || game.player.downed) return;
      if (active.shared) {
        if (!pending.delete(rune.id)) return;
        const pick = {token:rune.receipt.token,power};
        (game.progress.crew.picks ??= {})[rune.id] = pick;
        rune.receipt = { ...rune.receipt, power };
      } else {
        if (rune.receipt || game.world !== world || !canReachRune(game.player,rune)) {
          cancel(); dismiss(); return;
        }
        rune.receipt = {token:crypto.randomUUID(),power};
      }
      const levels = game.progress.runes ??= {};
      game.player.runes = levels;
      levels[power] = (levels[power] ?? 0) + 1;
      active = null;
      persist();
      dismiss();
      notice(POWERS[power].name + ' · Level ' + levels[power]);
      if (game.world === world && canReachRune(game.player,rune)) {
        flash(rune,{recipient:self,x:game.player.x,y:game.player.y+game.player.height/2});
      }
    },
    cancel,
    resume() { later.clear(); display(); },
    receive(sender,msg) {
      if (!msg || (msg.target && msg.target !== self)) return;
      if (host) {
        if (msg.type === 'request') activate(sender,msg);
        return;
      }
      if (sender !== authority()) return;
      if (msg.type === 'snapshot') {
        for (const [id,receipt] of Object.entries(msg.stones ?? {})) accept(id,receipt);
      } else if (msg.type === 'spent') {
        accept(msg.id,msg.receipt,msg.point,msg.live);
      } else if (msg.type === 'denied' && active?.stage === 'opening' && active.token === msg.token) {
        cancel(); notice('The tide stone is out of reach.');
      }
    },
    tick(now) {
      if (host && self !== 'solo' && now >= nextSnapshot) {
        nextSnapshot = now+1800;
        send({type:'snapshot',stones:Object.fromEntries([...world.runes].filter(([,r])=>r.receipt).map(([id,r])=>[id,r.receipt]))});
      }
      if (!active) {
        if (pending.size) display();
        return;
      }
      if (active.shared) {
        // A death can interrupt a modal in a live room. Keep the invitation
        // and show it again after revival with freshly enabled choices.
        if (game.player.downed) { active = null; dismiss(); }
        return;
      }
      if (world !== game.world || !canReachRune(game.player,world.runes.get(active.id))) {
        cancel(); dismiss(); return;
      }
      if (active.stage !== 'opening') return;
      if (now-active.started > 6000) {
        cancel(); notice('The tide stone did not answer. Try again.'); return;
      }
      if (now >= nextPing) { nextPing = now+900; request(); }
    },
  };
}
