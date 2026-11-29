PAPERS.LK — SIMPLE STUDENT WEBSITE + CLEAN ADMIN UPDATE

PURPOSE
Make the student website very simple. A visitor should only need to:
  1. Choose O/L or A/L.
  2. Choose a subject.
  3. Choose the resource category (Past Papers, Model Papers, Short Notes,
     Marking Schemes, or Other where available).
  4. Download the published PDF.

STUDENT WEBSITE
- Removed the public search box, year/subject/sort dropdown filters, advanced
  filter panels and extra filter buttons from public resource pages.
- Kept the simple category choice cards because students still need to choose
  what kind of material they want.
- O/L and A/L pages show only active subjects with published resources for
  that level.
- Papers page asks for level, then subject, then shows Past/Model Paper choices.
- Notes and Marking pages ask for level and subject, then show matching files.
- Only published resources appear. Students do not need an account.
- Each resource has a clear title and a Download PDF action.
- Mobile and desktop use the same simple layout, adapted to screen width.
- Contact and About pages do not display the resource chooser.

ADMIN STUDIO
- No admin option or management function has been removed.
- Dashboard, Resources, Subjects, Announcements, Homepage, Messages, Analytics,
  Languages and Website Settings remain in the navigation.
- Resource upload/edit/delete/publish controls remain.
- Admin resource search/filter/sorting controls remain for managing large lists.
- Subject create/rename/hide/reactivate controls remain.
- The Admin Studio uses a cleaner, lighter visual style and responsive layout.

DATABASE / SECURITY
- No SQL migration is required for this UI update.
- Existing Supabase URL and publishable-key configuration is preserved.
- Existing Admin authentication, RLS, Storage and signed PDF download remain.
- No student login or registration is added.
- Never place a Supabase secret/service-role key in frontend files.

GITHUB PATCH UPLOAD
1. Download and extract the PATCH ZIP.
2. Open the existing papers-lk-website GitHub repository.
3. From the repository root choose Add file > Upload files.
4. Upload the extracted files while keeping their relative paths exactly as shown.
5. Do not create nested paths such as assets/assets/... or
   PAPERS_LK_Frontend/assets/... inside the repository.
6. Commit the files and wait for GitHub Pages to deploy.
7. Hard-refresh the site on desktop and phone (Ctrl+Shift+R on desktop).

The PATCH ZIP contains changed files only. The COMPLETE ZIP contains the whole
website project, including unchanged Supabase and Admin files.
