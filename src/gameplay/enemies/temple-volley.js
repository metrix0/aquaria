// Capture the origin offset and directions at commitment. The charge and the
// projectiles use the same fan even if the player crosses behind the caster.
export function aimVolley(mob, player, count) {
  const priest = mob.kind === 'temple-priest';
  mob.facing = Math.sign(player.x - mob.x) || mob.facing;
  const x = mob.facing * (priest ? 8 : 9);
  const y = priest ? -20 : -18;
  const aim = Math.atan2(player.y + player.height / 2 - mob.y - y, player.x - mob.x - x);
  // Cap the height of the fan at the target. A constant angular spread
  // covers the entire jump arc at range, even on a perfectly timed dodge.
  const range = Math.max(1, Math.abs(player.x - mob.x - x));
  const half = (count - 1) / 2;
  const height = count === 2 ? 9 : mob.health <= mob.maxHealth / 2 ? 19 : 16;
  const spacing = Math.min(priest ? .22 : .18, Math.atan2(height, range) / half);
  const angles = Array.from({ length: count }, (_, i) => aim + (i - half) * spacing);
  mob.volley = { x, y, angles };
}

export function fireVolley(world, mob) {
  const { x, y, angles } = mob.volley;
  const priest = mob.kind === 'temple-priest';
  const speed = priest ? 172 : 195;
  world.projectiles ??= [];
  for (const angle of angles) {
    world.projectiles.push({
      kind: priest ? 'temple-orb' : 'temple-bolt',
      x: mob.x + x, y: mob.y + y,
      dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
      life: priest ? 2.5 : 2, damage: priest ? 26 : 24,
    });
  }
  mob.volley = null;
}
