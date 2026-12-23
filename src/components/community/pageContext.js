/**
 * Whether the Community component under it is drawn on the kit `Page` (LOC-871).
 *
 * Inside a Page (or `CommunityListScreen`) the page's token supplies the side
 * padding, so `Band`, `BandBody`, `SectionHeader` and `EntryRow` draw the
 * approved flat layout and add no side gutter of their own. Outside one (a
 * Community screen that has not adopted the page yet) they keep the gutter
 * they have always carried, so no screen is moved by this change.
 */
import { createContext, useContext } from 'react';
import { PageSideContext } from '../Page';

export function useInPage() {
  return useContext(PageSideContext) != null;
}

/**
 * Whether the section is drawn as a surface panel (owner order 19 Dec 2026: the Settings look, a muted label over
 * a rounded panel of rows). Rows inside a panel carry the panel's inner inset, since the panel, not the page, is
 * their edge.
 */
export const PanelContext = createContext(false);

/** Whether a flat Band outside a Page has already paid the side gutter, so nothing inside it adds a second one. */
export const GutterPaidContext = createContext(false);

export function useGutterPaid() {
  return useContext(GutterPaidContext);
}

export function useInPanel() {
  return useContext(PanelContext);
}
