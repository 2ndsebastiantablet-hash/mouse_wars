const ability = (id, name, durationMs, cooldownMs, visual, rules, synergies = {}) => ({
  id,
  name,
  durationMs,
  cooldownMs,
  visual,
  rules,
  synergies
});

export const WIZARD_ABILITIES = [
  ability('sparkBite', 'Spark Bite', 18000, 26000, 'electric whisker arcs', 'Adds bonus electric damage; Long Tail chains small lightning.', { longTail: 'chains lightning to one nearby enemy' }),
  ability('bubbleGuard', 'Bubble Guard', 14000, 24000, 'blue shield bubble', 'Absorbs temporary damage; Chubby gains a larger shield aura.', { chubby: 'aura shield radius +1 tile' }),
  ability('blinkStep', 'Blink Step', 16000, 22000, 'violet blink ring', 'Allows one short teleport to a safer or higher-value tile.', {}),
  ability('thornFur', 'Thorn Fur', 20000, 26000, 'green bristles', 'Reflects small melee damage to attackers.', {}),
  ability('miniClone', 'Mini Clone', 12000, 28000, 'pale echo body', 'Creates a weak temporary clone that distracts enemies.', {}),
  ability('hasteWhiskers', 'Haste Whiskers', 18000, 26000, 'gold speed streaks', 'Increases movement and action speed.', {}),
  ability('heavyPaws', 'Heavy Paws', 16000, 26000, 'heavy paw marks', 'Attacks slow or knock back; Chubby body-blocking improves.', { chubby: 'body block value increases' }),
  ability('ghostSqueak', 'Ghost Squeak', 7000, 30000, 'transparent body', 'Unit is briefly untargetable but cannot attack while phased.', {}),
  ability('fireCrumb', 'Fire Crumb', 18000, 26000, 'ember crumbs', 'Adds burning damage over time.', {}),
  ability('iceNibble', 'Ice Nibble', 18000, 26000, 'frost bite mark', 'Adds chill and slow; especially strong with Long Tail.', { longTail: 'tail strikes slow in a small arc' }),
  ability('luckyCheese', 'Lucky Cheese', 45000, 42000, 'tiny cheese halo', 'Avoids fatal damage once, then expires.', {}),
  ability('echoMind', 'Echo Mind', 15000, 32000, 'double thought ring', 'Repeats the last successful action once at reduced power.', {}),
  ability('healingFur', 'Healing Fur', 22000, 30000, 'soft healing motes', 'Adds passive self-healing.', {}),
  ability('magnetTail', 'Magnet Tail', 15000, 28000, 'magnetic tail shimmer', 'Pulls small enemies or redirects tiny projectiles.', {}),
  ability('stoneSkin', 'Stone Skin', 19000, 30000, 'stone shell', 'Reduces damage but slows movement.', {}),
  ability('moonJump', 'Moon Jump', 18000, 25000, 'moonlit leap arc', 'Improves flight, jump, or reposition range; strong with Nice Mouse.', { nice: 'fly and carry range +2 tiles' }),
  ability('panicBell', 'Panic Bell', 20000, 34000, 'red alert bell', 'At low health, sends an alert and scares or slows nearby enemies.', {}),
  ability('royalSqueak', 'Royal Squeak', 17000, 30000, 'small crown aura', 'Buffs nearby allies slightly.', {}),
  ability('trapSense', 'Trap Sense', 26000, 30000, 'tile warning glints', 'Improves unsafe-tile and danger-zone avoidance.', {}),
  ability('starBurst', 'Star Burst', 20000, 36000, 'stored star core', 'Stores energy and releases a small radial burst when surrounded.', {})
];

export function pickAbilityForMouse(mouse, context) {
  const existingIds = new Set((mouse.buffs ?? []).map((buff) => buff.id));
  const candidates = WIZARD_ABILITIES.filter((abilityData) => !existingIds.has(abilityData.id));
  const roleMap = {
    longTail: ['sparkBite', 'iceNibble', 'bubbleGuard', 'stoneSkin', 'heavyPaws'],
    nice: ['moonJump', 'hasteWhiskers', 'bubbleGuard', 'trapSense', 'healingFur'],
    wizard: ['hasteWhiskers', 'echoMind', 'bubbleGuard', 'luckyCheese', 'ghostSqueak'],
    boosting: ['royalSqueak', 'hasteWhiskers', 'bubbleGuard', 'healingFur', 'trapSense'],
    digger: ['stoneSkin', 'heavyPaws', 'trapSense', 'hasteWhiskers', 'bubbleGuard'],
    explode: ['ghostSqueak', 'starBurst', 'hasteWhiskers', 'blinkStep', 'luckyCheese'],
    chubby: ['bubbleGuard', 'heavyPaws', 'healingFur', 'royalSqueak', 'stoneSkin']
  };
  const preferred = roleMap[mouse.type] ?? [];
  const pressureBonus = context.corePressure > 0.55 ? ['bubbleGuard', 'luckyCheese', 'panicBell'] : [];
  const ordered = [...pressureBonus, ...preferred];
  return candidates.find((candidate) => ordered.includes(candidate.id)) ?? candidates[0] ?? WIZARD_ABILITIES[0];
}
