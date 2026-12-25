/**
 * MatchedName: an exercise name in search results, the typed letters at full strength and the rest quieter. With nothing
 * literally matched (a typo, another name, no search) the whole name stays at full strength.
 */
import Text from './Text';
import useTheme from '../hooks/useTheme';
import { matchRanges } from '../lib/exerciseFuzzySearch';

export default function MatchedName({ name, query, style }) {
  const t = useTheme();
  const ranges = query?.trim() ? matchRanges(name, query) : [];
  if (!ranges.length) return <Text style={style}>{name}</Text>;
  const parts = [];
  let at = 0;
  for (const [from, to] of ranges) {
    if (from > at) parts.push(name.slice(at, from));
    parts.push(<Text key={from} style={{ color: t.colors.textPrimary }}>{name.slice(from, to)}</Text>);
    at = to;
  }
  if (at < name.length) parts.push(name.slice(at));
  return <Text style={[style, { color: t.colors.textSecondary }]}>{parts}</Text>;
}
