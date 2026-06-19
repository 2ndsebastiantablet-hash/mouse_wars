let signalCounter = 0;

// The blackboard is deliberately small: mice post spatial facts with TTLs,
// then each role interprets those facts differently inside its own brain.
export class Blackboard {
  constructor() {
    this.signals = [];
  }

  post(type, position, options = {}) {
    const signal = {
      id: `signal-${++signalCounter}`,
      type,
      position: { x: position.x, y: position.y },
      sourceId: options.sourceId ?? 'system',
      targetId: options.targetId ?? null,
      priority: options.priority ?? 1,
      ttl: options.ttl ?? 2500,
      data: options.data ?? {},
      age: 0
    };
    this.signals.push(signal);
    return signal;
  }

  update(deltaMs) {
    this.signals = this.signals
      .map((signal) => ({ ...signal, age: signal.age + deltaMs }))
      .filter((signal) => signal.age < signal.ttl);
  }

  find(type, predicate = () => true) {
    return this.signals
      .filter((signal) => signal.type === type && predicate(signal))
      .sort((a, b) => b.priority - a.priority);
  }

  nearest(type, position, maxDistance = Infinity) {
    return this.find(type)
      .map((signal) => ({ ...signal, distance: Math.hypot(signal.position.x - position.x, signal.position.y - position.y) }))
      .filter((signal) => signal.distance <= maxDistance)
      .sort((a, b) => b.priority - a.priority || a.distance - b.distance)[0] ?? null;
  }

  all() {
    return [...this.signals].sort((a, b) => b.priority - a.priority);
  }
}
