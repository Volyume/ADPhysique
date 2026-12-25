/**
 * ImportScreen
 *
 * Pick a CSV exported from Hevy or Strong, preview what will land in
 * Volyume, confirm. One-shot flow, there's no edit-mapping UI in
 * this iteration; unmatched exercises become custom exercises.
 *
 * The heavy lifting is in src/lib/importExternal.js; this file is
 * pure presentation.
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { appAlert } from '../components/AppAlert';
import {
  View, StyleSheet, ScrollView, ActivityIndicator, AccessibilityInfo, findNodeHandle,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { colors, fontSize, fontWeight, spacing, type, circle, letterSpacing, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { formatNumber } from '../lib/format';
import { formatDate, formatDateRange, plural } from '../lib/displayFormat';
import useAppStore from '../store/useAppStore';
import { useToast } from '../components/Toast';
import Button from '../components/Button';
import Card from '../components/Card';
import SectionHeader from '../components/SectionHeader';
import SectionLabel from '../components/SectionLabel';
import { TextRow } from '../components/coachOutput/CoachOutputCards';
import useSafetyState from '../hooks/useSafetyState';
import { withholdsWeightFigures } from '../lib/safetyState';
import {
  parseCSV, detectFormat, parseHevy, parseStrong, MAX_CSV_CHARS,
  analyzeImport, runImport,
} from '../lib/importExternal';
import { lastImport, rememberImport, undoImport } from '../lib/importUndo';
import { handoverGroups, loadImportHandover } from '../lib/importHandover';
import { logError, logInfo } from '../lib/errorLog';

const SOURCES = [
  {
    key: 'hevy',
    name: 'Hevy',
    instructions:
      'In Hevy: Profile → Settings → Export Data → Workout history (CSV). The downloaded file is what you pick here.',
  },
  {
    key: 'strong',
    name: 'Strong',
    instructions:
      'In Strong: Profile → Settings → Export Strong Data. The downloaded file is what you pick here.',
  },
];

export default function ImportScreen({ navigation }) {
  const user = useAppStore(s => s.user);
  const units = useAppStore(s => s.units);
  const storeSex = useAppStore(s => s.userProfile?.sex ?? null);
  const safety = useSafetyState(user?.id);
  const toast = useToast();
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  const [stage, setStage] = useState('idle');
  // 'idle' → user hasn't picked a file yet
  // 'parsing' → CSV being read & analysed
  // 'preview' → analysis ready, awaiting confirm
  // 'importing' → writing to SQLite
  // 'done' → success state

  const [parsed, setParsed] = useState(null);     // { workouts, exerciseNames }
  const [analysis, setAnalysis] = useState(null); // see analyzeImport
  const [format, setFormat] = useState(null);     // 'hevy' | 'strong'
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);     // counts from runImport
  const [handover, setHandover] = useState(null); // what the history says (importHandover.js)
  const [previous, setPrevious] = useState(null); // the newest import that can be taken back (importUndo.js)

  useEffect(() => {
    let live = true;
    lastImport(user?.id).then((r) => { if (live) setPrevious(r); }).catch(() => {});
    return () => { live = false; };
  }, [user?.id]);

  // AX-08 (launch accessibility audit): the dynamic error below was plain
  // Text with no alert/live-region role, so a screen-reader user who tapped
  // Pick CSV and hit a parse error was left on the button with no idea why
  // nothing happened. errorRef backs a best-effort focus move onto the
  // error once it appears, same guarded findNodeHandle pattern as
  // InfoTooltip's AX-01 fix; the live region below is the announcement
  // itself and works even where the focus move no-ops.
  const errorRef = useRef(null);

  useEffect(() => {
    if (!error) return undefined;
    const id = setTimeout(() => {
      try {
        const node = findNodeHandle(errorRef.current);
        if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
      } catch (_) { /* best-effort, never throw into render */ }
    }, 50);
    return () => clearTimeout(id);
  }, [error]);

  async function handlePickFile() {
    setError(null);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        // CSV is the only supported input. Setting type:'text/csv'
        // hides JSON / images on the Android picker, which keeps the
        // happy path obvious for users with a cluttered Downloads.
        type: ['text/csv', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked?.canceled) return;
      const uri = picked?.assets?.[0]?.uri || picked?.uri;
      if (!uri) {
        setError('Could not read that file. Please try again.');
        return;
      }

      const declaredSize = Number(picked?.assets?.[0]?.size ?? picked?.size ?? 0);
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      const actualSize = Number(info?.size ?? 0);
      if ((Number.isFinite(declaredSize) && declaredSize > MAX_CSV_CHARS)
        || (Number.isFinite(actualSize) && actualSize > MAX_CSV_CHARS)) {
        setError('That CSV is larger than the 12 MB import limit. Split it into smaller exports and try again.');
        return;
      }

      setStage('parsing');
      const text = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const rows = parseCSV(text);
      const fmt = detectFormat(rows);
      if (fmt === 'unknown') {
        setStage('idle');
        setError(
          "This does not look like a Hevy or Strong export. Make sure you picked the workout-history CSV, not a backup or summary file.",
        );
        return;
      }
      setFormat(fmt);
      const p = fmt === 'hevy' ? parseHevy(rows) : parseStrong(rows);
      if (!p.workouts.length) {
        setStage('idle');
        setError('No workouts found in that file. It may be empty or in a different layout than expected.');
        return;
      }
      setParsed(p);
      const a = await analyzeImport(user?.id, p);
      setAnalysis(a);
      setStage('preview');
    } catch (e) {
      setStage('idle');
      logError('ImportScreen.handlePickFile', e);
      setError('Could not read that file. Please try again.');
    }
  }

  async function handleConfirmImport() {
    if (!parsed || !analysis || !user?.id) return;
    setStage('importing');
    try {
      const res = await runImport(user.id, parsed, analysis);
      logInfo('Import.complete', `${format}: ${res.workouts}w/${res.sets}s/${res.exercisesCreated}new`);
      setPrevious(await rememberImport(user.id, { source: format, result: res }) ?? previous);
      // Read before the last screen opens, so nothing moves under the Done button. The import has
      // already landed: if this fails, the screen simply does not have the section.
      setHandover(await loadImportHandover(user.id, { storeSex, units }).catch((e) => {
        logError('ImportScreen.loadImportHandover', e);
        return null;
      }));
      setResult(res);
      setStage('done');
      toast.show(`Imported ${res.workouts} ${plural(res.workouts, 'workout')}`, { variant: 'success' });
      // Kick the just-imported rows up to the cloud immediately so the
      // user's freshly-imported Hevy / Strong history shows on any
      // other device they sign into. Without this the user could
      // re-open the app, see no data on a sibling device, and assume
      // the import failed. Fire-and-forget, failures surface in the
      // debug log via the existing sync warnings.
      try {
        // eslint-disable-next-line global-require
        const { bulkUploadLocalData } = require('../lib/sync');
        bulkUploadLocalData(user.id, user.id).catch(() => {});
      } catch (_) { /* tolerate */ }
    } catch (e) {
      logError('ImportScreen.runImport', e);
      setStage('preview');
      appAlert(
        'Import failed',
        'Could not save your import. Nothing was changed, so you can safely try again.',
      );
    }
  }

  async function runUndo() {
    setStage('undoing');
    try {
      const { workouts } = await undoImport(user.id, previous);
      setPrevious(await lastImport(user.id));
      toast.show(`Removed ${workouts} imported ${plural(workouts, 'workout')}`, { variant: 'success' });
    } catch (e) {
      logError('ImportScreen.undoImport', e);
      toast.show('Could not remove all of that import. Please try again.', { variant: 'error' });
    }
    reset();
  }

  function confirmUndo() {
    const n = previous.workoutIds.length;
    appAlert(
      'Undo this import?',
      `This removes the ${n} ${plural(n, 'workout')} it added, and any exercises it created that you have not used since. Workouts you logged in Volyume stay.`,
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove them', style: 'destructive', onPress: runUndo }],
    );
  }

  // Workouts already here are skipped, so the button promises only the new ones.
  const newWorkouts = analysis ? analysis.workoutCount - analysis.alreadyImported : 0;

  // The strength level is read against body weight, so it is withheld where the Lifts screen withholds those figures.
  const groups = handoverGroups(handover, { withholdStrength: withholdsWeightFigures(safety) || safety.scoffPositive === true || safety.weightReadOff === true });

  function reset() {
    setStage('idle');
    setParsed(null);
    setAnalysis(null);
    setFormat(null);
    setError(null);
    setResult(null);
    setHandover(null);
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Import history" /></PageHeader>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}>
        {/* The BackHeader title already reads "Import history"; the body copy
            below explains the flow rather than repeating a second heading. */}
        {stage === 'done' ? null : (
          <Text style={[styles.body, live.body]}>
            Import a workout-history CSV from Hevy or Strong. Workouts, sets, weights and reps all
            come across. An exercise Volyume does not recognise is added to your exercise list, so nothing is lost.
          </Text>
        )}

        {stage === 'idle' && (
          <>
            <View style={styles.sourcesBlock}>
              {SOURCES.map(src => (
                <Card key={src.key}>
                  <View style={styles.sourceHead}>
                    <Ionicons name="cloud-download-outline" size={18} color={t.colors.primary} />
                    <Text style={[styles.sourceName, live.sourceName]}>{src.name}</Text>
                  </View>
                  <Text style={[styles.sourceText, live.sourceText]}>{src.instructions}</Text>
                </Card>
              ))}
            </View>

            <Button
              title="Pick CSV file"
              icon="document-attach-outline"
              onPress={handlePickFile}
              style={styles.primaryButton}
            />

            {previous ? (
              <Card style={styles.lastImport}>
                <Text style={[styles.sourceName, live.sourceName]}>Last import</Text>
                <Text style={[styles.sourceText, live.sourceText]}>
                  {`${previous.workoutIds.length} ${plural(previous.workoutIds.length, 'workout')} from ${previous.source === 'hevy' ? 'Hevy' : 'Strong'}, ${formatDate(new Date(previous.at), 'short-year')}.`}
                </Text>
                <Button title="Undo this import" variant="secondary" onPress={confirmUndo} style={styles.secondaryButton} />
              </Card>
            ) : null}

            {error ? (
              <Text
                ref={errorRef}
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                style={[styles.errorText, live.errorText]}
              >
                {error}
              </Text>
            ) : null}
          </>
        )}

        {stage === 'parsing' && (
          <View style={styles.workingBlock}>
            <ActivityIndicator color={t.colors.primary} />
            <Text style={[styles.workingText, live.workingText]}>Reading your file…</Text>
          </View>
        )}

        {stage === 'preview' && analysis && (
          <>
            <Card style={styles.previewCard}>
              <Text style={[styles.previewSource, live.previewSource]}>{format === 'hevy' ? 'Hevy' : 'Strong'} export</Text>
              <View style={styles.statRow}>
                <Stat label="Workouts" value={analysis.workoutCount} />
                <Stat label="Sets" value={analysis.setCount} />
                <Stat label="Exercises" value={analysis.mappedCount + analysis.unmappedCount} />
              </View>

              {analysis.firstAt ? (
                <Text style={[styles.breakdownText, live.breakdownText, styles.dateRange]}>
                  {formatDateRange(formatDate(new Date(analysis.firstAt), 'short-year'), formatDate(new Date(analysis.lastAt), 'short-year'))}
                </Text>
              ) : null}

              <View style={styles.breakdownRow}>
                <BreakdownDot tone="success" />
                <Text style={[styles.breakdownText, live.breakdownText]}>
                  {`${analysis.mappedCount} ${plural(analysis.mappedCount, 'exercise')} already in your list`}
                </Text>
              </View>
              {analysis.unmappedCount > 0 && (
                <View style={styles.breakdownRow}>
                  <BreakdownDot tone="warning" />
                  <Text style={[styles.breakdownText, live.breakdownText]}>
                    {`${analysis.unmappedCount} ${plural(analysis.unmappedCount, 'exercise')} will be added to your list`}
                  </Text>
                </View>
              )}
              {analysis.alreadyImported > 0 && (
                <View style={styles.breakdownRow}>
                  <BreakdownDot tone="muted" />
                  <Text style={[styles.breakdownText, live.breakdownText]}>
                    {`${analysis.alreadyImported} ${plural(analysis.alreadyImported, 'workout')} already in Volyume, will skip`}
                  </Text>
                </View>
              )}

              {analysis.skippedRows > 0 && (
                <View style={styles.breakdownRow}>
                  <BreakdownDot tone="warning" />
                  <Text style={[styles.breakdownText, live.breakdownText]}>
                    {`${analysis.skippedRows} ${plural(analysis.skippedRows, 'row')} with no date or exercise name, will skip`}
                  </Text>
                </View>
              )}
              {analysis.unlikelySets > 0 && (
                <View style={styles.breakdownRow}>
                  <BreakdownDot tone="warning" />
                  <Text style={[styles.breakdownText, live.breakdownText]}>
                    {`${analysis.unlikelySets} ${plural(analysis.unlikelySets, 'set')} over 500 kg or 100 reps. Check your file if that looks wrong.`}
                  </Text>
                </View>
              )}

              {analysis.unmappedCount > 0 && (
                <View style={[styles.unmappedBlock, live.unmappedBlock]}>
                  <Text style={[styles.unmappedHead, live.unmappedHead]}>New exercises</Text>
                  <Text style={[styles.unmappedText, live.unmappedText]}>
                    {analysis.unmappedNames.join(', ')}
                    {analysis.unmappedCount > analysis.unmappedNames.length
                      ? `, and ${analysis.unmappedCount - analysis.unmappedNames.length} more`
                      : ''}
                  </Text>
                </View>
              )}
            </Card>

            <Button variant="emphatic"
              title={newWorkouts > 0 ? `Import ${newWorkouts} ${plural(newWorkouts, 'workout')}` : 'Nothing new to import'}
              disabled={newWorkouts === 0}
              icon="checkmark"
              onPress={handleConfirmImport}
              style={styles.primaryButton}
            />

            <Button
              title="Pick a different file"
              variant="secondary"
              onPress={reset}
              style={styles.secondaryButton}
            />
          </>
        )}

        {stage === 'undoing' && (
          <View style={styles.workingBlock}>
            <ActivityIndicator color={t.colors.primary} />
            <Text style={[styles.workingText, live.workingText]}>Removing the imported workouts…</Text>
          </View>
        )}

        {stage === 'importing' && (
          <View style={styles.workingBlock}>
            <ActivityIndicator color={t.colors.primary} />
            <Text style={[styles.workingText, live.workingText]}>Bringing your history in…</Text>
            <Text style={[styles.workingSub, live.workingSub]}>This usually takes a few seconds.</Text>
          </View>
        )}

        {stage === 'done' && result && (
          <>
            <Card padding="xl" style={[styles.doneCard, live.doneCard]}>
              <Ionicons name="checkmark-circle" size={32} color={t.colors.success} />
              <Text style={[styles.doneTitle, live.doneTitle]}>Import complete</Text>
              <Text style={[styles.doneBody, live.doneBody]}>
                {result.exercisesCreated > 0
                  ? `${result.workouts} ${plural(result.workouts, 'workout')}, ${result.sets} ${plural(result.sets, 'set')} and ${result.exercisesCreated} new ${plural(result.exercisesCreated, 'exercise')} `
                  : `${result.workouts} ${plural(result.workouts, 'workout')} and ${result.sets} ${plural(result.sets, 'set')} `}
                are now in your history.{result.skipped > 0
                  ? ` Skipped ${result.skipped} that were already imported.`
                  : ''}
              </Text>
            </Card>
            {groups.length > 0 ? (
              <View style={styles.handover}>
                <SectionHeader title="What your history says" />
                {groups.map((group) => (
                  <View key={group.title} style={styles.handoverGroup}>
                    <SectionLabel heading>{group.title}</SectionLabel>
                    <Card padding="none">
                      {group.lines.map((line, i) => (
                        <TextRow key={line.key} first={i === 0} title={line.title} sub={line.sub} />
                      ))}
                    </Card>
                  </View>
                ))}
                <Text style={[styles.sourceText, live.sourceText]}>{handover.plan}</Text>
              </View>
            ) : null}
            <Button
              title="Import another file"
              variant="secondary"
              onPress={reset}
              style={styles.primaryButton}
            />
            {result.workouts > 0 ? (
              <Button title="Undo this import" variant="tertiary" onPress={confirmUndo} style={styles.secondaryButton} />
            ) : null}
          </>
        )}
      </ScrollView>
      {/* What the history says can fill the page, so Done is docked under it, always in reach (as on the workout summary). */}
      {stage === 'done' && result ? (
        <View style={[styles.footer, live.footer, { paddingHorizontal: t.screenPadding }]}>
          <Button title="Done" onPress={() => navigation.goBack()} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

// CP-10 batch G (2026-07-11): sibling function-component scope (not
// prop-drilled `live`/`t` from ImportScreen), so its own useTheme() call is
// cleaner than threading two extra props through. Same shared
// buildLiveStyles(t) as the parent screen.
function Stat({ label, value }) {
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, live.statValue]}>{formatNumber(value)}</Text>
      <Text style={[styles.statLabel, live.statLabel]}>{label}</Text>
    </View>
  );
}

// CP-10 batch G (2026-07-11): sibling function-component scope, own
// useTheme() call (same reasoning as Stat above). The tone -> colour map is
// a plain UI indicator (success/warning/muted dot), not a valence mapping
// under founder review, so it converts on the buildLevelStyle(t, level)
// plumbing precedent (DebugLogScreen, batch F): wording/logic byte-identical.
function BreakdownDot({ tone }) {
  const t = useTheme();
  const map = {
    success: t.colors.success,
    warning: t.colors.warning,
    muted: t.colors.textMuted,
  };
  return <View style={[styles.dot, { backgroundColor: map[tone] || t.colors.textMuted }]} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  h1: {
    ...type.h2,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  body: {
    ...type.bodySm,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },

  sourcesBlock: { gap: spacing.md, marginBottom: spacing.xl },
  // sourceCard was backgroundColor colors.surface, borderRadius radius.lg,
  // borderWidth 1, borderColor colors.border, padding spacing.lg, i.e. Card's
  // defaults exactly, so it's now the bare <Card> with no style needed.
  sourceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  sourceName: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  sourceText: {
    ...type.bodySm,
    color: colors.textSecondary,
  },

  primaryButton: { marginTop: spacing.lg },
  secondaryButton: { marginTop: spacing.sm },

  errorText: {
    ...type.bodySm,
    marginTop: spacing.lg,
    color: colors.error,
  },

  workingBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  workingText: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  workingSub: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },

  // backgroundColor/borderRadius/border/padding now come from Card's defaults
  // (surface, radius.lg, 1px colors.border, spacing.lg); only the spacing
  // below the card stays local.
  previewCard: {
    marginBottom: spacing.md,
  },
  lastImport: { marginTop: spacing.xl },
  // B-5 uppercase consolidation: this eyebrow caption already matched
  // type.overline's fontSize/letterSpacing/textTransform token-for-token
  // and carried no fontWeight override, so folding it into the shared
  // convention is a like-for-like swap (only fontFamily now resolves via
  // the named role instead of the implicit default).
  previewSource: {
    ...type.overline,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: {
    ...type.num('h2'),
    color: colors.textPrimary,
  },
  statLabel: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: spacing.xxs,
  },

  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  breakdownText: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  dateRange: { marginBottom: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: circle(8) },

  unmappedBlock: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  unmappedHead: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
    marginBottom: spacing.xxs,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.overline,
  },
  unmappedText: {
    ...type.bodySm,
    color: colors.textSecondary,
  },

  // backgroundColor/borderRadius/padding now come from Card (surface,
  // radius.lg, padding="xl"); borderColor stays explicit (a solid success
  // border, not Card's translucent tone tint).
  doneCard: {
    borderWidth: 1,
    borderColor: colors.success,
    alignItems: 'center',
    gap: spacing.sm,
  },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  handover: { marginTop: spacing.xl, gap: spacing.lg },
  handoverGroup: { gap: spacing.sm },
  doneTitle: {
    ...type.title,
    color: colors.textPrimary,
  },
  doneBody: {
    ...type.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/width/borderWidth, no token) are correctly
// omitted -- there is nothing to unfreeze for them. Same pattern as
// ConsistencyScreen.js's buildLiveStyles (batch F).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    h1: { ...t.type.h2, color: t.colors.textPrimary },
    body: { ...t.type.bodySm, color: t.colors.textSecondary },
    sourceName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    sourceText: { ...t.type.bodySm, color: t.colors.textSecondary },
    errorText: { ...t.type.bodySm, color: t.colors.error },
    workingText: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    workingSub: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    previewSource: { ...t.type.overline, color: t.colors.textMuted },
    statValue: { ...t.type.num('h2'), color: t.colors.textPrimary },
    statLabel: { ...t.type.caption, color: t.colors.textMuted },
    breakdownText: { ...t.type.bodySm, color: t.colors.textSecondary },
    footer: { borderTopColor: t.colors.borderSubtle, backgroundColor: t.colors.background },
    unmappedBlock: { borderTopColor: t.colors.borderSubtle },
    unmappedHead: { fontSize: t.fontSize.xs, color: t.colors.textPrimary },
    unmappedText: { ...t.type.bodySm, color: t.colors.textSecondary },
    doneCard: { borderColor: t.colors.success },
    doneTitle: { ...t.type.title, color: t.colors.textPrimary },
    doneBody: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
