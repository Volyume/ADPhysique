import Text from './Text';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import { FIELD_LABEL_ROLE } from '../styles/fieldIdiom';

// The one label that sits over a form field on the redesign path: the frame's muted `detail` label (fieldIdiom),
// the same face the shared Dropdown, TextField and FieldRow draw (LOC-1117, review of 313bef406). A screen that puts
// a label over a control with no label prop of its own (a segmented control) uses this.
export default function FieldLabel({ children, style, ...textProps }) {
  const t = useTheme();
  const r = designRole(FIELD_LABEL_ROLE, t.colors.textMuted);
  return (
    <Text {...textProps} style={[r.style, style]} maxFontSizeMultiplier={r.maxFontSizeMultiplier}>
      {children}
    </Text>
  );
}
