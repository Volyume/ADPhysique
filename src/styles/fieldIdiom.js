/**
 * The one field idiom on the redesign path (LOC-1117, review of 313bef406). The approved frames draw every field the
 * same way (loc742-samples parts.js 'fields'): a muted `detail` label over the value in the `label` role. The shared
 * Dropdown, TextField, FieldLabel and FieldRow all read their roles from here, so the roles cannot drift apart.
 */
export const FIELD_LABEL_ROLE = 'detail';
export const FIELD_VALUE_ROLE = 'label';
