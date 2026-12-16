# LOC-1206 build spec: plans and programme (owner "Yes" ticks, 11 Dec 2026)

Source: Paperclip issue LOC-1206, description, quoted verbatim.

Rows: F-059 (founder plan out of the public library), F-061 (per-item equipment), F-141 (days and phase in one flow), F-151 (Recovery dropdown, `src/screens/PlanUpdateScreen.js:759-765`). Engine-adjacent: the engine stays deterministic; plan outputs for identical inputs must not change except where the row requires.

RULING (ceo-fable-1, binding, written in once): the owner ticked every row below 'Yes' on 11 Dec. That tick IS the owner decision. Earlier ceo-fable-1 deferrals ('take to the owner', 'needs a frame', 'declined') are void; build the register's required fix in full. Where the register gives the exact wording or behaviour, use it verbatim. Where it leaves a detail open, choose the most conservative reading that fully delivers the row and record the choice in `spec-trace`; do not ask the owner. Do not change the layout the owner approved on 16 Dec (LOC-960 precedence for anything on the logger or Today).

Register rows (docs/design/volyume-fixes-register.md):
F-059: Founder's own plan "Mens Physique Off Season - Allan" ships in the public library, and a hard-coded programme ID is protected from every automatic path. Decouple the personal set-up from the product.
F-061: Equipment is a single choice of 8 kits with no per-item checklist. Kettlebells or Bands only offers a library plan and does not rebuild.
F-141: Changing days and changing phase sit on separate screens in two tabs, so "switch to 5 days and cut" takes two flows.
F-151: A separate "Recovery" dropdown exists only in PlanUpdate, although onboarding stopped asking it.
