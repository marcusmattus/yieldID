import { DEFAULT_RULE, type Rule } from '@shared/policy';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Card, P, Screen } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import { color, radius, space } from '@/lib/theme';

const FIELDS: Array<{ key: keyof Rule; label: string; hint: string }> = [
  { key: 'edgeBp', label: 'Minimum edge (bp)', hint: 'Only propose a switch that beats your venue by this much, net.' },
  { key: 'horizonDays', label: 'Horizon (days)', hint: 'How long you expect to stay. The move cost is spread over it.' },
  { key: 'maxReadAgeSec', label: 'Max read age (s)', hint: 'Older rate reads are not ranked.' },
  { key: 'minCapacity', label: 'Minimum capacity', hint: 'Venues that cannot take this much are not ranked.' },
  { key: 'maxMove', label: 'Largest single move', hint: 'Caps the size of any one switch.' },
];

/** The routing rule, same fields and defaults as the web app. Kept on this phone. */
export default function Rules() {
  const { prefs, update } = usePrefs();
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(prefs.rule[f.key])])));
  const [saved, setSaved] = useState(false);

  const valid = FIELDS.every((f) => Number(draft[f.key]) > 0);
  const save = () => {
    update((p) => ({ ...p, rule: { ...p.rule, ...Object.fromEntries(FIELDS.map((f) => [f.key, Number(draft[f.key])])) } }));
    setSaved(true);
  };

  return (
    <Screen>
      {FIELDS.map((f) => (
        <Card key={f.key}>
          <P style={{ color: color.ink }}>{f.label}</P>
          <TextInput
            value={draft[f.key]}
            onChangeText={(t) => {
              setSaved(false);
              setDraft((d) => ({ ...d, [f.key]: t.replace(/[^0-9.]/g, '') }));
            }}
            keyboardType="numeric"
            accessibilityLabel={f.label}
            style={{ color: color.ink, borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.md, padding: space[3], fontFamily: 'Menlo' }}
          />
          <P muted style={{ fontSize: 12 }}>
            {f.hint}
          </P>
        </Card>
      ))}
      <Button title={saved ? 'Saved' : 'Save rule'} disabled={!valid} onPress={save} />
      <View>
        <Button
          title="Reset to defaults"
          kind="secondary"
          onPress={() => setDraft(Object.fromEntries(FIELDS.map((f) => [f.key, String(DEFAULT_RULE[f.key])])))}
        />
      </View>
    </Screen>
  );
}
