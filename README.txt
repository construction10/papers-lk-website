PAPERS.LK — SUPABASE CONNECTED FRONTEND

PROJECT CONTENTS
- index.html: Home page; O/L and A/L cards open in separate new tabs.
- ol-resources.html: Live O/L resource library.
- al-resources.html: Live A/L resource library.
- admin.html: Protected Admin Studio (Supabase email/password login).
- papers.html, notes.html, marking.html, about.html, contact.html: Existing public pages.
- assets/js/supabase-config.js: Project URL and publishable browser key.
- assets/js/admin.js: Admin authentication, subjects, resource upload/edit/publish/delete.
- assets/js/public-resources.js: Public published-resource loading and short-lived PDF links.
- supabase/migrations/02_admin_rpc_and_public_signed_downloads.sql: Follow-up SQL needed after the first database SQL.

IMPORTANT SETUP
1. The first PAPERS.LK database/security SQL was run in Supabase before this ZIP was created.
2. In Supabase SQL Editor, run the file:
   supabase/migrations/02_admin_rpc_and_public_signed_downloads.sql
   This creates the safe admin-check RPC and corrects the public signed-download policy.
3. Confirm the administrator was added to private.admin_users using their Supabase Auth user UUID.
4. Host the extracted folder on HTTPS (for example GitHub Pages). Do not rely on opening admin.html from file:// for final authentication tests.
5. Open admin.html and sign in with the single manually-created Supabase admin account.
6. In Admin Studio, create the O/L and A/L subjects first. Then upload PDF files to the private resource-pdfs bucket.
7. Only resources marked Published are visible to students. Students do not register or log in.

SECURITY
- The Supabase publishable key is intended for browser use; it is not a secret.
- Never add a Supabase Secret/service_role key or database password to frontend files.
- Database table permissions, RLS policies, Storage policies, and the admin allowlist protect privileged operations.
- Student pages can read published resources and create time-limited signed links for published PDFs only.

NOTES
- Download analytics, announcements, contact inbox, homepage editing and several other Admin Studio panels remain later development phases. They are not represented as working features yet.
- Use a current browser and an HTTPS host for authentication and Storage testing.

RESOURCE LIBRARY UPDATE
- Student resource pages now load from the Supabase `resources` table.
- Home page resources are separated into O/L and A/L groups, then into Past Papers, Model Papers, Short Notes, Marking Schemes and Other Resources.
- O/L and A/L pages query only their own level and only active subjects used by published resources.
- Papers, Notes and Marking pages now show only their corresponding published resource types.
- Public filters include search, subject, year, level (on combined pages), type and sorting.
- The Admin Resource Library includes search, level, subject, type, year, publication-status filters and organized sorting.
- Draft resources remain hidden from public pages. Students do not need an account.

To update an already deployed copy, replace the matching website files with the files from this update and commit the changes to the GitHub Pages branch. Then hard-refresh the website (Ctrl+Shift+R).
