/**
 * AX-11 (launch accessibility audit, Medium, device-conditional/source-
 * confirmed): PlansScreen used to nest the "Plan options" TouchableOpacity
 * inside the accessible PressableCard for both the live and archived plan
 * cards, and nested the folder-options button inside the folder-header
 * TouchableOpacity. Touchable parents are accessible elements by default, and
 * on iOS an accessible parent commonly groups its descendants -- so the
 * nested secondary action was never a separate VoiceOver focus stop, and the
 * nested press handling was a double-activation risk.
 *
 * RE-PINNED under Campaign 25 (PLANS-SCREEN-SPEC.md §2/§3): renderPlanCard
 * and the archived section's duplicated card JSX are RETIRED. Every place a
 * non-hero plan renders (folder bodies, the unfiled list, the archived list)
 * now goes through the single CompactPlanRow component. The AX-11 shape is
 * unchanged in principle -- the primary action (open plan) and the secondary
 * action (options) stay SIBLINGS under one plain, non-interactive View, never
 * one nested inside the other -- but the row no longer needs the old
 * absolutely-positioned overlay button (a compact row has no card padding to
 * overlay against): the options button, and the previous-only "Set active"
 * button, are laid out as true flex siblings of the row's PressableCard.
 * This suite re-pins:
 *   - CompactPlanRow's own JSX shape (options button, and Set active when
 *     present, are siblings of the PressableCard, never nested inside it).
 *   - every call site wires CompactPlanRow's onPress/onLongPress/onOptions/
 *     onSetActive to the same handlers the retired cards used (View plan,
 *     handlePlanOptions/handleArchivedPlanOptions, handleSetActive), so no
 *     capability was dropped in the retirement.
 *   - archived rows pass onSetActive={null} and the `archived` variant --
 *     activation stays inside the archived options sheet, never inline.
 *   - the folder header's own AX-11 sibling shape (folderHeaderPress /
 *     options button), untouched by this campaign, stays pinned as before.
 *
 * RE-PINNED AGAIN (LOC-864, piece 7): the rows are hairline rows on the open Train overview (Press and Icon, no
 * TouchableOpacity, no row box), and the three lists are built by one `renderPlanRows`. The AX-11 shape pinned is
 * the same: open plan, Set active and options are SIBLINGS under one plain View, never nested in one another.
 *
 * PlansScreen has no existing real-render test harness (only source guards
 * -- see PlansScreen.loadErrorState.guard.test.js), so this follows the same
 * fs.readFileSync + regex convention.
 */
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'PlansScreen.js'), 'utf8');

// Returns the substring spanning a JSX element's own open tag through its matching close tag, found by counting
// nested open/close occurrences of the same tag name starting from `openIndex` (the index of the first `<`).
function spanOf(tagName, openIndex) {
  const openRe = new RegExp(`<${tagName}[\\s>]`, 'g');
  const closeTag = `</${tagName}>`;
  openRe.lastIndex = openIndex;
  let depth = 0;
  let cursor = openIndex;
  for (;;) {
    openRe.lastIndex = cursor;
    const nextOpen = openRe.exec(source);
    const nextClose = source.indexOf(closeTag, cursor);
    if (nextClose === -1) throw new Error(`No closing ${closeTag} found`);
    if (nextOpen && nextOpen.index < nextClose) {
      depth += 1;
      cursor = nextOpen.index + 1;
    } else {
      depth -= 1;
      cursor = nextClose + closeTag.length;
      if (depth === 0) return source.slice(openIndex, cursor);
    }
  }
}

describe('CompactPlanRow AX-11: the row pressable and its options button are siblings', () => {
  const fnStart = source.indexOf('function CompactPlanRow(');
  const fnEnd = source.indexOf('\nexport default function PlansScreen');
  const rowFn = source.slice(fnStart, fnEnd);

  test('CompactPlanRow is found and is a sibling function component (not nested in PlansScreen)', () => {
    expect(fnStart).toBeGreaterThan(-1);
    expect(fnEnd).toBeGreaterThan(fnStart);
  });

  const openIdx = rowFn.indexOf('<Press label={name}');
  const pressableSpan = spanOf('Press', fnStart + openIdx);

  test('the row Press is found and does not contain the options control', () => {
    expect(openIdx).toBeGreaterThan(-1);
    expect(pressableSpan).not.toMatch(/onPress=\{onOptions\}/);
    expect(pressableSpan).not.toMatch(/plan options/i);
  });

  test('Set active and the options control are siblings that follow the Press, never nested inside it', () => {
    const afterPressableIdx = fnStart + openIdx + pressableSpan.length;
    const afterPressable = source.slice(afterPressableIdx, afterPressableIdx + 800);
    expect(afterPressable).toMatch(/\{onSetActive \? \(/);
    expect(afterPressable).toMatch(/title="Set active"/);
    expect(afterPressable).toMatch(/onPress=\{onSetActive\}/);
    expect(afterPressable).toMatch(/<Press label=\{archived \? 'Archived plan options' : 'Plan options'\} onPress=\{onOptions\} visual=\{24\}/);
  });

  test('the row press and long-press stay generic props, wired per call site, independent of the options action', () => {
    expect(pressableSpan).toMatch(/onPress=\{onPress\}/);
    expect(pressableSpan).toMatch(/onLongPress=\{onLongPress\}/);
    expect(pressableSpan).toMatch(/label=\{name\}/);
  });

  test('the whole row sits under one plain, non-interactive View (no onPress/onLongPress of its own)', () => {
    const wrapOpenIdx = rowFn.indexOf('<View style={[styles.compactRow,');
    expect(wrapOpenIdx).toBeGreaterThan(-1);
    expect(wrapOpenIdx).toBeLessThan(openIdx);
    const wrapOwnOpenTag = rowFn.slice(wrapOpenIdx, rowFn.indexOf('>', wrapOpenIdx) + 1);
    expect(wrapOwnOpenTag).not.toMatch(/onPress|onLongPress|accessibilityRole|accessibilityLabel/);
  });

  test('the options control has a hit area of at least 48 dp (F-311 and the 48 dp rule)', () => {
    expect(source).toMatch(/moreControl: \{ minWidth: 48, minHeight: 48/);
  });
});

describe('CompactPlanRow call sites: every retired capability is still wired', () => {
  const at = source.indexOf('const renderPlanRows =');
  const builder = source.slice(at, at + 800);

  test('the one row builder wires View plan, options and Set active to the same handlers the cards used', () => {
    expect(at).toBeGreaterThan(-1);
    expect(builder).toMatch(/onPress=\{\(\) => openPlan\(plan\)\}/);
    expect(source).toMatch(/const openPlan = \(plan\) => navigation\.navigate\('PlanDetail', \{ planId: plan\.id, isLibrary: false \}\);/);
    expect(builder).toMatch(/onLongPress=\{\(\) => optionsFor\(plan\)\}/);
    expect(builder).toMatch(/onOptions=\{\(\) => optionsFor\(plan\)\}/);
    expect(builder).toMatch(/onSetActive=\{archived \? null : \(\) => handleSetActive\(plan\)\}/);
    expect(builder).toMatch(/archived=\{archived\}/);
    // The default options sheet is the live-plan one.
    expect(builder).toMatch(/optionsFor = handlePlanOptions/);
  });

  test('folder-body and unfiled rows are built with the live options sheet and Set active', () => {
    expect(source).toContain('? renderPlanRows(filed)');
    expect(source).toContain('renderPlanRows(unfiledPlans)');
  });

  test('archived rows reach handleArchivedPlanOptions; Set active is null, never inline', () => {
    expect(source).toContain('renderPlanRows(archivedPlans, { archived: true, optionsFor: handleArchivedPlanOptions })');
    expect(builder).not.toMatch(/unarchivePlan/);
  });
});

describe('PlansScreen AX-11: folder header toggle and folder options are siblings', () => {
  const openIdx = source.indexOf('<Press\n                            label={`${folder.name}, ${filed.length} plan');
  const toggleSpan = spanOf('Press', openIdx);

  test('folderHeader itself is a plain, non-interactive View (no onPress of its own)', () => {
    const headerOpenIdx = source.indexOf('<View style={styles.folderHeader}>');
    expect(headerOpenIdx).toBeGreaterThan(-1);
    expect(headerOpenIdx).toBeLessThan(openIdx);
    const headerSpan = spanOf('View', headerOpenIdx);
    const headerOwnOpenTag = headerSpan.slice(0, headerSpan.indexOf('>') + 1);
    expect(headerOwnOpenTag).not.toMatch(/onPress|onLongPress|accessibilityRole|accessibilityLabel/);
  });

  test('the toggle does not contain the folder-options control', () => {
    expect(openIdx).toBeGreaterThan(-1);
    expect(toggleSpan).not.toMatch(/folder options/);
  });

  test('the folder-options control is a sibling immediately after the toggle closes', () => {
    const afterToggle = source.slice(openIdx + toggleSpan.length, openIdx + toggleSpan.length + 400);
    expect(afterToggle).toMatch(/^\s*<Press label=\{`\$\{folder\.name\} folder options`\} onPress=\{\(\) => handleFolderOptions\(folder\)\}/);
  });

  test('both actions keep their original handlers, unchanged and independent of each other', () => {
    expect(toggleSpan).toMatch(/onPress=\{\(\) => toggleFolder\(folder\.id\)\}/);
    expect(toggleSpan).toMatch(/onLongPress=\{\(\) => handleFolderOptions\(folder\)\}/);
    expect(toggleSpan).toMatch(/accessibilityState=\{\{ expanded: !collapsed \}\}/);
  });
});
