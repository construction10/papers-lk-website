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
  const filterPanel = document.querySelector(".resource-filter-panel");
  const resourceSection = grid.closest(".resources-section") || grid.parentElement;

  let resources = [];
  let subjects = [];
  let subjectMap = new Map();
  let activeType = "all";
  let selectedLevel = pageLevel === "ALL" ? null : pageLevel;
  let selectedSubjectId = null;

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

  // Build a consistent subject-first flow on every resource library page.
  // The contact page does not load this script, so it is intentionally untouched.
  const subjectBrowser = document.createElement("div");
  subjectBrowser.className = "subject-first-browser reveal visible";
  subjectBrowser.id = "subjectFirstBrowser";
  subjectBrowser.innerHTML = `
    <section class="subject-step level-choice-step" id="levelChoiceStep" ${pageLevel === "ALL" ? "" : "hidden"}>
      <div class="subject-step-heading">
        <span class="subject-step-kicker">STEP 01</span>
        <h2>Choose your exam level</h2>
        <p>Start by selecting O/L or A/L. We will show only the subjects for that level.</p>
      </div>
      <div class="level-choice-grid">
        <button class="level-choice-card ol-choice" type="button" data-level-choice="OL">
          <span class="level-choice-grade">GRADES 6–11</span><strong>O/L</strong><span>Ordinary Level subjects</span><b>Choose O/L ↗</b>
        </button>
        <button class="level-choice-card al-choice" type="button" data-level-choice="AL">
          <span class="level-choice-grade">GRADES 12–13</span><strong>A/L</strong><span>Advanced Level subjects</span><b>Choose A/L ↗</b>
        </button>
      </div>
    </section>
    <section class="subject-step subject-choice-step" id="subjectChoiceStep" ${pageLevel === "ALL" ? "hidden" : ""}>
      <div class="subject-step-heading">
        <span class="subject-step-kicker" id="subjectStepKicker">STEP 01 · O/L</span>
        <h2>Choose your subject</h2>
        <p>Select a subject first. Its papers, notes and marking schemes will appear next.</p>
      </div>
      <button class="subject-back-level" id="changeExamLevel" type="button" ${pageLevel === "ALL" ? "" : "hidden"}>← Change exam level</button>
      <div class="subject-choice-grid" id="subjectChoiceGrid" aria-live="polite">
        <div class="subject-choice-loading">Loading available subjects…</div>
      </div>
    </section>
    <div class="selected-subject-toolbar" id="selectedSubjectToolbar" hidden>
      <div class="selected-subject-copy"><span>SELECTED SUBJECT</span><strong id="selectedSubjectName"></strong><small id="selectedSubjectLevel"></small></div>
      <button class="subject-change-button" id="changeSubject" type="button">← Change subject</button>
    </div>`;

  if (filterPanel && resourceSection) resourceSection.insertBefore(subjectBrowser, filterPanel);
  else grid.parentElement.insertBefore(subjectBrowser, grid);

  if (filterPanel) filterPanel.hidden = true;
  grid.hidden = true;

  const levelChoiceStep = subjectBrowser.querySelector("#levelChoiceStep");
  const subjectChoiceStep = subjectBrowser.querySelector("#subjectChoiceStep");
  const subjectChoiceGrid = subjectBrowser.querySelector("#subjectChoiceGrid");
  const selectedSubjectToolbar = subjectBrowser.querySelector("#selectedSubjectToolbar");
  const selectedSubjectName = subjectBrowser.querySelector("#selectedSubjectName");
  const selectedSubjectLevel = subjectBrowser.querySelector("#selectedSubjectLevel");

  function getSubjectResources(subjectId) {
    return resources.filter(item => item.subject_id === subjectId);
  }

  function renderSubjectChoices() {
    if (!subjectChoiceGrid) return;
    const visibleSubjects = subjects
      .filter(subject => !selectedLevel || subject.level === selectedLevel)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    if (!visibleSubjects.length) {
      subjectChoiceGrid.innerHTML = `<div class="public-empty subject-empty"><span>▦</span><h3>No subjects available yet</h3><p>The administrator has not added any active ${selectedLevel === "OL" ? "O/L" : "A/L"} subjects yet.</p></div>`;
      return;
    }

    subjectChoiceGrid.innerHTML = visibleSubjects.map(subject => {
      const count = getSubjectResources(subject.id).length;
      const levelLabel = subject.level === "OL" ? "O/L SUBJECT" : "A/L SUBJECT";
      return `
        <button class="subject-choice-card" type="button" data-subject-id="${escapeHtml(subject.id)}">
          <span class="subject-choice-level">${levelLabel}</span>
          <strong>${escapeHtml(subject.name)}</strong>
          <small>${count} published ${count === 1 ? "resource" : "resources"}</small>
          <span class="subject-choice-arrow" aria-hidden="true">↗</span>
        </button>`;
    }).join("");
  }

  function openSubject(subjectId) {
    const subject = subjects.find(item => item.id === subjectId && item.level === selectedLevel);
    if (!subject) return;

    selectedSubjectId = subject.id;
    selectedSubjectName.textContent = subject.name;
    selectedSubjectLevel.textContent = subject.level === "OL" ? "Ordinary Level · O/L" : "Advanced Level · A/L";
    levelChoiceStep.hidden = true;
    subjectChoiceStep.hidden = true;
    selectedSubjectToolbar.hidden = false;

    if (filterPanel) filterPanel.hidden = false;
    grid.hidden = false;
    resetFilterValues();
    updateFilterOptions();
    renderResults();
  }

  function backToSubjects() {
    selectedSubjectId = null;
    selectedSubjectToolbar.hidden = true;
    if (filterPanel) filterPanel.hidden = true;
    grid.hidden = true;
    if (pageLevel === "ALL" && !selectedLevel) {
      levelChoiceStep.hidden = false;
      subjectChoiceStep.hidden = true;
    } else {
      levelChoiceStep.hidden = true;
      subjectChoiceStep.hidden = false;
    }
    resetFilterValues();
    renderSubjectChoices();
  }

  function backToLevels() {
    selectedSubjectId = null;
    selectedLevel = null;
    selectedSubjectToolbar.hidden = true;
    subjectChoiceStep.hidden = true;
    levelChoiceStep.hidden = false;
    if (filterPanel) filterPanel.hidden = true;
    grid.hidden = true;
    resetFilterValues();
  }

  function resetFilterValues() {
    if (search) search.value = "";
    if (subjectFilter) subjectFilter.value = "all";
    if (yearFilter) yearFilter.value = "all";
    if (levelFilter) levelFilter.value = selectedLevel || "all";
    if (sortFilter) sortFilter.value = "year-desc";
    activeType = "all";
    filterButtons.forEach(button => button.classList.toggle("active", button.dataset.filter === "all"));
  }

  function sortResources(items) {
    const sorted = [...items];
    const mode = sortFilter?.value || "year-desc";
    const dateValue = item => Date.parse(item.created_at || "") || 0;
    const yearValue = item => Number(item.exam_year) || 0;

    sorted.sort((a, b) => {
      if (mode === "year-asc") return (yearValue(a) || 9999) - (yearValue(b) || 9999) || dateValue(b) - dateValue(a);
      if (mode === "title-asc") return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
      if (mode === "oldest") return dateValue(a) - dateValue(b);
      if (mode === "newest") return dateValue(b) - dateValue(a);
      return yearValue(b) - yearValue(a) || dateValue(b) - dateValue(a);
    });
    return sorted;
  }

  function selectedResources() {
    if (!selectedSubjectId) return [];
    const query = (search?.value || "").trim().toLocaleLowerCase();
    const selectedYear = yearFilter?.value || "all";
    const activeLevel = selectedLevel || pageLevel;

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

      return item.subject_id === selectedSubjectId
        && item.level === activeLevel
        && (!query || text.includes(query))
        && (activeType === "all" || item.resource_type === activeType)
        && (selectedYear === "all" || String(item.exam_year || "") === selectedYear);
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
          <span class="file-badge">PDF</span><div class="big-file">▤</div>
          <span class="visual-caption">${escapeHtml(item.exam_year || "GENERAL")} / ${escapeHtml(levelLabel)}</span>
        </div>
        <div class="resource-info">
          <div class="resource-meta"><span>${escapeHtml(levelLabel)} · ${escapeHtml(subject.toUpperCase())}</span><span class="new-tag">${escapeHtml(typeLabel(item.resource_type).toUpperCase())}</span></div>
          <h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(description)}</p>
          <div class="resource-footer"><span>PDF DOCUMENT${item.exam_year ? ` · ${escapeHtml(item.exam_year)}` : ""}</span><a href="#download" data-download-path="${escapeHtml(item.file_path)}" aria-label="Download ${escapeHtml(item.title)}" title="Download PDF">↓</a></div>
        </div>
      </article>`;
  }

  function renderGroup(items, type) {
    if (!items.length) return "";
    return `
      <section class="resource-type-group" aria-labelledby="group-${type}">
        <div class="resource-type-heading"><div><h3 id="group-${type}">${TYPE_LABELS[type] || "Other Resources"}</h3><p>${TYPE_DESCRIPTIONS[type] || "Additional learning materials."}</p></div>
          <span class="resource-group-count">${items.length} ${items.length === 1 ? "resource" : "resources"}</span>
        </div>
        <div class="resource-grid-inner">${items.map(renderCard).join("")}</div>
      </section>`;
  }

  function renderResults() {
    if (!selectedSubjectId) return;
    const visible = selectedResources();
    const scoped = getSubjectResources(selectedSubjectId).filter(item => item.level === selectedLevel);
    const subject = subjects.find(item => item.id === selectedSubjectId);

    if (resultCount) {
      resultCount.textContent = `Showing ${visible.length} of ${scoped.length} published ${scoped.length === 1 ? "resource" : "resources"} for ${subject?.name || "this subject"}`;
    }

    if (!scoped.length) {
      grid.innerHTML = `<div class="public-empty"><span>▤</span><h3>No resources published for ${escapeHtml(subject?.name || "this subject")} yet</h3><p>More study materials will appear here when the PAPERS.LK admin publishes them.</p><button class="clear-inline" type="button" data-back-to-subjects>← Choose another subject</button></div>`;
      return;
    }

    if (!visible.length) {
      grid.innerHTML = '<div class="public-empty"><span>⌕</span><h3>No matching resources</h3><p>Try another search or clear some filters to see more study materials.</p><button class="clear-inline" type="button" data-clear-resource-filters>Clear filters</button></div>';
      return;
    }

    const grouped = pageTypeOrder.map(type => renderGroup(visible.filter(item => item.resource_type === type), type)).join("");
    grid.innerHTML = grouped || '<div class="public-empty"><h3>No resources match this resource type</h3><p>Choose another type or clear the filters.</p><button class="clear-inline" type="button" data-clear-resource-filters>Clear filters</button></div>';
    grid.querySelectorAll(".reveal").forEach(element => element.classList.add("visible"));
  }

  function populateSelect(select, entries, firstLabel, valueOf, labelOf) {
    if (!select) return;
    const previous = select.value || "all";
    select.innerHTML = `<option value="all">${escapeHtml(firstLabel)}</option>${entries.map(entry => `<option value="${escapeHtml(valueOf(entry))}">${escapeHtml(labelOf(entry))}</option>`).join("")}`;
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
  }

  function updateFilterOptions() {
    const subjectResources = selectedSubjectId ? getSubjectResources(selectedSubjectId) : [];
    const years = [...new Set(subjectResources.map(item => item.exam_year).filter(Boolean).map(String))]
      .sort((a, b) => Number(b) - Number(a));
    populateSelect(yearFilter, years, "All years", year => year, year => year);

    const subjectField = subjectFilter?.closest(".resource-filter-field");
    const levelField = levelFilter?.closest(".resource-filter-field");
    if (subjectField) subjectField.hidden = true;
    if (levelField) levelField.hidden = true;
  }

  function clearFilters() {
    resetFilterValues();
    renderResults();
  }

  async function loadResources() {
    if (!db) {
      subjectChoiceGrid.innerHTML = '<div class="public-empty"><h3>Resources could not be loaded</h3><p>The Supabase client is not configured. Please refresh later.</p></div>';
      return;
    }

    subjectChoiceGrid.innerHTML = '<div class="subject-choice-loading">Loading available subjects…</div>';

    let resourceQuery = db.from("resources")
      .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, original_file_name, created_at")
      .eq("is_published", true)
      .order("exam_year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (pageLevel !== "ALL") resourceQuery = resourceQuery.eq("level", pageLevel);
    if (allowedTypes.length) resourceQuery = resourceQuery.in("resource_type", allowedTypes);

    let subjectQuery = db.from("subjects")
      .select("id, level, name, slug")
      .eq("is_active", true)
      .order("name", { ascending: true });
    if (pageLevel !== "ALL") subjectQuery = subjectQuery.eq("level", pageLevel);

    const [resourceResult, subjectResult] = await Promise.all([resourceQuery, subjectQuery]);
    if (resourceResult.error) {
      console.error("Public resource query failed:", resourceResult.error);
      subjectChoiceGrid.innerHTML = '<div class="public-empty"><h3>Could not load resources</h3><p>Please refresh this page. If the problem continues, the site administrator should check Supabase Data API and RLS settings.</p></div>';
      return;
    }
    if (subjectResult.error) {
      console.error("Public subject query failed:", subjectResult.error);
      subjectChoiceGrid.innerHTML = '<div class="public-empty"><h3>Could not load subjects</h3><p>Please refresh this page. If the problem continues, the site administrator should check the subjects table permissions.</p></div>';
      return;
    }

    resources = resourceResult.data || [];
    subjects = subjectResult.data || [];
    subjectMap = new Map(subjects.map(subject => [subject.id, subject.name]));
    renderSubjectChoices();
    updateFilterOptions();
    document.dispatchEvent(new CustomEvent("papers:resources-rendered"));
  }

  subjectChoiceGrid.addEventListener("click", event => {
    const button = event.target.closest("[data-subject-id]");
    if (!button) return;
    openSubject(button.dataset.subjectId);
  });

  subjectBrowser.addEventListener("click", event => {
    const levelButton = event.target.closest("[data-level-choice]");
    if (levelButton) {
      selectedLevel = levelButton.dataset.levelChoice;
      subjectChoiceStep.hidden = false;
      levelChoiceStep.hidden = true;
      const kicker = subjectBrowser.querySelector("#subjectStepKicker");
      kicker.textContent = selectedLevel === "OL" ? "STEP 02 · O/L" : "STEP 02 · A/L";
      renderSubjectChoices();
      return;
    }
    if (event.target.closest("#changeExamLevel")) {
      backToLevels();
      return;
    }
    if (event.target.closest("#changeSubject") || event.target.closest("[data-back-to-subjects]")) {
      backToSubjects();
      return;
    }
  });

  if (grid) {
    grid.addEventListener("click", async event => {
      const clear = event.target.closest("[data-clear-resource-filters]");
      if (clear) {
        clearFilters();
        return;
      }
      const back = event.target.closest("[data-back-to-subjects]");
      if (back) {
        backToSubjects();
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
  }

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

  if (pageLevel !== "ALL") {
    subjectChoiceStep.hidden = false;
    levelChoiceStep.hidden = true;
    const kicker = subjectBrowser.querySelector("#subjectStepKicker");
    kicker.textContent = pageLevel === "OL" ? "STEP 01 · O/L" : "STEP 01 · A/L";
  }

  loadResources();
})();
