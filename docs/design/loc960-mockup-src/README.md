# LOC-960 revision 2 mock screens (not shipped)

Scratch screens that draw the six core screens from the app's own components, used to make the pictures in `docs/design/loc960-mockups.md`.
Nothing in `src/` or in the repository's harness was edited.

To reproduce (from the repository root, with a Chromium available to `scripts/paper-render`):

1. Copy `Mock.js` and `data.js` into `scripts/paper-render/loc969/`.
2. Copy `scripts/paper-render/paper-render.test.js` to `scripts/paper-render/zz-loc969.test.js`, add `'loc969'` to the allowed `SET` list (line ~168) and paste `driver-block.txt` just before `if (SET === 'kit-trial') {`.
3. `PAPER_RENDER_REDESIGN=1 PAPER_RENDER_THEME=light PAPER_RENDER_SET=loc969 PAPER_RENDER_ONLY=ActiveWorkoutScreen,SettingsWorkoutScreen PAPER_RENDER_WIDTH=360 PAPER_RENDER_FONT_SCALE=1 LOC969_SCREENS=cardHeader,cardLower,guide,history,historyFromLast,historyThin,records,recordsAll,recordsExact,recordsSince,manage,manageAll,settingsAfter npx jest --config scripts/paper-render/jest.config.js scripts/paper-render/zz-loc969.test.js`
4. `build.py <width> <fontscale>` cuts the viewport frames (paths inside are the author's `/tmp/loc969w`; edit them); `compose.py` makes the pair and journey pictures; `snap.js` shoots one page; `domtool.py` is the small HTML tree helper `build.py` uses to splice the card.
5. Delete `Mock.js`, `data.js` and `zz-loc969.test.js` from `scripts/paper-render` afterwards.
