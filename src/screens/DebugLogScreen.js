import { useEffect, useState, useCallback } from 'react';
import { appAlert } from '../components/AppAlert';
import { View, ScrollView, StyleSheet, TouchableOpacity, Share, useWindowDimensions } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { fontWeight, spacing, radius, fontFamily, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import ChipRow from '../components/ChipRow';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import { SkeletonRow } from '../components/Skeleton';
import { getRecentErrors, clearErrors, exportErrorsAsText, getCrashLog, clearCrashLog, logInfo } from '../lib/errorLog';
import { diagnoseSyncConflicts } from '../lib/database';
import useAppStore from '../store/useAppStore';
import { themedStyles } from '../hooks/useThemedStyles';

// Errors auto-ship to Sentry (configured in App.js). This screen is the
// on-device viewer for the last 200 buffered events, useful when a
// tester wants to see what just happened locally or copy a session
// snippet to share. Cloud upload of the buffer is removed.

export default function DebugLogScreen() {
  const [entries, setEntries] = useState([]);
  const [crash, setCrash] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'error' | 'warn' | 'info'
  const [loading, setLoading] = useState(true);
  // CP-10 batch F (2026-07-11): live theme (src/hooks/useTheme.js). This
  // screen never renders a FlatList/FlashList/SectionList row (a plain
  // ScrollView over a .map), so an unmemoised call matches
  // AddCustomFoodScreen's own precedent (batch D).
  const t = useTheme();
  // Four equal chips are 76 wide at 360 and the selected one carries its tick, so "all · 0" wrapped to two lines: on a
  // narrow phone (the page side drops to 16) or at large text, the four go two to a line (design audit 2026-12-19,
  // round 2). The narrow test reads the page-side token rather than a width of its own.
  const { width } = useWindowDimensions();
  const largeText = useStackAtLargeText();
  const narrow = redesignTokens.space.pageSide(width) < redesignTokens.space.xl;
  const chipColumns = narrow || largeText ? 2 : 4;
  const styles = themedStyles(buildStyles, t);

  const load = useCallback(async () => {
    setLoading(true);
    const [list, c] = await Promise.all([getRecentErrors(), getCrashLog()]);
    setEntries(list);
    setCrash(c);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleClear() {
    appAlert(
      'Clear all logs?',
      'This deletes the in-app error history. Use this after copying anything you want to keep.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => { await clearErrors(); await clearCrashLog(); await load(); },
        },
      ],
    );
  }

  async function handleShare() {
    const text = await exportErrorsAsText();
    try { await Share.share({ message: text, title: 'Volyume error log' }); }
    catch (_) {}
  }

  async function handleDiagnose() {
    const sessionUid = useAppStore.getState().session?.user?.id ?? null;
    const report = await diagnoseSyncConflicts(sessionUid);
    // Render the report into the debug log so the user can read it
    // in the same surface as the errors it explains. Per-table buckets
    // get one info entry each so filtering / scrolling stays useful.
    logInfo('diag.sync.summary',
      `${report.summary.totalRowsUnderForeignUids} rows under ${report.summary.distinctForeignUids.length} foreign uid(s)`,
      {
        currentSessionUid: sessionUid,
        foreignUids: report.summary.distinctForeignUids,
      },
    );
    for (const [table, buckets] of Object.entries(report.tables)) {
      const hasForeign = buckets.some(b => b.userId && !b.isCurrent && b.rowCount > 0);
      if (!hasForeign && buckets.length <= 1) continue;
      logInfo(`diag.sync.${table}`, JSON.stringify(buckets), { table });
    }
    await load();
    appAlert(
      'Diagnostic complete',
      `Scanned ${Object.keys(report.tables).length} tables. ` +
      `${report.summary.totalRowsUnderForeignUids} rows are under user_ids that aren't your current session (${report.summary.distinctForeignUids.length} distinct foreign uid${report.summary.distinctForeignUids.length === 1 ? '' : 's'}). ` +
      `Filter the log by "info" and look for diag.sync entries for the per-table breakdown.`,
    );
  }

  const filtered = filter === 'all' ? entries : entries.filter(e => e.level === filter);
  const counts = entries.reduce((acc, e) => { acc[e.level] = (acc[e.level] || 0) + 1; return acc; }, {});

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <PageHeader>
        <BackHeader
          title="Debug logs"
          right={(
            <TouchableOpacity onPress={load} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Refresh logs">
              <Ionicons name="refresh" size={22} color={t.colors.textSecondary} />
            </TouchableOpacity>
          )}
        />
      </PageHeader>

      <View style={[styles.toolbar, { paddingHorizontal: t.screenPadding }]}>
        {/* Design audit 2026-12-19 (#99): the filter is the one shared ChipRow, four equal chips. */}
        <ChipRow
          options={['all', 'error', 'warn', 'info'].map((level) => {
            const count = level === 'all' ? entries.length : (counts[level] || 0);
            return { value: level, label: `${level} · ${count}`, accessibilityLabel: `${level}, ${count}` };
          })}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Log level"
          columns={chipColumns}
          style={styles.filterRow}
        />
      </View>

      <View style={[styles.actionsRow, largeText && styles.actionsStacked, { paddingHorizontal: t.screenPadding }]}>
        {/* Design audit 2026-12-19 (#99): the kit's compact outlined buttons, not hand-drawn 16-radius pills. */}
        <View style={[styles.actionCell, largeText && styles.actionCellStacked]}>
          <Button size="sm" variant="secondary" title="Share" onPress={handleShare} accessibilityLabel="Share logs" />
        </View>
        <View style={[styles.actionCell, largeText && styles.actionCellStacked]}>
          <Button size="sm" variant="secondary" title="Sync diag" onPress={handleDiagnose} accessibilityLabel="Run sync diagnostics" />
        </View>
        <View style={[styles.actionCell, largeText && styles.actionCellStacked]}>
          <Button size="sm" variant="secondary" title="Clear" onPress={handleClear} accessibilityLabel="Clear logs" />
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingHorizontal: t.screenPadding }]}>
        {crash && (
          <View style={styles.crashCard}>
            <Text style={styles.crashTitle}>Most recent fatal crash</Text>
            <Text style={styles.crashWhen}>{new Date(crash.ts).toLocaleString()}</Text>
            <Text style={styles.crashMsg} selectable>{crash.message}</Text>
            {crash.stack ? (
              <Text style={styles.crashStack} selectable>{crash.stack.slice(0, 1200)}</Text>
            ) : null}
          </View>
        )}

        {loading && (
          <View style={styles.loadingStack}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        )}

        {!loading && filtered.length === 0 && (
          <EmptyState
            compact
            icon="checkmark-circle-outline"
            title={`No ${filter === 'all' ? '' : filter + ' '}entries.`}
            text="Errors caught by handlers will appear here."
          />
        )}

        {filtered.map((e, i) => (
          <View key={`${e.ts}-${i}`} style={[styles.entry, buildLevelStyle(t, e.level)]}>
            <View style={styles.entryHeader}>
              <Text style={[styles.entryLevel, buildLevelLabelStyle(t, e.level)]}>{e.level}</Text>
              <Text style={styles.entryScope}>{e.scope}</Text>
              <Text style={styles.entryWhen}>{formatWhen(e.ts)}</Text>
            </View>
            <Text style={styles.entryMessage} selectable>{e.message}</Text>
            {e.context ? <Text style={styles.entryContext} selectable>ctx: {e.context}</Text> : null}
            {e.stack ? (
              <Text style={styles.entryStack} selectable numberOfLines={6}>{e.stack}</Text>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function formatWhen(ts) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(ts).toLocaleDateString();
}

// CP-10 batch F (2026-07-11): converted to accept the live theme `t` on the
// buildConfidenceColors(t) precedent (NutritionTargetsScreen, batch E) --
// the error/warn/default severity mapping is byte-identical in meaning,
// only the token SOURCE moved from the frozen import to the live theme.
function buildLevelStyle(t, level) {
  if (level === 'error') return { borderLeftColor: t.colors.error };
  if (level === 'warn') return { borderLeftColor: t.colors.warning };
  return { borderLeftColor: t.colors.borderLight };
}
function buildLevelLabelStyle(t, level) {
  if (level === 'error') return { color: t.colors.error };
  if (level === 'warn') return { color: t.colors.warning };
  return { color: t.colors.textSecondary };
}

function buildStyles(t) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.background },
    toolbar: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
    filterRow: { flex: 1 },
    // Round 8 (LQ8-001): at large text the trio stacks full width (the kit's 1.3 rule), so "Sync diag" wrapping to two lines no longer makes it taller than its neighbours.
    actionCell: { flex: 1 },
    actionsStacked: { flexDirection: 'column' },
    actionCellStacked: { flex: 0, alignSelf: 'stretch' },
    actionsRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
    scroll: { flex: 1 },
    scrollContent: { padding: spacing.lg, paddingTop: 0, gap: spacing.sm, paddingBottom: spacing.xxl },
    crashCard: {
      borderRadius: radius.md,
      borderWidth: 1,
      padding: spacing.md,
      gap: spacing.xs,
      marginBottom: spacing.sm,
      backgroundColor: t.colors.errorBg,
      borderColor: t.colors.error,
    },
    crashTitle: {
      fontFamily: fontFamily.bold,
      fontWeight: fontWeight.bold,
      color: t.colors.error,
      fontSize: t.fontSize.sm,
    },
    crashWhen: { ...t.type.num('caption'), color: t.colors.textMuted },
    crashMsg: { ...t.type.label, color: t.colors.textPrimary },
    crashStack: { fontFamily: 'monospace', color: t.colors.textSecondary, fontSize: t.fontSize.xs },
    loadingStack: { gap: spacing.sm },
    entry: {
      borderRadius: radius.md,
      borderLeftWidth: 3,
      padding: spacing.md,
      gap: spacing.xs,
      backgroundColor: t.colors.surface,
    },
    entryHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    entryLevel: {
      fontFamily: fontFamily.bold,
      fontWeight: fontWeight.bold,
      textTransform: 'uppercase',
      minWidth: 44,
      fontSize: t.fontSize.xs,
    },
    entryScope: {
      fontFamily: fontFamily.medium,
      fontWeight: fontWeight.medium,
      flex: 1,
      color: t.colors.textSecondary,
      fontSize: t.fontSize.xs,
    },
    entryWhen: { ...t.type.num('caption'), color: t.colors.textMuted },
    entryMessage: { color: t.colors.textPrimary, fontSize: t.fontSize.sm },
    entryContext: { fontFamily: 'monospace', color: t.colors.textMuted, fontSize: t.fontSize.xs },
    entryStack: { fontFamily: 'monospace', color: t.colors.textMuted, fontSize: t.fontSize.xs },
  });
}


