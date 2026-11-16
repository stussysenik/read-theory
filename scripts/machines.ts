/**
 * `npm run machines` — print the state machine inventory.
 *
 * Agents and reviewers get the same table the UI renders without booting a
 * browser: states, accepted events, and how many transitions exist.
 */
import { MACHINES, machineSummary } from '../src/domain/machines/index.ts';

const summaries = machineSummary();

for (const summary of summaries) {
  console.log(`\n${summary.id} — ${summary.title}`);
  for (const state of summary.states) {
    const events = state.accepts.length === 0 ? '(terminal)' : state.accepts.join(', ');
    console.log(`  ${state.status.padEnd(14)} → ${events}`);
  }
}

const totalStates = summaries.reduce((sum, machine) => sum + machine.states.length, 0);
console.log(`\n${summaries.length} machines · ${totalStates} states · ${MACHINES.length} entries in MACHINES`);
