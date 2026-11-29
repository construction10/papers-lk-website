PAPERS.LK — MOBILE VISUAL HIERARCHY PATCH

What is included:
- assets/css/style.css: full shared stylesheet with additional final mobile-only rules. Existing desktop styling is preserved.
- ol-resources.html and al-resources.html: remove the redundant “Find the right study material” mid-page heading row on both level pages.

Mobile improvements (up to 680px):
- Larger O/L and A/L grade choice cards with clearer hierarchy.
- Full-width white subject cards with larger text and comfortable touch targets.
- Larger search box, select controls, resource type buttons and clear button.
- Larger resource titles and metadata for easier reading.
- Responsive spacing and one-column cards on phones.
- No change to desktop layout (rules are scoped to mobile media queries).

No JavaScript, Supabase config, Admin logic, Database, SQL, or PDF storage behavior is changed.

GitHub upload: upload the contents of this patch at repository root, preserving paths:
  assets/css/style.css
  ol-resources.html
  al-resources.html
Do not create assets/assets/ or a nested project folder. Commit after confirming the paths.
