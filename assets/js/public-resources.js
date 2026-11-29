(() => {
  "use strict";

  const db = window.PAPERS_DB;
  const grid = document.querySelector("#resourceGrid");
  if (!grid) return;

  const pageLevel = grid.dataset.level || "ALL";
  const search = document.querySelector("#resourceSearch");
  const filterButtons = [...document.querySelectorAll("#filters .filter")];
  let resources = [];
  let activeFilter = "all";

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function cardType(type) {
    if (type === "short_note") return "notes";
    if (type === "marking_scheme") return "marking";
    if (type === "past_paper" || type === "model_paper") return "papers";
    return "other";
  }

  function typeLabel(type) {
    return ({
      past_paper: "PAST PAPER",
      model_paper: "MODEL PAPER",
      short_note: "SHORT NOTES",
      marking_scheme: "MARKING SCHEME",
      other: "RESOURCE"
    })[type] || "RESOURCE";
  }

  function visualClass(type) {
    if (type === "short_note") return "visual-purple";
    if (type === "marking_scheme") return "visual-green";
    return "visual-orange";
  }

  function applyFilters() {
    const query = (search?.value || "").trim().toLowerCase();
    grid.querySelectorAll(".resource-card").forEach(card => {
      const matchesType = activeFilter === "all" || card.dataset.type === activeFilter;
      const matchesQuery = !query || `${card.dataset.search || ""} ${card.innerText}`.toLowerCase().includes(query);
      card.hidden = !(matchesType && matchesQuery);
    });
  }

  function render(items, subjectMap) {
    if (!items.length) {
      grid.innerHTML = '<div class="public-empty"><span>▤</span><h3>No published resources yet</h3><p>New study materials will appear here when they are published by the PAPERS.LK admin.</p></div>';
      return;
    }

    grid.innerHTML = items.map(item => {
      const subject = subjectMap.get(item.subject_id) || "General";
      const levelLabel = item.level === "OL" ? "O/L" : "A/L";
      const description = item.description || "Download this study resource and prepare with confidence.";
      const searchValue = `${item.title} ${subject} ${levelLabel} ${item.exam_year || ""} ${typeLabel(item.resource_type)}`;
      return `
        <article class="resource-card reveal" data-type="${cardType(item.resource_type)}" data-search="${escapeHtml(searchValue)}">
          <div class="resource-visual ${visualClass(item.resource_type)}">
            <span class="file-badge">PDF</span>
            <div class="big-file">▤</div>
            <span class="visual-caption">${escapeHtml(item.exam_year || levelLabel)} / ${escapeHtml(levelLabel)}</span>
          </div>
          <div class="resource-info">
            <div class="resource-meta"><span>${escapeHtml(levelLabel)} · ${escapeHtml(subject.toUpperCase())}</span><span class="new-tag">${escapeHtml(typeLabel(item.resource_type))}</span></div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(description)}</p>
            <div class="resource-footer"><span>PDF DOCUMENT</span><a href="#" data-download-path="${escapeHtml(item.file_path)}" aria-label="Download ${escapeHtml(item.title)}">↗</a></div>
          </div>
        </article>`;
    }).join("");

    grid.querySelectorAll(".reveal").forEach(element => element.classList.add("visible"));
    applyFilters();
    document.dispatchEvent(new CustomEvent("papers:resources-rendered"));
  }

  async function loadResources() {
    if (!db) {
      grid.innerHTML = '<div class="public-empty"><h3>Resources could not be loaded</h3><p>The Supabase client is not configured. Please refresh later.</p></div>';
      return;
    }

    grid.innerHTML = '<div class="public-empty"><span>◌</span><h3>Loading resources…</h3><p>Connecting to the PAPERS.LK resource library.</p></div>';

    let query = db.from("resources")
      .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, created_at")
      .eq("is_published", true)
      .order("exam_year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (pageLevel !== "ALL") query = query.eq("level", pageLevel);

    const { data, error } = await query;
    if (error) {
      console.error("Public resource query failed:", error);
      grid.innerHTML = '<div class="public-empty"><h3>Could not load resources</h3><p>Please refresh this page. If the problem continues, the site administrator should check the Supabase Data API and RLS settings.</p></div>';
      return;
    }

    const { data: subjectData, error: subjectError } = await db.from("subjects")
      .select("id, name")
      .eq("is_active", true);

    if (subjectError) console.warn("Subject labels could not be loaded:", subjectError);
    const subjectMap = new Map((subjectData || []).map(subject => [subject.id, subject.name]));
    resources = data || [];
    render(resources, subjectMap);
  }

  grid.addEventListener("click", async event => {
    const link = event.target.closest("[data-download-path]");
    if (!link) return;
    event.preventDefault();
    const filePath = link.dataset.downloadPath;
    if (!filePath) return;

    const originalText = link.textContent;
    link.textContent = "…";
    link.setAttribute("aria-busy", "true");
    // Open a blank tab synchronously inside the user's click to avoid popup blocking.
    const downloadWindow = window.open("about:blank", "_blank");
    if (downloadWindow) downloadWindow.opener = null;
    const { data, error } = await db.storage.from("resource-pdfs").createSignedUrl(filePath, 600);
    link.textContent = originalText;
    link.removeAttribute("aria-busy");

    if (error || !data?.signedUrl) {
      if (downloadWindow) downloadWindow.close();
      alert("This PDF is not available at the moment. Please try again later.");
      console.error("PDF signed URL failed:", error);
      return;
    }

    if (downloadWindow) {
      downloadWindow.location.href = data.signedUrl;
    } else {
      window.location.href = data.signedUrl;
    }
  });

  filterButtons.forEach(button => button.addEventListener("click", () => {
    filterButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeFilter = button.dataset.filter || "all";
    applyFilters();
  }));
  search?.addEventListener("input", applyFilters);

  loadResources();
})();
