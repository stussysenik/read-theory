import { useCallback, useMemo, useRef, useState } from 'react';

import { IllegalTransitionError, allowedEvents, can, transition, type Machine } from '../domain/machine.ts';

/**
 * The React binding for every machine in the app.
 *
 * Failure policy (deliberate):
 * - an illegal event never crashes the screen: it is dropped
 * - it is always logged with the machine id, the state and the legal events,
 *   so a developer or an agent can see the mistake immediately instead of
 *   hunting a blank screen
 *
 * That combination is what keeps UX (no crash), DX (loud, precise warning) and
 * AX (one canonical way to drive state) aligned.
 */
export function useMachine<S extends { status: string }, E extends { type: string }>(
  machine: Machine<S, E>,
  initial?: S,
) {
  const [state, setState] = useState<S>(initial ?? machine.initial);
  const warned = useRef<Set<string>>(new Set());

  const send = useCallback(
    (event: E) => {
      setState((previous) => {
        try {
          return transition(machine, previous, event);
        } catch (error) {
          if (error instanceof IllegalTransitionError) {
            const key = `${error.from}:${error.event}`;
            if (!warned.current.has(key)) {
              warned.current.add(key);
              console.warn(error.message);
            }
            return previous;
          }
          throw error;
        }
      });
    },
    [machine],
  );

  const canSend = useCallback((eventType: E['type']) => can(machine, state, eventType), [machine, state]);
  const allowed = useMemo(() => allowedEvents(machine, state), [machine, state]);

  return { state, send, canSend, allowed, setState };
}
