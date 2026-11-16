/**
 * A deliberately tiny finite-state machine runtime.
 *
 * Why hand-rolled instead of XState:
 * - The whole runtime is ~70 lines, so an agent can hold it in context (AX).
 * - Machines are plain data + a pure `reduce`, so every rule is testable with
 *   `node --test` and no framework bootstrapping (DX).
 * - `accepts` is the single source of truth for "what can happen next", which
 *   powers guards, debug logs, developer readouts and the in-app inspector (UX).
 *
 * Rules for machine authors:
 * 1. `reduce` must be pure. No I/O, no Date.now(), no fetch. Put effects in the
 *    screen's `useEffect`, driven by the state you land in.
 * 2. Every legal event from a state must be listed in `accepts`. Illegal events
 *    throw `IllegalTransitionError` instead of silently corrupting state.
 * 3. States carry every datum the UI needs to render that moment. No sibling
 *    booleans like `isLoading` that can disagree with `status`.
 */

export type MachineSchema = { status: string };

export type Machine<S extends MachineSchema, E extends { type: string }> = {
  /** Stable id, used in logs, docs and the inspector. */
  readonly id: string;
  /** Human sentence: what real-world process does this machine model? */
  readonly title: string;
  readonly initial: S;
  /** Legal events per state. Doubles as machine documentation. */
  readonly accepts: { [K in S['status']]: readonly E['type'][] };
  readonly reduce: (state: S, event: E) => S;
};

export class IllegalTransitionError extends Error {
  readonly machine: string;
  readonly from: string;
  readonly event: string;
  readonly allowed: readonly string[];

  constructor(machine: string, from: string, event: string, allowed: readonly string[]) {
    super(
      `[${machine}] Illegal event "${event}" in state "${from}". ` +
        `Allowed: ${allowed.length > 0 ? allowed.join(', ') : '(terminal state — no events accepted)'}`,
    );
    this.name = 'IllegalTransitionError';
    this.machine = machine;
    this.from = from;
    this.event = event;
    this.allowed = allowed;
  }
}

/** The only way state changes. Throws on an event the state does not accept. */
export function transition<S extends MachineSchema, E extends { type: string }>(
  machine: Machine<S, E>,
  state: S,
  event: E,
): S {
  const allowed = machine.accepts[state.status as S['status']] ?? [];
  if (!allowed.includes(event.type)) {
    throw new IllegalTransitionError(machine.id, String(state.status), event.type, allowed);
  }
  return machine.reduce(state, event);
}

export function can<S extends MachineSchema, E extends { type: string }>(
  machine: Machine<S, E>,
  state: S,
  eventType: E['type'],
): boolean {
  const allowed = machine.accepts[state.status as S['status']] ?? [];
  return allowed.includes(eventType);
}

export function allowedEvents<S extends MachineSchema, E extends { type: string }>(
  machine: Machine<S, E>,
  state: S,
): readonly string[] {
  return machine.accepts[state.status as S['status']] ?? [];
}

/** Breadth-first reachability, used by tests to prove no state is a dead end. */
export function reachableStates<S extends MachineSchema, E extends { type: string }>(
  machine: Machine<S, E>,
  sampleEvents: readonly E[],
  limit = 500,
): string[] {
  const seen = new Set<string>([String(machine.initial.status)]);
  const queue: S[] = [machine.initial];
  while (queue.length > 0 && seen.size < limit) {
    const state = queue.shift() as S;
    for (const event of sampleEvents) {
      if (!can(machine, state, event.type)) continue;
      const next = machine.reduce(state, event);
      const key = String(next.status);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return [...seen];
}
