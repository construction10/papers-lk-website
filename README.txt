PAPERS.LK — SUBJECT-FIRST RESOURCE FLOW + RESPONSIVE NAVIGATION UPDATE

This project update keeps the existing PAPERS.LK visual identity, colour palette,
Supabase configuration, Admin authentication, PDF storage integration and
published-resource download flow.

WHAT CHANGED

1. Consistent mobile navigation
   - The public menu toggle now opens and closes consistently on every public page.
   - The menu closes after a link is selected, when clicking outside, on Escape,
     and when resizing back to desktop width.
   - The mobile menu has its own vertical scrolling area for smaller screens.
   - Admin sidebar menu also closes reliably on mobile.

2. Subject-first public resource browsing
   - O/L Resources page starts with active O/L subjects only.
   - A/L Resources page starts with active A/L subjects only.
   - Homepage, Papers, Notes and Marking pages first ask the visitor to choose
     O/L or A/L, then a subject.
   - After a subject is chosen, the visitor sees that subject's published
     resources, with search, year, resource-type and sorting filters.
   - Papers, Notes and Marking pages remain restricted to their matching types.
   - Contact and About pages do not receive the subject browser.

3. Admin Subject Manager
   - A separate Subjects panel has O/L Subjects and A/L Subjects tabs.
   - Admin can create subjects for either level, rename a subject, and hide or
     reactivate a subject.
   - The active-level list displays the resource count for each subject.
   - Upload forms continue to select only active subjects for the chosen level.

DATABASE / SECURITY

- No new SQL migration is required for this update.
- Existing subjects and resources tables are used.
- No Student login or registration is added.
- Existing Supabase URL and publishable key configuration is preserved.
- Do not put a Supabase secret/service-role key in the frontend.

GITHUB UPDATE (PATCH ZIP)

1. Extract the patch ZIP.
2. Keep the included relative paths (admin.html, index.html, assets/..., etc.).
3. In the existing papers-lk-website repository, use Add file > Upload files.
4. Upload the extracted files/folders from the patch at the repository root.
5. Confirm that paths are not nested (for example, assets/css/style.css,
   NOT assets/assets/css/style.css and NOT PAPERS_LK_Frontend/assets/css/style.css).
6. Commit the update and wait for GitHub Pages to deploy.
7. On phone and desktop, hard-refresh the site before testing.

The patch contains only the changed page, stylesheet and JavaScript files.
The complete ZIP contains the full PAPERS_LK_Frontend project structure.
