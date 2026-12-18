# Content panel: heading and subheading flow

## Goal

Make the Content panel work like the reference: main headings open a compact subheading list, and only clicking a subheading opens its editor. Main headings no longer have ordering or visibility controls.

## Interaction changes

1. **Simplify the main Content list**
   - Remove the up/down buttons and eye icon from every main heading, including Summary, Work Experience, Education, Skills and Certifications.
   - Keep the heading name, icon, entry count and chevron.
   - Clicking anywhere on the main heading opens that section's subheading list instead of opening all editing fields.
   - Leave section-ordering controls elsewhere, such as Customize, unchanged.

2. **Add a subheading-list view for every section**
   - Show the selected main heading at the top with a separate **Edit Heading** action.
   - Display one row per subheading with a six-dot drag handle, a readable label and an eye/eye-off button.
   - For Work Experience, Internship, Education, Projects, Awards, Certifications and Custom sections, use the entry's role/title followed by its company/organisation, with a numbered fallback for empty entries.
   - For Skills, treat each skill group as a subheading and show its group name plus a short skill preview.
   - For Summary, show one subheading containing a one-to-two-line preview of the summary text; use a clear fallback when it is empty.
   - Keep **Add Entry** or **Add Skill Group** in this view. Summary needs no add button because it has one editable subheading.
   - Put section renaming and section deletion behind **Edit Heading**, rather than showing those fields alongside the subheadings.

3. **Open only the selected subheading's editor**
   - Clicking a subheading row opens the existing editing fields for that entry or skill group only; other entries remain collapsed and are not shown as editors.
   - Clicking the Summary subheading opens the existing Summary rich-text editor and its AI action.
   - Preserve all current fields, formatting controls, entry deletion and AI actions inside the relevant editor.
   - **Done** or **Back** from an entry editor returns to its parent section's subheading list. **Done** or **Back** from that list returns to the main Content list.
   - Adding a new entry or skill group creates it and opens only that new subheading's editor.

## Drag ordering and visibility

- Make the six-dot handle the drag target for reordering subheadings within their main section; support mouse, touch and keyboard reordering.
- Update the resume's stored entry or skill-group order immediately after a drop so the live preview and exported PDF use the same order.
- Summary has only one subheading, so it has no meaningful reorder operation.
- Add per-subheading visibility, defaulting existing saved entries and skill groups to visible.
- Hiding a subheading removes only that entry or skill group from the live preview and PDF without deleting its content.
- Hiding the Summary subheading hides the Summary heading and text.
- When every subheading in a section is hidden, automatically hide the main section heading as well.
- When any subheading is made visible again, automatically show its main section heading.
- Exclude hidden content from AI resume serialization and entry selectors where those tools operate on visible resume content, while retaining it in browser storage and JSON backup/restore.

## Technical details

- Replace the single Content editing state with explicit navigation state for the selected main section and selected subheading, preserving the separate Personal Details flow.
- Extract reusable section-row and entry-editor rendering inside the existing studio structure rather than duplicating the editing fields.
- Add small typed helpers in a separate module for legacy visibility defaults, effective section visibility and reordering; keep the migrated studio component's existing wrapper and browser-storage approach unchanged.
- Add a focused sortable-drag dependency for the handle-based interaction and accessible keyboard support.
- Normalize old browser-stored and imported resumes without resetting their content or changing the current storage format beyond the new visibility flags.

## Verification

- Add unit tests proving that old entries default to visible, hiding every subheading hides the section, showing one restores it, and drag reordering changes only the intended section.
- In the browser, verify that main headings have no eye or up/down controls and initially open only subheading rows.
- Open Work Experience and confirm that clicking one job shows only that job's existing edit form; repeat for Summary and a Skills group.
- Drag two Work Experience entries and two Skills groups, then confirm the new order in the preview and after reload.
- Hide both Work Experience entries and confirm the whole section disappears; restore one and confirm both the entry and main heading return. Repeat the all-hidden check for Summary and Skills.
- Confirm Add Entry, Edit Heading, Back/Done, JSON export/import, paged preview recalculation and PDF output still work, with no browser console errors.
- Run the project tests and check the platform build result before committing the change.
