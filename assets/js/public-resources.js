(() => {
  "use strict";

  const db = window.PAPERS_DB;
  const resultsGrid = document.querySelector("#resourceGrid");
  if (!resultsGrid) return;

  document.body.classList.add("resource-flow-page");

  const TYPE_ORDER = ["past_paper", "marking_scheme", "short_note", "model_paper"];
  const TYPE_LABELS = {
    past_paper: "Past Papers",
    model_paper: "Model Papers",
    short_note: "Short Notes",
    marking_scheme: "Marking Schemes",
    other: "Other Resources"
  };
  const TYPE_ICONS = {
    past_paper: "▤",
    model_paper: "▧",
    short_note: "▥",
    marking_scheme: "✓",
    other: "＋"
  };

  const pageLevel = resultsGrid.dataset.level || "ALL";
  const focusType = resultsGrid.dataset.focusType || "";
  const TYPE_CLASS = type => `type-${String(type || "other").replace(/[^a-z0-9_-]/gi, "")}`;

  let resources = [];
  let subjects = [];
  let selectedLevel = pageLevel === "ALL" ? null : pageLevel;
  let selectedSubjectId = null;
  let selectedType = null;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const browser = document.createElement("div");
  browser.className = "simple-resource-flow";
  browser.id = "simpleResourceFlow";
  browser.innerHTML = `
    <section class="flow-step level-choice-step" id="levelChoiceStep" ${pageLevel === "ALL" ? "" : "hidden"}>
      <div class="flow-step-heading"><h2>Choose your level</h2><p>Select the examination level to continue.</p></div>
      <div class="level-choice-grid">
        <button class="level-choice-card ol-choice" type="button" data-level-choice="OL">
          <span class="level-choice-grade">GRADES 6–11</span><strong>O/L</strong><span>Ordinary Level</span><b>Continue <span aria-hidden="true">→</span></b>
        </button>
        <button class="level-choice-card al-choice" type="button" data-level-choice="AL">
          <span class="level-choice-grade">GRADES 12–13</span><strong>A/L</strong><span>Advanced Level</span><b>Continue <span aria-hidden="true">→</span></b>
        </button>
      </div>
    </section>

    <section class="flow-step subject-choice-step" id="subjectChoiceStep" ${pageLevel === "ALL" ? "hidden" : ""}>
      <div class="flow-step-heading"><h2>Choose a subject</h2><p>Choose a subject to view its available PDFs.</p></div>
      <button class="flow-back-link" id="changeExamLevel" type="button" ${pageLevel === "ALL" ? "" : "hidden"}>← Change level</button>
      <div class="subject-choice-grid" id="subjectChoiceGrid" aria-live="polite"><div class="flow-loading">Loading subjects…</div></div>
    </section>

    <div class="selected-subject-toolbar" id="selectedSubjectToolbar" hidden>
      <div class="selected-subject-copy"><small id="selectedSubjectLevel"></small><strong id="selectedSubjectName"></strong></div>
      <div class="selected-subject-actions">
        <button class="flow-back-link" id="changeSubject" type="button">← Change subject</button>
        <button class="flow-back-link" id="changeLevelFromSubject" type="button" ${pageLevel === "ALL" ? "" : "hidden"}>Change level</button>
      </div>
    </div>

    <section class="flow-step type-choice-step" id="typeChoiceStep" hidden>
      <div class="flow-step-heading"><h2>Choose what you need</h2><p>Pick a category to see the matching PDFs.</p></div>
      <div class="resource-type-tabs" id="resourceTypeTabs" role="tablist" aria-label="Resource categories"></div>
    </section>

    <section class="selected-resources-heading" id="selectedResourcesHeading" hidden>
      <div><span class="selected-resources-kicker">AVAILABLE MATERIALS</span><h2 id="selectedTypeName"></h2></div>
      <span class="selected-resource-count" id="selectedResourceCount"></span>
    </section>
  `;

  resultsGrid.parentElement.insertBefore(browser, resultsGrid);
  resultsGrid.hidden = true;
  resultsGrid.classList.add("simple-resource-results");

  const levelStep = browser.querySelector("#levelChoiceStep");
  const subjectStep = browser.querySelector("#subjectChoiceStep");
  const subjectGrid = browser.querySelector("#subjectChoiceGrid");
  const selectedSubjectToolbar = browser.querySelector("#selectedSubjectToolbar");
  const selectedSubjectName = browser.querySelector("#selectedSubjectName");
  const selectedSubjectLevel = browser.querySelector("#selectedSubjectLevel");
  const typeStep = browser.querySelector("#typeChoiceStep");
  const typeTabs = browser.querySelector("#resourceTypeTabs");
  const selectedResourcesHeading = browser.querySelector("#selectedResourcesHeading");
  const selectedTypeName = browser.querySelector("#selectedTypeName");
  const selectedResourceCount = browser.querySelector("#selectedResourceCount");

  function getSubjectResources(subjectId) {
    return resources.filter(item => item.subject_id === subjectId && item.level === selectedLevel);
  }

  function sortedResources(items) {
    return [...items].sort((a, b) => {
      const yearDiff = (Number(b.exam_year) || 0) - (Number(a.exam_year) || 0);
      if (yearDiff) return yearDiff;
      return (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0);
    });
  }

  function renderSubjectChoices() {
    const visibleSubjects = subjects
      .filter(subject => subject.level === selectedLevel)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    if (!visibleSubjects.length) {
      subjectGrid.innerHTML = `
        <div class="flow-empty">
          <h3>No subjects added yet</h3>
          <p>Subjects for this level will appear here when the administrator adds them.</p>
        </div>`;
      return;
    }

    subjectGrid.innerHTML = visibleSubjects.map(subject => {
      const count = getSubjectResources(subject.id).length;
      const availability = count === 0 ? "No published PDFs yet" : `${count} ${count === 1 ? "PDF available" : "PDFs available"}`;
      return `
        <button class="subject-choice-card" type="button" data-subject-id="${escapeHtml(subject.id)}">
          <span class="subject-choice-copy"><strong>${escapeHtml(subject.name)}</strong><small>${availability}</small></span>
          <b aria-hidden="true">→</b>
        </button>`;
    }).join("");
  }

  function renderTypeTabs() {
    if (!selectedSubjectId) return;
    const items = getSubjectResources(selectedSubjectId);
    const hasOther = items.some(item => item.resource_type === "other");
    const visibleTypes = hasOther ? [...TYPE_ORDER, "other"] : TYPE_ORDER;

    typeTabs.innerHTML = visibleTypes.map(type => {
      const count = items.filter(item => item.resource_type === type).length;
      const active = selectedType === type;
      return `
        <button class="resource-type-tab ${TYPE_CLASS(type)} ${active ? "active" : ""}" type="button"
          role="tab" aria-selected="${active ? "true" : "false"}"
          data-resource-type="${type}">
          <span class="resource-tab-icon" aria-hidden="true">${TYPE_ICONS[type]}</span>
          <span class="resource-tab-copy"><strong>${TYPE_LABELS[type]}</strong><small>${count} ${count === 1 ? "PDF" : "PDFs"}</small></span>
          <span class="resource-tab-arrow" aria-hidden="true">→</span>
        </button>`;
    }).join("");
  }

  function renderResourceCard(item) {
    const year = item.exam_year ? `<span class="simple-resource-meta">${escapeHtml(item.exam_year)}</span>` : "";
    const description = item.description
      ? `<p class="simple-resource-description">${escapeHtml(item.description)}</p>`
      : "";
    return `
      <article class="simple-resource-card ${TYPE_CLASS(item.resource_type)}">
        <div class="simple-resource-copy">
          <div class="simple-resource-meta-row">
            <span class="simple-resource-type-label">${escapeHtml(TYPE_LABELS[item.resource_type] || "Resource")}</span>
            ${year}
          </div>
          <div class="simple-resource-title-box"><h3>${escapeHtml(item.title)}</h3></div>
          ${description}
        </div>
        <button class="simple-download-button" type="button" data-download-path="${escapeHtml(item.file_path)}">
          Download PDF <span aria-hidden="true">↓</span>
        </button>
      </article>`;
  }

  function showResourcesForType(type) {
    const allowed = TYPE_ORDER.includes(type) || type === "other";
    if (!allowed || !selectedSubjectId) return;

    selectedType = type;
    renderTypeTabs();
    const matching = sortedResources(getSubjectResources(selectedSubjectId)
      .filter(item => item.resource_type === type));

    selectedTypeName.textContent = TYPE_LABELS[type] || "Resources";
    selectedResourceCount.textContent = `${matching.length} ${matching.length === 1 ? "PDF" : "PDFs"}`;
    selectedResourcesHeading.hidden = false;
    resultsGrid.hidden = false;

    if (!matching.length) {
      resultsGrid.innerHTML = `
        <div class="flow-empty resource-empty-state">
          <h3>No ${escapeHtml(TYPE_LABELS[type] || "resources")} available yet</h3>
          <p>When this subject has a published PDF in this category, it will appear here.</p>
        </div>`;
      return;
    }

    resultsGrid.innerHTML = matching.map(renderResourceCard).join("");
    resultsGrid.querySelectorAll(".simple-resource-card").forEach((card, index) => {
      card.style.setProperty("--card-index", index);
      card.classList.add("is-visible");
    });
  }

  function resetSelectedResourceView() {
    selectedType = null;
    selectedResourcesHeading.hidden = true;
    resultsGrid.hidden = true;
    resultsGrid.innerHTML = "";
  }

  function openSubject(subjectId) {
    const subject = subjects.find(item => item.id === subjectId && item.level === selectedLevel);
    if (!subject) return;

    selectedSubjectId = subject.id;
    selectedSubjectName.textContent = subject.name;
    selectedSubjectLevel.textContent = subject.level === "OL" ? "ORDINARY LEVEL · O/L" : "ADVANCED LEVEL · A/L";
    levelStep.hidden = true;
    subjectStep.hidden = true;
    selectedSubjectToolbar.hidden = false;
    typeStep.hidden = false;

    resetSelectedResourceView();
    renderTypeTabs();

    // Top navigation shortcuts (Papers, Notes, Marking) open their matching
    // category automatically, while O/L and A/L pages let the student choose.
    if (focusType && (TYPE_ORDER.includes(focusType) || focusType === "other")) {
      showResourcesForType(focusType);
    }
  }

  function backToSubjects() {
    selectedSubjectId = null;
    selectedSubjectToolbar.hidden = true;
    typeStep.hidden = true;
    resetSelectedResourceView();
    subjectStep.hidden = false;
    levelStep.hidden = true;
    renderSubjectChoices();
  }

  function backToLevels() {
    selectedLevel = null;
    selectedSubjectId = null;
    selectedSubjectToolbar.hidden = true;
    typeStep.hidden = true;
    resetSelectedResourceView();
    subjectStep.hidden = true;
    levelStep.hidden = false;
  }

  browser.addEventListener("click", event => {
    const levelButton = event.target.closest("[data-level-choice]");
    if (levelButton) {
      selectedLevel = levelButton.dataset.levelChoice;
      levelStep.hidden = true;
      subjectStep.hidden = false;
      renderSubjectChoices();
      return;
    }

    const subjectButton = event.target.closest("[data-subject-id]");
    if (subjectButton && !subjectButton.disabled) {
      openSubject(subjectButton.dataset.subjectId);
      return;
    }

    const typeButton = event.target.closest("[data-resource-type]");
    if (typeButton) {
      showResourcesForType(typeButton.dataset.resourceType);
      return;
    }

    if (event.target.closest("#changeExamLevel") || event.target.closest("#changeLevelFromSubject")) {
      backToLevels();
      return;
    }

    if (event.target.closest("#changeSubject")) backToSubjects();
  });

  resultsGrid.addEventListener("click", async event => {
    const button = event.target.closest("[data-download-path]");
    if (!button) return;
    const filePath = button.dataset.downloadPath;
    if (!filePath || !db) return;

    const originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = "Preparing PDF…";
    const downloadWindow = window.open("about:blank", "_blank");
    if (downloadWindow) downloadWindow.opener = null;

    try {
      const { data, error } = await db.storage.from("resource-pdfs").createSignedUrl(filePath, 600);
      if (error || !data?.signedUrl) throw error || new Error("Signed download link was not returned.");
      if (downloadWindow) downloadWindow.location.href = data.signedUrl;
      else window.location.href = data.signedUrl;
    } catch (error) {
      if (downloadWindow) downloadWindow.close();
      button.disabled = false;
      button.innerHTML = originalText;
      console.error("PDF download failed:", error);
      alert("This PDF is not available at the moment. Please try again later.");
    }
  });

  async function loadResources() {
    if (!db) {
      subjectGrid.innerHTML = '<div class="flow-empty"><h3>Resources are unavailable</h3><p>Please refresh the page or contact the site administrator.</p></div>';
      return;
    }

    subjectGrid.innerHTML = '<div class="flow-loading">Loading subjects…</div>';
    const [resourceResult, subjectResult] = await Promise.all([
      db.from("resources")
        .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, original_file_name, created_at")
        .eq("is_published", true)
        .order("exam_year", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .then(result => result),
      db.from("subjects")
        .select("id, level, name, slug")
        .eq("is_active", true)
        .order("name", { ascending: true })
        .then(result => result)
    ]);

    if (resourceResult.error || subjectResult.error) {
      const reason = resourceResult.error || subjectResult.error;
      console.error("Public resource query failed:", reason);
      subjectGrid.innerHTML = '<div class="flow-empty"><h3>Could not load study materials</h3><p>Please refresh the page. If the problem continues, the administrator should check the resource database access.</p></div>';
      return;
    }

    resources = (resourceResult.data || []).filter(item => pageLevel === "ALL" || item.level === pageLevel);
    subjects = (subjectResult.data || []).filter(item => pageLevel === "ALL" || item.level === pageLevel);
    renderSubjectChoices();
  }

  if (pageLevel !== "ALL") {
    levelStep.hidden = true;
    subjectStep.hidden = false;
  }

  loadResources();
})();
