import ScreenHeader from './ScreenHeader';

export default function ModalHeader({ title, onClose, closePosition = 'right', rightAccessory = null, titleAlign }) {
  // LOC-861 (F-128): a thin wrapper, kept for its call sites. The one header
  // family is `ScreenHeader` (variant 'sheet'); this file only names it.
  return <ScreenHeader variant="sheet" title={title} onClose={onClose} closePosition={closePosition} rightAccessory={rightAccessory} titleAlign={titleAlign} />;
}
