(() => {
  "use strict";

  const db = window.PAPERS_DB;
  const grid = document.querySelector("#resourceGrid");
  if (!grid) return;

  const TYPE_ORDER = ["past_paper", "model_paper", "short_note", "marking_scheme", "other"];
  const TYPE_LABELS = {
    past_paper: "Past Papers",
    model_paper: "Model Papers",
    short_note: "Short Notes",
    marking_scheme: "Marking Schemes",
    other: "Other Resources"
  };
  const TYPE_DESCRIPTIONS = {
    past_paper: "Official and school examination papers for practice.",
    model_paper: "Model and practice papers to prepare for examinations.",
    short_note: "Revision notes and concise subject guides.",
    marking_scheme: "Answer guides and marking criteria.",
    other: "Additional learning materials."
  };

  const pageLevel = grid.dataset.level || "ALL";
  const allowedTypes = (grid.dataset.types || "").split(",").map(value => value.trim()).filter(Boolean);
  const pageTypeOrder = allowedTypes.length ? TYPE_ORDER.filter(type => allowedTypes.includes(type)) : TYPE_ORDER;
  const search = document.querySelector("#resourceSearch");
  const subjectFilter = document.querySelector("#subjectFilter");
  const yearFilter = document.querySelector("#yearFilter");
  const levelFilter = document.querySelector("#levelFilter");
  const sortFilter = document.querySelector("#sortFilter");
  const resultCount = document.querySelector("#resourceResultCount");
  const clearButton = document.querySelector("#clearResourceFilters");
  const filterButtons = [...document.querySelectorAll("#filters .filter")];

  let resources = [];
  let subjects = [];
  let subjectMap = new Map();
  let activeType = "all";

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function typeLabel(type) {
    return ({
      past_paper: "Past Paper",
      model_paper: "Model Paper",
      short_note: "Short Notes",
      marking_scheme: "Marking Scheme",
      other: "Other Resource"
    })[type] || "Resource";
  }

  function visualClass(type) {
    if (type === "short_note") return "visual-purple";
    if (type === "marking_scheme") return "visual-green";
    if (type === "model_paper") return "visual-blue";
    return "visual-orange";
  }

  function sortResources(items) {
    const sorted = [...items];
    const mode = sortFilter?.value || "year-desc";
    const dateValue = item => Date.parse(item.created_at || "") || 0;
    const yearValue = item => Number(item.exam_year) || 0;

    sorted.sort((a, b) => {
      if (mode === "year-asc") {
        return (yearValue(a) || 9999) - (yearValue(b) || 9999) || dateValue(b) - dateValue(a);
      }
      if (mode === "title-asc") {
        return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
      }
      if (mode === "oldest") return dateValue(a) - dateValue(b);
      if (mode === "newest") return dateValue(b) - dateValue(a);
      return yearValue(b) - yearValue(a) || dateValue(b) - dateValue(a);
    });
    return sorted;
  }

  function selectedResources() {
    const query = (search?.value || "").trim().toLocaleLowerCase();
    const selectedSubject = subjectFilter?.value || "all";
    const selectedYear = yearFilter?.value || "all";
    const selectedLevel = levelFilter?.value || "all";

    const filtered = resources.filter(item => {
      const subject = subjectMap.get(item.subject_id) || "General";
      const text = [
        item.title,
        item.description,
        item.original_file_name,
        subject,
        item.level === "OL" ? "O/L Ordinary Level" : "A/L Advanced Level",
        item.exam_year,
        typeLabel(item.resource_type)
      ].join(" ").toLocaleLowerCase();

      return (!query || text.includes(query))
        && (activeType === "all" || item.resource_type === activeType)
        && (selectedSubject === "all" || item.subject_id === selectedSubject)
        && (selectedYear === "all" || String(item.exam_year || "") === selectedYear)
        && (selectedLevel === "all" || item.level === selectedLevel);
    });

    return sortResources(filtered);
  }

  function renderCard(item) {
    const subject = subjectMap.get(item.subject_id) || "General";
    const levelLabel = item.level === "OL" ? "O/L" : "A/L";
    const description = item.description || "Download this study resource and prepare with confidence.";
    const searchValue = `${item.title} ${description} ${subject} ${levelLabel} ${item.exam_year || ""} ${typeLabel(item.resource_type)} ${item.original_file_name || ""}`;

    return `
      <article class="resource-card reveal" data-type="${escapeHtml(item.resource_type)}" data-level="${escapeHtml(item.level)}" data-subject="${escapeHtml(item.subject_id)}" data-year="${escapeHtml(item.exam_year || "")}" data-search="${escapeHtml(searchValue)}">
        <div class="resource-visual ${visualClass(item.resource_type)}">
          <span class="file-badge">PDF</span>
          <div class="big-file">▤</div>
          <span class="visual-caption">${escapeHtml(item.exam_year || "GENERAL")} / ${escapeHtml(levelLabel)}</span>
        </div>
        <div class="resource-info">
          <div class="resource-meta"><span>${escapeHtml(levelLabel)} · ${escapeHtml(subject.toUpperCase())}</span><span class="new-tag">${escapeHtml(typeLabel(item.resource_type).toUpperCase())}</span></div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(description)}</p>
          <div class="resource-footer"><span>PDF DOCUMENT${item.exam_year ? ` · ${escapeHtml(item.exam_year)}` : ""}</span><a href="#download" data-download-path="${escapeHtml(item.file_path)}" aria-label="Download ${escapeHtml(item.title)}" title="Download PDF">↓</a></div>
        </div>
      </article>`;
  }

  function renderGroup(items, type) {
    if (!items.length) return "";
    return `
      <section class="resource-type-group" aria-labelledby="group-${type}">
        <div class="resource-type-heading">
          <div><h3 id="group-${type}">${TYPE_LABELS[type] || "Other Resources"}</h3><p>${TYPE_DESCRIPTIONS[type] || "Additional learning materials."}</p></div>
          <span class="resource-group-count">${items.length} ${items.length === 1 ? "resource" : "resources"}</span>
        </div>
        <div class="resource-grid-inner">${items.map(renderCard).join("")}</div>
      </section>`;
  }

  function renderResults() {
    const visible = selectedResources();

    if (resultCount) {
      resultCount.textContent = resources.length
        ? `Showing ${visible.length} of ${resources.length} published ${resources.length === 1 ? "resource" : "resources"}`
        : "No published resources yet";
    }

    if (!resources.length) {
      grid.innerHTML = '<div class="public-empty"><span>▤</span><h3>No published resources yet</h3><p>New study materials will appear here when they are published by the PAPERS.LK admin.</p></div>';
      return;
    }

    if (!visible.length) {
      grid.innerHTML = '<div class="public-empty"><span>⌕</span><h3>No matching resources</h3><p>Try another search or clear some filters to see more study materials.</p><button class="clear-inline" type="button" data-clear-resource-filters>Clear filters</button></div>';
      return;
    }

    const levelOrder = pageLevel === "ALL" ? ["OL", "AL"] : [pageLevel];
    grid.innerHTML = levelOrder.map(level => {
      const levelItems = visible.filter(item => item.level === level);
      if (!levelItems.length) return "";
      const levelHeading = level === "OL" ? "Ordinary Level · O/L" : "Advanced Level · A/L";
      const levelDescription = level === "OL" ? "Resources for Grades 6–11." : "Resources for Grades 12–13.";
      const groups = pageTypeOrder.map(type => renderGroup(levelItems.filter(item => item.resource_type === type), type)).join("");
      return `<section class="resource-level-group">${pageLevel === "ALL" ? `<div class="resource-level-heading"><h2>${levelHeading}</h2><p>${levelDescription}</p></div>` : ""}${groups}</section>`;
    }).join("");

    grid.querySelectorAll(".reveal").forEach(element => element.classList.add("visible"));
  }

  function populateSelect(select, entries, firstLabel, valueOf, labelOf) {
    if (!select) return;
    const previous = select.value || "all";
    select.innerHTML = `<option value="all">${escapeHtml(firstLabel)}</option>${entries.map(entry => `<option value="${escapeHtml(valueOf(entry))}">${escapeHtml(labelOf(entry))}</option>`).join("")}`;
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
  }

  function updateFilterOptions() {
    const resourceSubjectIds = new Set(resources.map(resource => resource.subject_id));
    const availableSubjects = subjects
      .filter(subject => resourceSubjectIds.has(subject.id))
      .filter(subject => pageLevel === "ALL" || subject.level === pageLevel)
      .sort((a, b) => a.name.localeCompare(b.name));
    populateSelect(subjectFilter, availableSubjects, "All subjects", item => item.id, item => item.name);

    const years = [...new Set(resources.map(item => item.exam_year).filter(Boolean).map(String))]
      .sort((a, b) => Number(b) - Number(a));
    populateSelect(yearFilter, years, "All years", year => year, year => year);

    const levelField = levelFilter?.closest(".resource-filter-field");
    if (levelField) levelField.hidden = pageLevel !== "ALL";
  }

  function clearFilters() {
    if (search) search.value = "";
    if (subjectFilter) subjectFilter.value = "all";
    if (yearFilter) yearFilter.value = "all";
    if (levelFilter) levelFilter.value = "all";
    if (sortFilter) sortFilter.value = "year-desc";
    activeType = "all";
    filterButtons.forEach(button => button.classList.toggle("active", button.dataset.filter === "all"));
    renderResults();
  }

  async function loadResources() {
    if (!db) {
      grid.innerHTML = '<div class="public-empty"><h3>Resources could not be loaded</h3><p>The Supabase client is not configured. Please refresh later.</p></div>';
      return;
    }

    grid.innerHTML = '<div class="public-empty"><span>◌</span><h3>Loading resources…</h3><p>Connecting to the PAPERS.LK resource library.</p></div>';

    let query = db.from("resources")
      .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, original_file_name, created_at")
      .eq("is_published", true)
      .order("exam_year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (pageLevel !== "ALL") query = query.eq("level", pageLevel);
    if (allowedTypes.length) query = query.in("resource_type", allowedTypes);

    const { data, error } = await query;
    if (error) {
      console.error("Public resource query failed:", error);
      grid.innerHTML = '<div class="public-empty"><h3>Could not load resources</h3><p>Please refresh this page. If the problem continues, the site administrator should check the Supabase Data API and RLS settings.</p></div>';
      return;
    }

    const subjectQuery = db.from("subjects")
      .select("id, level, name")
      .eq("is_active", true);
    const { data: subjectData, error: subjectError } = pageLevel === "ALL"
      ? await subjectQuery
      : await subjectQuery.eq("level", pageLevel);

    if (subjectError) console.warn("Subject labels could not be loaded:", subjectError);
    subjects = subjectData || [];
    subjectMap = new Map(subjects.map(subject => [subject.id, subject.name]));
    resources = data || [];
    updateFilterOptions();
    renderResults();
    document.dispatchEvent(new CustomEvent("papers:resources-rendered"));
  }

  grid.addEventListener("click", async event => {
    const clear = event.target.closest("[data-clear-resource-filters]");
    if (clear) {
      clearFilters();
      return;
    }

    const link = event.target.closest("[data-download-path]");
    if (!link) return;
    event.preventDefault();
    const filePath = link.dataset.downloadPath;
    if (!filePath || !db) return;

    const originalText = link.textContent;
    link.textContent = "…";
    link.setAttribute("aria-busy", "true");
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

    if (downloadWindow) downloadWindow.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  });

  filterButtons.forEach(button => button.addEventListener("click", () => {
    filterButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeType = button.dataset.filter || "all";
    renderResults();
  }));

  [search, subjectFilter, yearFilter, levelFilter, sortFilter].forEach(control => {
    control?.addEventListener(control === search ? "input" : "change", renderResults);
  });
  clearButton?.addEventListener("click", clearFilters);

  loadResources();
})();
