import { canReachRune, POWERS, settleRune } from '../gameplay/runes.js';

// The room host owns reservations and receipts, including for its own character.
// Guests periodically receive the complete (small) receipt list for late joins.
export function createRuneSync({ game, host, self, send, peer, show, dismiss, awaken, notice, save, authority }) {
  const world = game.worlds.overworld;
  const locks = new Map();
  let active, nextPing = 0, nextSnapshot = 0;
  function persist() { game.dirty = true; save(); }
  function done(rune, receipt, target, animate) {
    const fresh = !rune.receipt;
    if (settleRune(game, rune, receipt)) {
      notice(POWERS[receipt.power].name + ' · Level ' + game.progress.runes[receipt.power]);
      persist();
    } else if (host && fresh) persist();
    if (animate && !rune.flash && rune.receipt?.token === receipt.token) {
      rune.flash = { at: performance.now(), x:target?.x ?? rune.x, y:target?.y ?? rune.y-24,
        recipient: target?.recipient, local: target?.recipient === self };
      awaken?.(rune);
    }
    if (active?.id === rune.id) { active = null; dismiss(); }
  }
  function reply(target, message) {
    if (target === self) received(message);
    else send({ ...message, target });
  }
  function transact(sender, msg) {
    const rune = world.runes.get(msg.id);
    if (!rune || typeof msg.token !== 'string' || msg.token.length > 80) return;
    const now = performance.now();
    const lock = locks.get(rune.id);
    const own = lock?.sender === sender && lock.token === msg.token;
    if (msg.action === 'release') {
      if (own) locks.delete(rune.id);
      return;
    }
    if (rune.receipt) { reply(sender,{type:'spent', id:rune.id, receipt:rune.receipt}); return; }
    const actor = sender === self ? game.player : peer(sender);
    if (!canReachRune(actor,rune) || (sender === self && game.world !== world) ||
        (lock && lock.until > now && !own)) {
      reply(sender,{type:'denied',id:rune.id,token:msg.token});
      return;
    }
    if (msg.action === 'open') {
      locks.set(rune.id,{ sender, token:msg.token, until:now+5500 });
      reply(sender,{type:'ready',id:rune.id,token:msg.token});
    } else if (msg.action === 'claim') {
      if (!own || lock.until <= now || !rune.offers.includes(msg.power)) {
        reply(sender,{type:'denied',id:rune.id,token:msg.token});
        return;
      }
      const receipt = {token:msg.token,power:msg.power};
      const target = {recipient:sender, x:actor.targetX ?? actor.x, y:(actor.targetY ?? actor.y)+actor.height/2};
      locks.delete(rune.id);
      done(rune,receipt,target,true);
      send({type:'spent',id:rune.id,receipt,point:target,live:true});
    }
  }
  function request(action) {
    const msg = {type:'request', ...active, action};
    if (host) transact(self,msg); else send(msg);
  }
  function received(msg) {
    if (msg.type === 'snapshot') {
      for (const [id,receipt] of Object.entries(msg.stones ?? {})) {
        const rune = world.runes.get(id);
        if (rune) done(rune,receipt,null,false);
      }
      return;
    }
    if (msg.type === 'spent') {
      const rune = world.runes.get(msg.id);
      if (rune && rune.offers.includes(msg.receipt?.power)) done(rune,msg.receipt,msg.point,msg.live);
      return;
    }
    if (!active || active.token !== msg.token || active.id !== msg.id) return;
    if (msg.type === 'ready' && active.stage === 'opening') {
      active.stage = 'reading';
      show(world.runes.get(active.id));
    }
    if (msg.type === 'denied') {
      if (game.progress.runeChoice?.token === active.token) {
        delete game.progress.runeChoice;
        persist();
      }
      active = null;
      dismiss();
      notice('The tide stone is out of reach or in use.');
    }
  }
  function cancel() {
    if (!active || active.stage === 'claiming') return;
    request('release');
    active = null;
  }
  return {
    open(rune) {
      if (active || rune.receipt || !canReachRune(game.player,rune)) return;
      active = {id:rune.id,token:crypto.randomUUID(),stage:'opening',started:performance.now()};
      request('open');
    },
    choose(power) {
      if (active?.stage !== 'reading' || !world.runes.get(active.id).offers.includes(power)) return;
      active.stage = 'claiming';
      active.power = power;
      game.progress.runeChoice = {id:active.id,token:active.token};
      persist();
      request('claim');
    },
    cancel,
    receive(sender,msg) {
      if (!msg || (msg.target && msg.target !== self)) return;
      if (host && msg.type === 'request') transact(sender,msg);
      else if (!host && sender === authority()) received(msg);
    },
    tick(now) {
      if (host && now >= nextSnapshot) {
        nextSnapshot = now+1800;
        send({type:'snapshot',stones:Object.fromEntries([...world.runes].filter(([,r])=>r.receipt).map(([id,r])=>[id,r.receipt]))});
        for (const [id,lock] of locks) {
          if (lock.until <= now || (lock.sender !== self && !peer(lock.sender))) locks.delete(id);
        }
      }
      if (!active) return;
      if (active.stage !== 'claiming' && (world !== game.world || !canReachRune(game.player,world.runes.get(active.id)))) {
        cancel(); dismiss(); return;
      }
      if (active.stage === 'opening' && now-active.started > 6000) {
        cancel(); notice('The tide stone did not answer. Try again.'); return;
      }
      if (now >= nextPing) {
        nextPing = now+900;
        request(active.stage === 'claiming' ? 'claim' : 'open');
      }
    },
  };
}
