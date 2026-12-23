import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Text from '../Text';
import Icon from '../Icon';
import useTheme from '../../hooks/useTheme';
import { designRole } from '../../styles/designRole';
import { redesignTokens, spacing } from '../../styles/theme';
import { CLOCK, squareLight } from '../../lib/welcomeOpening';
import { FromLine, useOpening } from './WelcomeOpening';

// The four things the app does, as four squares that open out of lines of light and light in turn while the V
// turns (owner order, 23 Dec 2026). The tab bar's own icons; no numbers and no claims. They are a picture of the
// app, not controls, so a screen reader hears the one sentence they stand for (`label`).
const PILLARS = [
  { name: 'Training', icon: 'train' },
  { name: 'Nutrition', icon: 'nutrition' },
  { name: 'Progress', icon: 'progress' },
  { name: 'Coaching', icon: 'coach' },
];

function Lit({ index, style, children }) {
  const { clock } = useOpening();
  const lit = useAnimatedStyle(() => ({ opacity: squareLight(clock.value, index) }), [index]);
  return <Animated.View pointerEvents="none" style={[style, lit]}>{children}</Animated.View>;
}

export default function PillarSquares({ label }) {
  const t = useTheme();
  const { colors: c } = t;
  const word = designRole('detail', c.textPrimary);
  const radius = redesignTokens.round.panel;
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {PILLARS.map(({ name, icon }, index) => (
        <FromLine
          key={name}
          at={CLOCK.squares + index * CLOCK.squareEvery}
          fill={c.surface}
          line={c.textPrimary}
          radius={radius}
          style={styles.square}
        >
          <Lit index={index} style={[styles.edge, { borderColor: c.marker, borderRadius: radius }]} />
          <View style={styles.face}>
            <View>
              <Icon name={icon} role="control" color={c.textPrimary} />
              <Lit index={index} style={styles.over}><Icon name={icon} role="control" color={c.marker} /></Lit>
            </View>
            {/* On a 360-wide phone at the largest text "Coaching" was a hair wider than its square and lost its
                last letter (seen on the emulator, 23 Dec 2026): a word that does not fit shrinks a little. */}
            <Text maxFontSizeMultiplier={redesignTokens.cap.chrome} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={word.style}>{name}</Text>
          </View>
        </FromLine>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  square: { flex: 1, aspectRatio: 1 },
  edge: { ...StyleSheet.absoluteFillObject, borderWidth: 1 },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  over: { ...StyleSheet.absoluteFillObject },
});
