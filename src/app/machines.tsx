import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MACHINES, machineSummary } from '../domain/machines';
import { Body, Button, Card, Eyebrow, Heading, Pill, Screen } from '../ui/components';
import { colors, radius, space, type } from '../ui/tokens';

/**
 * The machine inspector.
 *
 * This screen exists for the two audiences the request named: a developer
 * debugging a flow, and an agent that needs to know what the app can do without
 * reading every component. It renders the same `accepts` tables the runtime
 * enforces, so documentation cannot drift from behaviour.
 */
export default function MachinesScreen() {
  const summaries = machineSummary();

  return (
    <Screen maxWidth={860}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Eyebrow>State machines</Eyebrow>
          <Heading>{MACHINES.length} explicit flows</Heading>
        </View>
        <Button label="Library" variant="ghost" onPress={() => router.replace('/')} />
      </View>

      <Body style={{ marginTop: space.sm }}>
        Every flow that used to be a set of booleans is a machine here. States are exhaustive, events are
        guarded, and the table below is the same one the runtime enforces.
      </Body>

      <View style={{ gap: space.md, marginTop: space.xl }}>
        {summaries.map((machine) => (
          <Card key={machine.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
              <Heading level={3}>{machine.id}</Heading>
              <Pill label={`${machine.states.length} states`} />
            </View>
            <Body size={13} style={{ marginTop: 4 }}>{machine.title}</Body>

            <View style={{ marginTop: space.md, gap: 6 }}>
              {machine.states.map((state) => (
                <View key={state.status} style={styles.row}>
                  <Text style={styles.state}>{state.status}</Text>
                  <Text style={styles.events}>
                    {state.accepts.length === 0 ? 'terminal' : state.accepts.join(' · ')}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        ))}
      </View>

      <View style={{ height: space.xxl }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space.md,
    paddingVertical: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    alignItems: 'baseline',
  },
  state: { fontFamily: type.mono, fontSize: 12, color: colors.accentInk, width: 96 },
  events: { fontFamily: type.mono, fontSize: 11, color: colors.inkFaint, flex: 1, lineHeight: 17 },
});
