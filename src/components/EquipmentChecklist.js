import { View, StyleSheet } from 'react-native';
import Type from './Type';
import FieldLabel from './FieldLabel';
import FieldError from './FieldError';
import OptionCard from './OptionCard';
import Card from './Card';
import { redesignTokens } from '../styles/theme';
import {
  EQUIPMENT_ITEMS, FULL_GYM_ITEM, NO_EQUIPMENT_ITEM, answerFromItems, equipmentItemsNote, normaliseItems, toggleFullGym,
} from '../lib/equipmentItems';

// F-061: the equipment question as a checklist of the kit the person has
// (src/lib/equipmentItems.js). Shared by the onboarding wizard and Adjust
// training plan so the two screens ask it the same way. Controlled: `items`
// are the ticked keys and `answer` the equipment answer they give. A tap
// reports both through onChange(items, answer); `answer` is null until the
// person has ticked something or chosen "No equipment" (no default is
// invented, so a required field still blocks progression).
export default function EquipmentChecklist({
  label = 'Equipment', hint, items, answer, onChange, error, panel = false,
}) {
  const ticked = normaliseItems(items);
  const none = answer === 'bodyweight' && ticked.length === 0;
  const note = equipmentItemsNote(ticked, { none });

  function setItems(nextItems) {
    onChange(nextItems, answerFromItems(nextItems));
  }

  function toggle(key) {
    const next = ticked.includes(key) ? ticked.filter((k) => k !== key) : [...ticked, key];
    setItems(normaliseItems(next));
  }

  return (
    <View>
      {label ? <FieldLabel style={styles.label}>{label}</FieldLabel> : null}
      <Type role="detail" tone="muted" style={styles.hint}>
        {hint ?? 'Tick everything you normally have access to, so swaps and exercise choices make sense.'}
      </Type>
      {/* Round 8 (V8-001, 2026-12-20): every use draws the list as hairline rows (icon, title, sub, check) with the chosen rows in the
          standard selectedRow style. `panel` wraps them in a panel of their own (Adjust training plan); onboarding drops them straight
          into the question group's panel. */}
      {(() => {
        const rows = (
          <>
            <OptionCard
              icon={FULL_GYM_ITEM.icon}
              label={FULL_GYM_ITEM.label}
              detail={FULL_GYM_ITEM.sub}
              active={answer === 'full_gym'}
              accessibilityRole="checkbox"
              onPress={() => setItems(toggleFullGym(ticked))}
              inPanel
              first
            />
            {EQUIPMENT_ITEMS.map((item) => (
              <OptionCard
                key={item.key}
                icon={item.icon}
                label={item.label}
                detail={item.sub}
                active={ticked.includes(item.key)}
                accessibilityRole="checkbox"
                onPress={() => toggle(item.key)}
                inPanel
              />
            ))}
            <OptionCard
              icon={NO_EQUIPMENT_ITEM.icon}
              label={NO_EQUIPMENT_ITEM.label}
              detail={NO_EQUIPMENT_ITEM.sub}
              active={none}
              accessibilityRole="checkbox"
              onPress={() => onChange([], none ? null : 'bodyweight')}
              inPanel
            />
          </>
        );
        return panel ? <Card style={styles.panel}>{rows}</Card> : rows;
      })()}
      {note ? <Type role="detail" tone="muted" style={styles.note}>{note}</Type> : null}
      <FieldError message={error} />
    </View>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  label: { marginBottom: S.xs },
  hint: { marginBottom: S.md },
  panel: { paddingVertical: S.sm },
  note: { marginTop: S.xs, marginBottom: S.sm },
});
