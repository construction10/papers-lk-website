(() => {
  "use strict";

  const db = window.PAPERS_DB;
  const grid = document.querySelector("#resourceGrid");
  if (!grid) return;

  // The home page sends visitors directly to O/L or A/L pages.  The simple
  // level -> subject -> resource-type flow is used on the resource pages only.
  document.body.classList.add("resource-flow-page");

  const TYPE_ORDER = ["past_paper", "model_paper", "short_note", "marking_scheme", "other"];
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

  const pageLevel = grid.dataset.level || "ALL";
  const allowedTypes = (grid.dataset.types || "")
    .split(",").map(value => value.trim()).filter(Boolean);
  const pageTypeOrder = allowedTypes.length
    ? TYPE_ORDER.filter(type => allowedTypes.includes(type))
    : TYPE_ORDER;
  let resources = [];
  let subjects = [];
  let selectedLevel = pageLevel === "ALL" ? null : pageLevel;
  let selectedSubjectId = null;
  let selectedType = null;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  // Public browsing is intentionally category-led: level -> subject ->
  // resource type -> download. Search/year/sort filter UI is not used here.

  const browser = document.createElement("div");
  browser.className = "simple-resource-flow";
  browser.id = "simpleResourceFlow";
  browser.innerHTML = `
    <section class="flow-step level-choice-step" id="levelChoiceStep" ${pageLevel === "ALL" ? "" : "hidden"}>
      <div class="flow-step-heading">
        <h2>Choose your level</h2>
      </div>
      <div class="level-choice-grid">
        <button class="level-choice-card ol-choice" type="button" data-level-choice="OL">
          <span class="level-choice-grade">GRADES 6–11</span>
          <strong>O/L</strong>
          <span>Ordinary Level</span>
          <b>Choose O/L <span aria-hidden="true">→</span></b>
        </button>
        <button class="level-choice-card al-choice" type="button" data-level-choice="AL">
          <span class="level-choice-grade">GRADES 12–13</span>
          <strong>A/L</strong>
          <span>Advanced Level</span>
          <b>Choose A/L <span aria-hidden="true">→</span></b>
        </button>
      </div>
    </section>

    <section class="flow-step subject-choice-step" id="subjectChoiceStep" ${pageLevel === "ALL" ? "hidden" : ""}>
      <div class="flow-step-heading">
        <h2>Choose a subject</h2>
      </div>
      <button class="flow-back-link" id="changeExamLevel" type="button" ${pageLevel === "ALL" ? "" : "hidden"}>← Change level</button>
      <div class="subject-choice-grid" id="subjectChoiceGrid" aria-live="polite">
        <div class="flow-loading">Loading subjects…</div>
      </div>
    </section>

    <div class="selected-subject-toolbar" id="selectedSubjectToolbar" hidden>
      <div class="selected-subject-copy">
        <strong id="selectedSubjectName"></strong>
        <small id="selectedSubjectLevel"></small>
      </div>
      <button class="flow-back-link" id="changeSubject" type="button">← Change subject</button>
    </div>

    <section class="flow-step type-choice-step" id="typeChoiceStep" hidden>
      <div class="flow-step-heading">
        <h2>Choose a resource type</h2>
      </div>
      <div class="resource-type-choice-grid" id="resourceTypeChoiceGrid" aria-live="polite"></div>
    </section>

    <div class="selected-type-toolbar" id="selectedTypeToolbar" hidden>
      <div><strong id="selectedTypeName"></strong></div>
      <div class="selected-type-actions">
        <button class="flow-back-link" id="changeType" type="button">← Change type</button>
        <button class="flow-back-link" id="changeSubjectFromList" type="button">Change subject</button>
      </div>
    </div>
  `;

  grid.parentElement.insertBefore(browser, grid);
  grid.hidden = true;
  grid.classList.add("simple-resource-results");

  const levelStep = browser.querySelector("#levelChoiceStep");
  const subjectStep = browser.querySelector("#subjectChoiceStep");
  const subjectGrid = browser.querySelector("#subjectChoiceGrid");
  const typeStep = browser.querySelector("#typeChoiceStep");
  const typeGrid = browser.querySelector("#resourceTypeChoiceGrid");
  const selectedSubjectToolbar = browser.querySelector("#selectedSubjectToolbar");
  const selectedSubjectName = browser.querySelector("#selectedSubjectName");
  const selectedSubjectLevel = browser.querySelector("#selectedSubjectLevel");
  const selectedTypeToolbar = browser.querySelector("#selectedTypeToolbar");
  const selectedTypeName = browser.querySelector("#selectedTypeName");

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
      .filter(subject => subject.level === selectedLevel && getSubjectResources(subject.id).length > 0)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    if (!visibleSubjects.length) {
      subjectGrid.innerHTML = `
        <div class="flow-empty">
          <h3>No study materials available yet</h3>
          <p>There are no published resources for this level yet.</p>
        </div>`;
      return;
    }

    subjectGrid.innerHTML = visibleSubjects.map(subject => `
      <button class="subject-choice-card" type="button" data-subject-id="${escapeHtml(subject.id)}">
        <strong>${escapeHtml(subject.name)}</strong>
        <b aria-hidden="true">→</b>
      </button>`).join("");
  }

  function renderTypeChoices() {
    if (!selectedSubjectId) return;
    const subjectItems = getSubjectResources(selectedSubjectId);
    const availableTypes = pageTypeOrder
      .map(type => ({
        type,
        count: subjectItems.filter(item => item.resource_type === type).length
      }))
      .filter(item => item.count > 0);

    if (!availableTypes.length) {
      typeGrid.innerHTML = `
        <div class="flow-empty">
          <h3>No resources published yet</h3>
          <p>There are no published PDFs for this subject at the moment.</p>
          <button class="flow-back-link" type="button" data-back-to-subjects>← Choose another subject</button>
        </div>`;
      return;
    }

    typeGrid.innerHTML = availableTypes.map(({ type, count }) => `
      <button class="resource-type-choice" type="button" data-resource-type="${escapeHtml(type)}">
        <span class="resource-type-icon" aria-hidden="true">${TYPE_ICONS[type] || "▤"}</span>
        <strong>${TYPE_LABELS[type] || "Resources"}</strong>
        <small>${count} ${count === 1 ? "PDF" : "PDFs"}</small>
        <b aria-hidden="true">→</b>
      </button>`).join("");
  }

  function renderResourceCard(item) {
    const year = item.exam_year ? ` · ${escapeHtml(item.exam_year)}` : "";
    const title = escapeHtml(item.title);
    return `
      <article class="simple-resource-card">
        <div class="simple-resource-copy">
          ${year ? `<span class="simple-resource-meta">${year.replace(/^ · /, "")}</span>` : ""}
          <h3>${title}</h3>
        </div>
        <button class="simple-download-button" type="button" data-download-path="${escapeHtml(item.file_path)}">
          Download PDF <span aria-hidden="true">↓</span>
        </button>
      </article>`;
  }

  function showTypePicker() {
    selectedType = null;
    selectedTypeToolbar.hidden = true;
    grid.hidden = true;
    typeStep.hidden = false;
    renderTypeChoices();
  }

  function showResourcesForType(type) {
    if (!pageTypeOrder.includes(type)) return;
    const subjectItems = getSubjectResources(selectedSubjectId);
    const matching = sortedResources(subjectItems.filter(item => item.resource_type === type));
    if (!matching.length) return;

    selectedType = type;
    selectedTypeName.textContent = TYPE_LABELS[type] || "Resources";
    typeStep.hidden = true;
    selectedTypeToolbar.hidden = false;
    grid.hidden = false;
    grid.innerHTML = matching.map(renderResourceCard).join("");
    grid.querySelectorAll(".simple-resource-card").forEach((card, index) => {
      card.style.setProperty("--card-index", index);
      card.classList.add("is-visible");
    });
  }

  function openSubject(subjectId) {
    const subject = subjects.find(item => item.id === subjectId && item.level === selectedLevel);
    if (!subject || getSubjectResources(subjectId).length === 0) return;

    selectedSubjectId = subject.id;
    selectedSubjectName.textContent = subject.name;
    selectedSubjectLevel.textContent = subject.level === "OL" ? "Ordinary Level · O/L" : "Advanced Level · A/L";
    levelStep.hidden = true;
    subjectStep.hidden = true;
    selectedSubjectToolbar.hidden = false;
    selectedTypeToolbar.hidden = true;
    grid.hidden = true;

    const availableTypes = pageTypeOrder.filter(type => getSubjectResources(subjectId).some(item => item.resource_type === type));
    if (availableTypes.length === 1) {
      // On the Notes and Marking pages the page itself already represents the
      // resource type, so skip a redundant extra selection step.
      showResourcesForType(availableTypes[0]);
    } else {
      showTypePicker();
    }
  }

  function backToSubjects() {
    selectedSubjectId = null;
    selectedType = null;
    selectedSubjectToolbar.hidden = true;
    selectedTypeToolbar.hidden = true;
    typeStep.hidden = true;
    grid.hidden = true;
    if (pageLevel === "ALL") {
      levelStep.hidden = true;
      subjectStep.hidden = false;
    } else {
      levelStep.hidden = true;
      subjectStep.hidden = false;
    }
    renderSubjectChoices();
  }

  function backToLevels() {
    selectedSubjectId = null;
    selectedType = null;
    selectedSubjectToolbar.hidden = true;
    selectedTypeToolbar.hidden = true;
    subjectStep.hidden = true;
    typeStep.hidden = true;
    grid.hidden = true;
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

    if (event.target.closest("#changeExamLevel")) {
      backToLevels();
      return;
    }

    if (event.target.closest("#changeSubject") || event.target.closest("#changeSubjectFromList") || event.target.closest("[data-back-to-subjects]")) {
      backToSubjects();
      return;
    }

    if (event.target.closest("#changeType")) {
      showTypePicker();
    }
  });

  grid.addEventListener("click", async event => {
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
    const resourcePromise = (() => {
      let query = db.from("resources")
        .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, original_file_name, created_at")
        .eq("is_published", true)
        .order("exam_year", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (pageLevel !== "ALL") query = query.eq("level", pageLevel);
      if (allowedTypes.length) query = query.in("resource_type", allowedTypes);
      return query;
    })();

    const subjectPromise = (() => {
      let query = db.from("subjects")
        .select("id, level, name, slug")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (pageLevel !== "ALL") query = query.eq("level", pageLevel);
      return query;
    })();

    const [resourceResult, subjectResult] = await Promise.all([resourcePromise, subjectPromise]);
    if (resourceResult.error || subjectResult.error) {
      const reason = resourceResult.error || subjectResult.error;
      console.error("Public resource query failed:", reason);
      subjectGrid.innerHTML = '<div class="flow-empty"><h3>Could not load study materials</h3><p>Please refresh the page. If the problem continues, the administrator should check the resource database access.</p></div>';
      return;
    }

    resources = resourceResult.data || [];
    subjects = subjectResult.data || [];
    renderSubjectChoices();
  }

  if (pageLevel !== "ALL") {
    levelStep.hidden = true;
    subjectStep.hidden = false;
  }

  loadResources();
})();
