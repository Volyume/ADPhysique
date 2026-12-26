/**
 * FoodRows: the foods of one diary card (the day's list, or one meal), with a line between them.
 *
 * Reordering (founder ruling 26 Dec 2026: "You should be able to reorder!!"): hold a food and move it, in one gesture. A
 * hold let go without moving starts selecting, as it always has. DragReorderList tells the two apart, and a sideways
 * swipe is neither. While selecting, each row also shows the app's drag handle. A row's screen-reader menu has "Select",
 * "Move up" and "Move down". `onReorder` gets the card's rows in their new order.
 */
import { Fragment } from 'react';
import DragReorderList from '../DragReorderList';
import { swapAdjacentBlocks } from '../../lib/reorder';
import { MealRule, SwipeableEntryRow, friendlyFoodName } from './EntryRow';

export default function FoodRows({
  rows, ruleAbove = false, onEdit, onDelete, selectionMode = false, selectedIds, onLongPressEntry, onToggleSelect,
  onReorder, onMarkEaten, scrollRef, scrollOffset, scrollEdges, readOnly = false, figuresWithheld = false,
}) {
  const canReorder = !readOnly && typeof onReorder === 'function' && rows.length > 1;
  const row = (entry, i) => (
    <>
      {i > 0 || ruleAbove ? <MealRule /> : null}
      <SwipeableEntryRow
        entry={entry}
        onEdit={() => onEdit?.(entry)}
        onDelete={onDelete}
        selectionMode={selectionMode}
        selected={!!selectedIds?.has(entry.id)}
        onSelect={readOnly ? null : () => onLongPressEntry?.(entry)}
        onToggleSelect={() => onToggleSelect?.(entry)}
        readOnly={readOnly}
        figuresWithheld={figuresWithheld}
        onMarkEaten={onMarkEaten}
        onMove={canReorder ? (way) => onReorder(swapAdjacentBlocks(rows, i, way), entry) : null}
        canMoveUp={i > 0}
        canMoveDown={i < rows.length - 1}
      />
    </>
  );
  if (readOnly) return rows.map((entry, i) => <Fragment key={entry.id}>{row(entry, i)}</Fragment>);
  return (
    <DragReorderList
      items={rows}
      keyExtractor={(e) => e.id}
      wholeRow
      // While selecting, a slow tap is still a tap on the row.
      onHold={(e) => (selectionMode ? onToggleSelect?.(e) : onLongPressEntry?.(e))}
      onReorder={(next) => { if (canReorder) onReorder(next); }}
      showHandles={selectionMode && canReorder}
      handleAccessibilityLabel={(e) => `Drag to reorder ${friendlyFoodName(e)}`}
      renderRow={({ item, index }) => row(item, index)}
      gap={0}
      scrollRef={scrollRef}
      scrollOffset={scrollOffset}
      edges={scrollEdges}
    />
  );
}
