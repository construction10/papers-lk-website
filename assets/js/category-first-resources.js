(() => {
  "use strict";
  const db = window.PAPERS_DB;
  const grid = document.querySelector("#resourceGrid");
  if (!grid) return;

  const TYPES = [
    { id: "past_paper", title: "Past Papers", si: "පසුගිය ප්‍රශ්න පත්‍ර", desc: "Official and school examination papers for practice.", icon: "▤" },
    { id: "model_paper", title: "Model Papers", si: "ආදර්ශ ප්‍රශ්න පත්‍ර", desc: "Model and practice papers to prepare for examinations.", icon: "▧" },
    { id: "marking_scheme", title: "Marking Schemes", si: "ලකුණු දීමේ පටිපාටි", desc: "Answer guides and marking criteria.", icon: "✓" },
    { id: "short_note", title: "Notes", si: "සටහන්", desc: "Revision notes and concise subject guides.", icon: "▣" },
    { id: "other", title: "Other Resources", si: "වෙනත් සම්පත්", desc: "Additional learning materials.", icon: "＋" }
  ];
  const level = grid.dataset.level || "OL";
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  const oldPanel = document.querySelector(".resource-filter-panel");
  if (oldPanel) oldPanel.hidden = true;
  grid.hidden = true;
  grid.innerHTML = "";

  const browser = document.createElement("section");
  browser.className = "category-first-browser";
  browser.innerHTML = `
    <div class="cf-step-heading">
      <span class="cf-kicker">STEP 01 · ${level === "OL" ? "ORDINARY LEVEL" : "ADVANCED LEVEL"}</span>
      <h2>What would you like to study?</h2>
      <p>Choose a resource category to find the materials you need.</p>
    </div>
    <div class="cf-category-grid" id="cfCategories" aria-label="Resource categories"></div>
    <div class="cf-subject-area" id="cfSubjectArea" hidden>
      <div class="cf-subject-heading">
        <div><span class="cf-kicker">STEP 02 · CHOOSE A SUBJECT</span><h3 id="cfSelectedCategory"></h3><p>Select a subject to view its available resources.</p></div>
        <button class="cf-back" id="cfBackCategories" type="button">← Change category</button>
      </div>
      <div class="cf-search-row">
        <input id="cfSearch" type="search" placeholder="Search subjects..." aria-label="Search subjects">
      </div>
      <div class="cf-subject-grid" id="cfSubjects" aria-live="polite"><p class="cf-loading">Loading subjects…</p></div>
    </div>
    <div class="cf-resource-area" id="cfResourceArea" hidden>
      <div class="cf-resource-heading">
        <div><span class="cf-kicker">STEP 03 · DOWNLOAD RESOURCES</span><h3 id="cfSelectedSubject"></h3><p id="cfResourceDescription">Choose a PDF to download.</p></div>
        <button class="cf-back" id="cfBackSubjects" type="button">← Change subject</button>
      </div>
      <div class="cf-resource-tools">
        <input id="cfResourceSearch" type="search" placeholder="Search title or year..." aria-label="Search resources">
        <select id="cfYear" aria-label="Filter by year"><option value="all">All years</option></select>
      </div>
    </div>`;
  grid.parentElement.insertBefore(browser, grid);

  const $ = selector => browser.querySelector(selector);
  const categoriesEl = $("#cfCategories");
  const subjectArea = $("#cfSubjectArea");
  const subjectsEl = $("#cfSubjects");
  const resourceArea = $("#cfResourceArea");
  let subjects = [];
  let resources = [];
  let activeType = null;
  let activeSubject = null;

  function categoryCount(type) {
    return resources.filter(item => item.resource_type === type).length;
  }

  function renderCategories() {
    categoriesEl.innerHTML = TYPES.map(type => {
      const count = categoryCount(type.id);
      return `<button class="cf-category-card" type="button" data-category="${type.id}">
        <span class="cf-category-icon">${type.icon}</span>
        <span class="cf-category-copy"><strong>${type.title}</strong><small>${type.si}</small><em>${count} ${count === 1 ? "resource" : "resources"}</em></span>
        <span class="cf-category-arrow">↗</span>
      </button>`;
    }).join("");
  }

  function renderSubjects() {
    const query = ($("#cfSearch").value || "").trim().toLowerCase();
    const available = subjects.filter(subject =>
      subject.level === level &&
      resources.some(item => item.subject_id === subject.id && item.resource_type === activeType) &&
      (!query || subject.name.toLowerCase().includes(query))
    ).sort((a,b) => a.name.localeCompare(b.name));
    if (!available.length) {
      subjectsEl.innerHTML = '<div class="cf-empty"><h4>No subjects found</h4><p>There are no published resources in this category yet.</p></div>';
      return;
    }
    subjectsEl.innerHTML = available.map(subject => {
      const count = resources.filter(item => item.subject_id === subject.id && item.resource_type === activeType).length;
      return `<button class="cf-subject-card" type="button" data-subject="${escapeHtml(subject.id)}">
        <span class="cf-subject-mark">${level === "OL" ? "O/L" : "A/L"}</span>
        <strong>${escapeHtml(subject.name)}</strong><small>${count} ${count === 1 ? "available item" : "available items"}</small><b>View resources ↗</b>
      </button>`;
    }).join("");
  }

  function renderResources() {
    const query = ($("#cfResourceSearch").value || "").trim().toLowerCase();
    const year = $("#cfYear").value;
    const items = resources.filter(item =>
      item.subject_id === activeSubject.id &&
      item.resource_type === activeType &&
      (year === "all" || String(item.exam_year || "") === year) &&
      (!query || [item.title,item.description,item.exam_year,item.original_file_name].join(" ").toLowerCase().includes(query))
    );
    if (!items.length) {
      grid.innerHTML = '<div class="public-empty"><span>⌕</span><h3>No matching resources</h3><p>Try another search or year.</p></div>';
      return;
    }
    grid.innerHTML = `<div class="cf-resource-grid">${items.map(item => `
      <article class="resource-card">
        <div class="resource-visual ${activeType === "short_note" ? "visual-purple" : activeType === "marking_scheme" ? "visual-green" : activeType === "model_paper" ? "visual-blue" : "visual-orange"}">
          <span class="file-badge">PDF</span><div class="big-file">▤</div>
          <span class="visual-caption">${escapeHtml(item.exam_year || "GENERAL")} / ${level}</span>
        </div>
        <div class="resource-info">
          <div class="resource-meta"><span>${escapeHtml(activeSubject.name)}</span><span class="new-tag">${escapeHtml(TYPES.find(t=>t.id===activeType)?.title || "RESOURCE")}</span></div>
          <h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || "Download this study resource and prepare with confidence.")}</p>
          <div class="resource-footer"><span>PDF DOCUMENT${item.exam_year ? " · " + escapeHtml(item.exam_year) : ""}</span><a href="#" data-download-path="${escapeHtml(item.file_path)}" aria-label="Download ${escapeHtml(item.title)}" title="Download PDF">↓</a></div>
        </div>
      </article>`).join("")}</div>`;
  }

  async function load() {
    if (!db) {
      categoriesEl.innerHTML = '<div class="cf-empty"><h4>Resources could not be loaded</h4><p>Please refresh the page later.</p></div>';
      return;
    }
    categoriesEl.innerHTML = '<p class="cf-loading">Loading resource categories…</p>';
    const [resourceResult, subjectResult] = await Promise.all([
      db.from("resources").select("id,subject_id,level,resource_type,title,description,exam_year,file_path,original_file_name,created_at")
        .eq("is_published", true).eq("level", level)
        .order("exam_year", {ascending:false, nullsFirst:false}).order("created_at", {ascending:false}),
      db.from("subjects").select("id,level,name,slug").eq("is_active", true).eq("level", level).order("name")
    ]);
    if (resourceResult.error || subjectResult.error) {
      console.error("PAPERS.LK resource loading failed:", resourceResult.error || subjectResult.error);
      categoriesEl.innerHTML = '<div class="cf-empty"><h4>Could not load resources</h4><p>Please refresh this page. If the problem continues, the administrator should check the database permissions.</p></div>';
      return;
    }
    resources = resourceResult.data || [];
    subjects = subjectResult.data || [];
    renderCategories();
  }

  categoriesEl.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeType = button.dataset.category;
    const type = TYPES.find(item => item.id === activeType);
    $("#cfSelectedCategory").textContent = type?.title || "Resources";
    categoriesEl.hidden = true;
    subjectArea.hidden = false;
    resourceArea.hidden = true;
    grid.hidden = true;
    $("#cfSearch").value = "";
    renderSubjects();
    subjectArea.scrollIntoView({behavior:"smooth",block:"start"});
  });

  subjectsEl.addEventListener("click", event => {
    const button = event.target.closest("[data-subject]");
    if (!button) return;
    activeSubject = subjects.find(subject => subject.id === button.dataset.subject);
    if (!activeSubject) return;
    $("#cfSelectedSubject").textContent = activeSubject.name;
    $("#cfResourceDescription").textContent = TYPES.find(t=>t.id===activeType)?.title + " · " + (level === "OL" ? "O/L" : "A/L");
    const years = [...new Set(resources.filter(item => item.subject_id === activeSubject.id && item.resource_type === activeType).map(item=>item.exam_year).filter(Boolean).map(String))].sort((a,b)=>Number(b)-Number(a));
    $("#cfYear").innerHTML = '<option value="all">All years</option>' + years.map(y=>'<option value="'+escapeHtml(y)+'">'+escapeHtml(y)+'</option>').join("");
    $("#cfResourceSearch").value = "";
    subjectArea.hidden = true;
    resourceArea.hidden = false;
    grid.hidden = false;
    renderResources();
    resourceArea.scrollIntoView({behavior:"smooth",block:"start"});
  });

  $("#cfBackCategories").addEventListener("click", () => {
    subjectArea.hidden = true;
    resourceArea.hidden = true;
    categoriesEl.hidden = false;
    grid.hidden = true;
  });
  $("#cfBackSubjects").addEventListener("click", () => {
    resourceArea.hidden = true;
    grid.hidden = true;
    subjectArea.hidden = false;
    renderSubjects();
  });
  $("#cfSearch").addEventListener("input", renderSubjects);
  $("#cfResourceSearch").addEventListener("input", renderResources);
  $("#cfYear").addEventListener("change", renderResources);

  grid.addEventListener("click", async event => {
    const link = event.target.closest("[data-download-path]");
    if (!link) return;
    event.preventDefault();
    const filePath = link.dataset.downloadPath;
    if (!filePath || !db) return;
    link.textContent = "…";
    link.setAttribute("aria-busy", "true");
    const downloadWindow = window.open("about:blank", "_blank");
    if (downloadWindow) downloadWindow.opener = null;
    const {data,error} = await db.storage.from("resource-pdfs").createSignedUrl(filePath, 600);
    link.textContent = "↓";
    link.removeAttribute("aria-busy");
    if (error || !data?.signedUrl) {
      if (downloadWindow) downloadWindow.close();
      alert("This PDF is not available at the moment. Please try again later.");
      console.error("PDF signed URL failed:", error);
      return;
    }
    if (downloadWindow) downloadWindow.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  });

  load();
})();