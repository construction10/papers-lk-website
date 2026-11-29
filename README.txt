PAPERS.LK — SIMPLE CATEGORY FLOW + MATCHED ADMIN UPDATE
Version: 2026-11-29 category-tabs-v3

STUDENT FLOW
1. O/L or A/L level is selected (the level pages start with the relevant level).
2. The student chooses a subject from the active Admin-managed subject list.
3. Four consistent category tabs appear in this order:
   Past Papers, Marking Schemes, Short Notes, Model Papers.
4. Only published PDFs for the chosen level, subject and category are listed.
5. A student downloads the PDF without signing in.

SUBJECT LIST BEHAVIOUR
- All active subjects for the selected level are listed, including subjects that do
  not have published PDFs yet.
- A subject with no published PDFs remains selectable; its category tabs show
  zero items and explain that no published files are available yet.
- Hidden/inactive subjects are not shown to students.

TOP NAVIGATION
- Papers opens the shared flow and selects Past Papers by default after the
  student chooses a level and subject.
- Notes selects Short Notes by default.
- Marking selects Marking Schemes by default.
- O/L and A/L open the corresponding level flow.
- The student can still switch to any of the four category tabs afterwards.

VISUAL / ADMIN UPDATES
- Uses the existing PAPERS.LK navy, gold/orange, blue, purple and teal category
  colours rather than introducing a new visual identity.
- Resource titles are displayed in a larger framed title area; resource descriptions
  saved by the Admin are shown on the student page.
- Category tabs and PDF cards are responsive for phone, tablet and desktop.
- Admin upload type options and resource filters follow the same category order.
- The Admin resource title field is prominent; description, level, type, subject,
  year, PDF, publish state and existing table filters/actions remain available.
- Admin resource rows show category-colour labels and descriptions.
- Existing Subject Manager (O/L/A/L), Dashboard, Resources, Announcements,
  Homepage, Messages, Analytics, Languages and Website Settings navigation/views
  are retained. Existing Admin options/fields are not removed.
- Existing CSS/JS URLs have a version query to help browsers refresh updated files.

BACKEND / SECURITY
- No database schema change and no SQL migration are required for this update.
- Existing Supabase project URL and browser-safe publishable key are retained.
- Existing Auth, RLS, private PDF Storage, upload/edit/delete/publish and signed
  download logic are retained.
- No secret/service_role key is included.

IMPORTANT ADMIN FUNCTIONALITY NOTE
- Resource and Subject management remain connected to the Supabase database.
- In the previous project version, Homepage editor, Announcements, Messages,
  Analytics, Languages and general Website Settings included preview/placeholder
  areas. Their existing screens and controls are retained, but this update does
  not add new database tables or claim those sections are fully persistent/live.
  Connecting those areas as full CMS features would require a separate backend
  schema and implementation.

GITHUB PATCH UPLOAD
1. Extract the PATCH ZIP.
2. Open the GitHub repository root and choose Add file > Upload files.
3. Upload all files from the extracted patch, preserving their relative paths.
4. Replace matching files and commit.
5. Do not create a nested PAPERS_LK folder inside the repository.
6. Do not run SQL for this update.

Suggested commit message:
Update category tabs and keep full Admin controls
