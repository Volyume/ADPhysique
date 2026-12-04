/**
 * Whether the Community component under it is drawn on the kit `Page` (LOC-871).
 *
 * Inside a Page (or `CommunityListScreen`) the page's token supplies the side
 * padding, so `Band`, `BandBody`, `SectionHeader` and `EntryRow` draw the
 * approved flat layout and add no side gutter of their own. Outside one (a
 * Community screen that has not adopted the page yet) they keep the gutter
 * they have always carried, so no screen is moved by this change.
 */
import { useContext } from 'react';
import { PageSideContext } from '../Page';

export function useInPage() {
  return useContext(PageSideContext) != null;
}
