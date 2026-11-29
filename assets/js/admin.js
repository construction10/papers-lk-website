(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const db = window.PAPERS_DB;
  const BUCKET = "resource-pdfs";
  const MAX_FILE_BYTES = 50 * 1024 * 1024;

  const loginScreen = $("#adminLogin");
  const app = $("#adminApp");
  const loginForm = $("#adminLoginForm");
  const loginFeedback = $("#loginFeedback");
  const connectionLabel = $("#connectionLabel");
  const resourceForm = $("#resourceForm");
  const uploadFeedback = $("#uploadFeedback");
  const subjectForm = $("#subjectForm");
  const subjectFeedback = $("#subjectFeedback");

  let subjects = [];
  let resources = [];
  let editingResource = null;
  let activeUser = null;
  let activeSubjectLevel = "OL";

  function setText(element, message, isError = false) {
    if (!element) return;
    element.textContent = message || "";
    element.classList.toggle("connection-error", Boolean(isError));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function slugify(value) {
    const slug = String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return slug || `subject-${Date.now()}`;
  }

  function showLogin(message = "", isError = false) {
    if (app) app.hidden = true;
    if (loginScreen) loginScreen.hidden = false;
    setText(loginFeedback, message, isError);
    if (connectionLabel) connectionLabel.textContent = "Signed out";
  }

  function showApp(user) {
    activeUser = user;
    if (loginScreen) loginScreen.hidden = true;
    if (app) app.hidden = false;
    const identity = $("#adminIdentity");
    if (identity) identity.textContent = user?.email || "Administrator";
    if (connectionLabel) connectionLabel.textContent = "Connected to Supabase";
  }

  async function verifyAdminSession() {
    if (!db) {
      showLogin("Supabase could not load. Check your internet connection and refresh.", true);
      return false;
    }

    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError || !userData?.user) {
      showLogin();
      return false;
    }

    const { data: isAdmin, error: adminError } = await db.rpc("is_papers_admin");
    if (adminError) {
      console.error("Admin verification failed:", adminError);
      await db.auth.signOut();
      showLogin("Admin verification is not ready. Run the follow-up SQL migration included in this ZIP.", true);
      return false;
    }

    if (isAdmin !== true) {
      await db.auth.signOut();
      showLogin("This account is not authorized as a PAPERS.LK administrator.", true);
      return false;
    }

    showApp(userData.user);
    // Load subjects before resources so the resource table always has the
    // correct O/L and A/L subject names when it first renders.
    await loadSubjects();
    await loadResources();
    await loadDashboardStats();
    return true;
  }

  async function signOut() {
    if (!db) return;
    const { error } = await db.auth.signOut();
    if (error) {
      alert(`Could not sign out: ${error.message}`);
      return;
    }
    showLogin("You have been signed out.");
  }

  function initNavigation() {
    const titles = {
      dashboard: "Dashboard",
      resources: "Resource library",
      subjects: "Subjects & categories",
      announcements: "Announcements",
      homepage: "Homepage editor",
      messages: "Contact messages",
      analytics: "Download analytics",
      languages: "Language management",
      settings: "Website settings"
    };

    function openView(name) {
      $$(".view").forEach(view => view.classList.toggle("active", view.id === `view-${name}`));
      $$(".side-link").forEach(button => button.classList.toggle("active", button.dataset.view === name));
      const crumb = $("#crumbTitle");
      if (crumb) crumb.textContent = titles[name] || "Dashboard";
      $("#sidebar")?.classList.remove("open");
      window.scrollTo({ top: 0, behavior: window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? "auto" : "smooth" });
      if (name === "resources") loadResources();
      if (name === "subjects") loadSubjects();
    }

    $$(".side-link").forEach(button => button.addEventListener("click", () => openView(button.dataset.view)));
    $$ ("[data-open]").forEach(button => button.addEventListener("click", () => openView(button.dataset.open)));
    const mobileMenu = $("#mobileMenu");
    const sidebar = $("#sidebar");
    const setSidebarOpen = open => {
      sidebar?.classList.toggle("open", open);
      mobileMenu?.setAttribute("aria-expanded", String(open));
      mobileMenu?.setAttribute("aria-label", open ? "Close admin menu" : "Open admin menu");
    };
    mobileMenu?.addEventListener("click", () => setSidebarOpen(!sidebar?.classList.contains("open")));
    $$(".side-link").forEach(button => button.addEventListener("click", () => setSidebarOpen(false)));
    document.addEventListener("click", event => {
      if (sidebar?.classList.contains("open") && !sidebar.contains(event.target) && !mobileMenu?.contains(event.target)) setSidebarOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setSidebarOpen(false);
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 700) setSidebarOpen(false);
    }, { passive: true });
    $("#logoutBtn")?.addEventListener("click", signOut);
    $("#showUpload")?.addEventListener("click", () => {
      resetResourceForm();
      $("#uploadPanel")?.classList.add("open");
      loadSubjects();
    });
    $("#closeUpload")?.addEventListener("click", () => $("#uploadPanel")?.classList.remove("open"));
    $("#cancelResourceEdit")?.addEventListener("click", resetResourceForm);
    $("#resourceLevel")?.addEventListener("change", updateSubjectOptions);
    ["#tableSearch", "#tableLevelFilter", "#tableSubjectFilter", "#tableTypeFilter", "#tableYearFilter", "#tableStatusFilter", "#tableSortFilter"].forEach(selector => {
      const control = $(selector);
      control?.addEventListener(control.tagName === "INPUT" ? "input" : "change", renderResourceTable);
    });
    $("#clearTableFilters")?.addEventListener("click", clearResourceTableFilters);
    $("#resourceForm")?.addEventListener("submit", saveResource);
    $("#subjectForm")?.addEventListener("submit", saveSubject);
    $("#subjectLevel")?.addEventListener("change", event => {
      activeSubjectLevel = event.target.value;
      renderSubjectLevelTabs();
      renderSubjectTable();
    });
    $$("[data-subject-level-tab]").forEach(button => button.addEventListener("click", () => {
      activeSubjectLevel = button.dataset.subjectLevelTab;
      const levelSelect = $("#subjectLevel");
      if (levelSelect) levelSelect.value = activeSubjectLevel;
      renderSubjectLevelTabs();
      renderSubjectTable();
      setText(subjectFeedback, "");
    }));
    $("#resourceTableBody")?.addEventListener("click", handleResourceAction);
    $("#subjectTableBody")?.addEventListener("click", handleSubjectAction);
  }

  async function loadSubjects() {
    const { data, error } = await db.from("subjects")
      .select("id, level, name, slug, is_active, display_order")
      .order("level", { ascending: true })
      .order("display_order", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      console.error("Subjects load failed:", error);
      setText(subjectFeedback, `Could not load subjects: ${error.message}`, true);
      return;
    }

    subjects = (data || []).sort((a, b) => {
      const levelOrder = (a.level === "OL" ? 0 : 1) - (b.level === "OL" ? 0 : 1);
      return levelOrder || (Number(a.display_order) || 0) - (Number(b.display_order) || 0) || a.name.localeCompare(b.name);
    });
    updateSubjectOptions();
    syncResourceTableFilters();
    renderSubjectLevelTabs();
    renderSubjectTable();
    renderResourceTable();
    renderDashboardRecentResources();
  }

  function updateSubjectOptions() {
    const select = $("#resourceSubject");
    if (!select) return;
    const level = $("#resourceLevel")?.value || "OL";
    const current = select.value;
    const active = subjects.filter(subject => subject.level === level && subject.is_active);

    select.innerHTML = active.length
      ? `<option value="">Select a subject</option>${active.map(subject => `<option value="${escapeHtml(subject.id)}">${escapeHtml(subject.name)}</option>`).join("")}`
      : '<option value="">No active subjects — add one first</option>';

    if (active.some(subject => subject.id === current)) select.value = current;
    if (editingResource && editingResource.level === level) select.value = editingResource.subject_id;
  }

  function renderSubjectLevelTabs() {
    const olCount = subjects.filter(subject => subject.level === "OL").length;
    const alCount = subjects.filter(subject => subject.level === "AL").length;
    const olLabel = $("#subjectCountOL");
    const alLabel = $("#subjectCountAL");
    if (olLabel) olLabel.textContent = String(olCount);
    if (alLabel) alLabel.textContent = String(alCount);
    $$("[data-subject-level-tab]").forEach(button => {
      const active = button.dataset.subjectLevelTab === activeSubjectLevel;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const listLabel = $("#subjectListHeading");
    if (listLabel) listLabel.textContent = activeSubjectLevel === "OL" ? "O/L subject list" : "A/L subject list";
    const listHint = $("#subjectListHint");
    if (listHint) listHint.textContent = activeSubjectLevel === "OL"
      ? "Only O/L subjects are shown on the O/L resource page."
      : "Only A/L subjects are shown on the A/L resource page.";
  }

  function renderSubjectTable() {
    const tbody = $("#subjectTableBody");
    if (!tbody) return;
    const visibleSubjects = subjects.filter(subject => subject.level === activeSubjectLevel);
    if (!visibleSubjects.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="admin-empty">No ${activeSubjectLevel === "OL" ? "O/L" : "A/L"} subjects yet. Add the first subject above.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibleSubjects.map(subject => {
      const resourceCount = resources.filter(resource => resource.subject_id === subject.id).length;
      return `
        <tr>
          <td>${escapeHtml(subject.name)}</td>
          <td>${resourceCount}</td>
          <td><span class="status ${subject.is_active ? "published" : "draft"}">${subject.is_active ? "Active" : "Hidden"}</span></td>
          <td><div class="subject-row-actions">
            <button class="row-action" data-subject-action="rename" data-id="${escapeHtml(subject.id)}" type="button">Rename</button>
            <button class="row-action ${subject.is_active ? "danger" : "success"}" data-subject-action="toggle" data-id="${escapeHtml(subject.id)}" type="button">${subject.is_active ? "Hide" : "Activate"}</button>
          </div></td>
        </tr>`;
    }).join("");
  }

  async function saveSubject(event) {
    event.preventDefault();
    const level = $("#subjectLevel").value;
    const name = $("#subjectName").value.trim();
    if (!name) return;
    activeSubjectLevel = level;
    renderSubjectLevelTabs();

    const button = subjectForm.querySelector('button[type="submit"]');
    button.disabled = true;
    setText(subjectFeedback, "Saving subject…");

    const payload = { level, name, slug: slugify(name) };
    const { error } = await db.from("subjects").insert(payload);
    button.disabled = false;

    if (error) {
      setText(subjectFeedback, error.code === "23505" ? "A subject with this name already exists for this level." : `Could not save subject: ${error.message}`, true);
      return;
    }

    subjectForm.reset();
    $("#subjectLevel").value = activeSubjectLevel;
    setText(subjectFeedback, "Subject added successfully.");
    await loadSubjects();
  }

  async function handleSubjectAction(event) {
    const button = event.target.closest("[data-subject-action]");
    if (!button) return;
    const subject = subjects.find(item => item.id === button.dataset.id);
    if (!subject) return;

    if (button.dataset.subjectAction === "rename") {
      const nextName = window.prompt("Enter the new subject name:", subject.name)?.trim();
      if (!nextName || nextName === subject.name) return;
      const { error } = await db.from("subjects")
        .update({ name: nextName, slug: slugify(nextName) })
        .eq("id", subject.id);
      if (error) {
        alert(error.code === "23505" ? "A subject with this name already exists for this level." : `Could not rename subject: ${error.message}`);
        return;
      }
      setText(subjectFeedback, "Subject renamed successfully.");
      await loadSubjects();
      return;
    }

    if (button.dataset.subjectAction === "toggle") {
      const nextActive = !subject.is_active;
      const { error } = await db.from("subjects").update({ is_active: nextActive }).eq("id", subject.id);
      if (error) {
        alert(`Could not update subject: ${error.message}`);
        return;
      }
      await loadSubjects();
    }
  }

  async function saveResource(event) {
    event.preventDefault();
    const title = $("#resourceTitle").value.trim();
    const level = $("#resourceLevel").value;
    const type = $("#resourceType").value;
    const subjectId = $("#resourceSubject").value;
    const file = $("#resourceFile").files?.[0] || null;
    const yearValue = $("#resourceYear").value.trim();
    const description = $("#resourceDescription").value.trim();
    const published = $("#publishResource").checked;

    if (!title || !subjectId) {
      setText(uploadFeedback, "Enter a title and select a subject.", true);
      return;
    }
    if (!editingResource && !file) {
      setText(uploadFeedback, "Select a PDF file to upload.", true);
      return;
    }
    if (file && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setText(uploadFeedback, "Only PDF files are allowed.", true);
      return;
    }
    if (file && file.size > MAX_FILE_BYTES) {
      setText(uploadFeedback, "The selected PDF is larger than the 50 MB limit.", true);
      return;
    }

    const button = $("#saveResourceButton");
    button.disabled = true;
    button.textContent = file ? "Uploading PDF…" : "Saving changes…";
    setText(uploadFeedback, "Please keep this page open while the resource is saved.");

    const subject = subjects.find(item => item.id === subjectId && item.level === level && item.is_active);
    if (!subject) {
      button.disabled = false;
      button.textContent = editingResource ? "Save changes" : "Upload and save resource";
      setText(uploadFeedback, "Choose an active subject for the selected level.", true);
      return;
    }

    const resourceId = editingResource?.id || (crypto.randomUUID
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
          const random = Math.random() * 16 | 0;
          return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
        }));
    let newFilePath = editingResource?.file_path || null;
    let uploadedNewFile = false;

    try {
      if (file) {
        const safeName = file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").slice(-110);
        newFilePath = `${level}/${subject.slug}/${resourceId}-${safeName}`;
        const { error: uploadError } = await db.storage.from(BUCKET).upload(newFilePath, file, {
          cacheControl: "300",
          contentType: "application/pdf",
          upsert: false
        });
        if (uploadError) throw uploadError;
        uploadedNewFile = true;
      }

      const payload = {
        title,
        level,
        subject_id: subjectId,
        resource_type: type,
        exam_year: yearValue ? Number(yearValue) : null,
        description: description || null,
        file_path: newFilePath,
        original_file_name: file?.name || editingResource?.original_file_name || "document.pdf",
        mime_type: "application/pdf",
        file_size_bytes: file?.size ?? editingResource?.file_size_bytes ?? null,
        is_published: published,
        published_at: published ? (editingResource?.published_at || new Date().toISOString()) : null
      };

      let saveError;
      if (editingResource) {
        const result = await db.from("resources").update(payload).eq("id", resourceId);
        saveError = result.error;
      } else {
        const result = await db.from("resources").insert({ ...payload, id: resourceId });
        saveError = result.error;
      }
      if (saveError) throw saveError;

      if (file && editingResource?.file_path && editingResource.file_path !== newFilePath) {
        const { error: oldFileError } = await db.storage.from(BUCKET).remove([editingResource.file_path]);
        if (oldFileError) console.warn("New file saved, but previous file could not be removed:", oldFileError);
      }

      const successMessage = editingResource ? "Resource updated successfully." : "PDF uploaded and resource saved successfully.";
      resetResourceForm(false);
      setText(uploadFeedback, successMessage);
      await Promise.all([loadResources(), loadDashboardStats()]);
    } catch (error) {
      console.error("Resource save failed:", error);
      if (uploadedNewFile && newFilePath) {
        const { error: cleanupError } = await db.storage.from(BUCKET).remove([newFilePath]);
        if (cleanupError) console.warn("Could not remove incomplete upload:", cleanupError);
      }
      setText(uploadFeedback, `Could not save resource: ${error.message || "Unknown error"}`, true);
    } finally {
      button.disabled = false;
      button.textContent = editingResource ? "Save changes" : "Upload and save resource";
    }
  }

  function resetResourceForm(closePanel = true) {
    editingResource = null;
    resourceForm?.reset();
    $("#resourceId").value = "";
    $("#uploadHeading").textContent = "Add a resource";
    $("#saveResourceButton").textContent = "Upload and save resource";
    $("#cancelResourceEdit").hidden = true;
    $("#resourceFile").required = true;
    updateSubjectOptions();
    setText(uploadFeedback, "");
    if (closePanel) $("#uploadPanel")?.classList.remove("open");
  }

  function startEditResource(resourceId) {
    const resource = resources.find(item => item.id === resourceId);
    if (!resource) return;
    editingResource = resource;
    $("#resourceId").value = resource.id;
    $("#resourceTitle").value = resource.title;
    $("#resourceLevel").value = resource.level;
    $("#resourceType").value = resource.resource_type;
    updateSubjectOptions();
    $("#resourceSubject").value = resource.subject_id;
    $("#resourceYear").value = resource.exam_year ?? "";
    $("#resourceDescription").value = resource.description ?? "";
    $("#publishResource").checked = resource.is_published;
    $("#resourceFile").required = false;
    $("#uploadHeading").textContent = "Edit resource";
    $("#saveResourceButton").textContent = "Save changes";
    $("#cancelResourceEdit").hidden = false;
    $("#uploadPanel").classList.add("open");
    setText(uploadFeedback, "Choose a new PDF only if you want to replace the current file.");
    window.scrollTo({ top: 0, behavior: window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? "auto" : "smooth" });
  }

  async function loadResources() {
    const tbody = $("#resourceTableBody");
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">Loading resources…</td></tr>';

    const { data, error } = await db.from("resources")
      .select("id, subject_id, level, resource_type, title, description, exam_year, file_path, original_file_name, file_size_bytes, is_published, published_at, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Resources load failed:", error);
      if (tbody) tbody.innerHTML = `<tr><td colspan="7" class="admin-empty">Could not load resources: ${escapeHtml(error.message)}</td></tr>`;
      return;
    }
    resources = data || [];
    syncResourceTableFilters();
    renderResourceTable();
    renderSubjectTable();
    renderDashboardRecentResources();
  }

  function renderDashboardRecentResources() {
    const tbody = $("#dashboardRecentResourcesBody");
    if (!tbody) return;
    const subjectMap = new Map(subjects.map(subject => [subject.id, subject.name]));
    const recent = [...resources]
      .sort((a, b) => (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0))
      .slice(0, 5);

    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="admin-empty">No resources have been uploaded yet.</td></tr>';
      return;
    }

    tbody.innerHTML = recent.map(resource => {
      const added = resource.created_at ? new Date(resource.created_at).toLocaleDateString() : "—";
      const typeClass = resource.resource_type === "short_note" ? "purple-file" : resource.resource_type === "marking_scheme" ? "green-file" : "";
      return `<tr>
        <td><span class="file-mini ${typeClass}">PDF</span><span class="admin-resource-title">${escapeHtml(resource.title)}</span>${resource.description ? `<small class="admin-resource-description">${escapeHtml(resource.description)}</small>` : ""}</td>
        <td>${resource.level === "OL" ? "O/L" : "A/L"}</td>
        <td>${escapeHtml(subjectMap.get(resource.subject_id) || "Unknown")}</td>
        <td><span class="admin-type-pill ${resourceTypeClass(resource.resource_type)}">${escapeHtml(resourceTypeLabel(resource.resource_type))}</span></td>
        <td><span class="status ${resource.is_published ? "published" : "draft"}">${resource.is_published ? "Published" : "Draft"}</span></td>
        <td>${escapeHtml(added)}</td>
      </tr>`;
    }).join("");
  }

  function resourceTypeLabel(type) {
    return ({
      past_paper: "Past Paper",
      model_paper: "Model Paper",
      short_note: "Short Notes",
      marking_scheme: "Marking Scheme",
      other: "Other"
    })[type] || type;
  }

  function resourceTypeClass(type) {
    return `type-${String(type || "other").replace(/[^a-z0-9_-]/gi, "")}`;
  }

  function syncResourceTableFilters() {
    const subjectSelect = $("#tableSubjectFilter");
    const yearSelect = $("#tableYearFilter");
    if (subjectSelect) {
      const previous = subjectSelect.value || "all";
      const orderedSubjects = [...subjects].sort((a, b) => {
        const levelOrder = (a.level === "OL" ? 0 : 1) - (b.level === "OL" ? 0 : 1);
        return levelOrder || a.name.localeCompare(b.name);
      });
      subjectSelect.innerHTML = `<option value="all">All subjects</option>${orderedSubjects.map(subject =>
        `<option value="${escapeHtml(subject.id)}">${subject.level === "OL" ? "O/L" : "A/L"} · ${escapeHtml(subject.name)}</option>`
      ).join("")}`;
      if ([...subjectSelect.options].some(option => option.value === previous)) subjectSelect.value = previous;
    }
    if (yearSelect) {
      const previous = yearSelect.value || "all";
      const years = [...new Set(resources.map(resource => resource.exam_year).filter(Boolean).map(String))]
        .sort((a, b) => Number(b) - Number(a));
      yearSelect.innerHTML = `<option value="all">All years</option>${years.map(year => `<option value="${escapeHtml(year)}">${escapeHtml(year)}</option>`).join("")}`;
      if ([...yearSelect.options].some(option => option.value === previous)) yearSelect.value = previous;
    }
  }

  function clearResourceTableFilters() {
    ["#tableSearch", "#tableLevelFilter", "#tableSubjectFilter", "#tableTypeFilter", "#tableYearFilter", "#tableStatusFilter"].forEach(selector => {
      const control = $(selector);
      if (control) control.value = selector === "#tableSearch" ? "" : "all";
    });
    const sort = $("#tableSortFilter");
    if (sort) sort.value = "organized";
    renderResourceTable();
  }

  function renderResourceTable() {
    const tbody = $("#resourceTableBody");
    if (!tbody) return;
    const term = $("#tableSearch")?.value.trim().toLowerCase() || "";
    const level = $("#tableLevelFilter")?.value || "all";
    const subjectId = $("#tableSubjectFilter")?.value || "all";
    const type = $("#tableTypeFilter")?.value || "all";
    const year = $("#tableYearFilter")?.value || "all";
    const status = $("#tableStatusFilter")?.value || "all";
    const sort = $("#tableSortFilter")?.value || "organized";
    const subjectMap = new Map(subjects.map(subject => [subject.id, subject.name]));

    const visible = resources.filter(resource => {
      const subject = subjects.find(item => item.id === resource.subject_id);
      const text = `${resource.title} ${resource.description || ""} ${resource.original_file_name || ""} ${resource.level} ${subjectMap.get(resource.subject_id) || ""} ${resourceTypeLabel(resource.resource_type)} ${resource.exam_year || ""}`.toLowerCase();
      return (!term || text.includes(term))
        && (level === "all" || resource.level === level)
        && (subjectId === "all" || resource.subject_id === subjectId)
        && (type === "all" || resource.resource_type === type)
        && (year === "all" || String(resource.exam_year || "") === year)
        && (status === "all" || (status === "published" ? resource.is_published : !resource.is_published));
    });

    const dateValue = resource => Date.parse(resource.created_at || "") || 0;
    visible.sort((a, b) => {
      if (sort === "newest") return dateValue(b) - dateValue(a);
      if (sort === "oldest") return dateValue(a) - dateValue(b);
      if (sort === "year-desc") return (Number(b.exam_year) || 0) - (Number(a.exam_year) || 0) || dateValue(b) - dateValue(a);
      if (sort === "title-asc") return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
      // Default: keep levels and subjects together, then newest exam year first.
      const levelOrder = (a.level === "OL" ? 0 : 1) - (b.level === "OL" ? 0 : 1);
      if (levelOrder) return levelOrder;
      const subjectCompare = (subjectMap.get(a.subject_id) || "").localeCompare(subjectMap.get(b.subject_id) || "");
      if (subjectCompare) return subjectCompare;
      const typeOrder = { past_paper: 0, marking_scheme: 1, short_note: 2, model_paper: 3, other: 4 };
      const typeCompare = (typeOrder[a.resource_type] ?? 99) - (typeOrder[b.resource_type] ?? 99);
      return typeCompare || (Number(b.exam_year) || 0) - (Number(a.exam_year) || 0) || String(a.title).localeCompare(String(b.title));
    });

    const summary = $("#resourceTableSummary");
    if (summary) summary.textContent = `Showing ${visible.length} of ${resources.length} resources · O/L and A/L subjects remain separated`;

    if (!visible.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="admin-empty">No resources match these filters. Clear filters or upload a new PDF.</td></tr>';
      return;
    }

    tbody.innerHTML = visible.map(resource => `
      <tr>
        <td><span class="file-mini">PDF</span><span class="admin-resource-title">${escapeHtml(resource.title)}</span>${resource.description ? `<small class="admin-resource-description">${escapeHtml(resource.description)}</small>` : ""}</td>
        <td>${resource.level === "OL" ? "O/L" : "A/L"}</td>
        <td>${escapeHtml(subjectMap.get(resource.subject_id) || "Unknown")}</td>
        <td><span class="admin-type-pill ${resourceTypeClass(resource.resource_type)}">${escapeHtml(resourceTypeLabel(resource.resource_type))}</span></td>
        <td><span class="status ${resource.is_published ? "published" : "draft"}">${resource.is_published ? "Published" : "Draft"}</span></td>
        <td>${resource.exam_year || "—"}</td>
        <td><div class="table-actions">
          <button class="row-action" data-resource-action="edit" data-id="${escapeHtml(resource.id)}">Edit</button>
          <button class="row-action ${resource.is_published ? "danger" : "success"}" data-resource-action="toggle" data-id="${escapeHtml(resource.id)}">${resource.is_published ? "Unpublish" : "Publish"}</button>
          <button class="row-action danger" data-resource-action="delete" data-id="${escapeHtml(resource.id)}">Delete</button>
        </div></td>
      </tr>`).join("");
  }

  async function handleResourceAction(event) {
    const button = event.target.closest("[data-resource-action]");
    if (!button) return;
    const resource = resources.find(item => item.id === button.dataset.id);
    if (!resource) return;

    if (button.dataset.resourceAction === "edit") {
      startEditResource(resource.id);
      return;
    }

    if (button.dataset.resourceAction === "toggle") {
      const publish = !resource.is_published;
      const { error } = await db.from("resources").update({
        is_published: publish,
        published_at: publish ? new Date().toISOString() : null
      }).eq("id", resource.id);
      if (error) {
        alert(`Could not change publication status: ${error.message}`);
        return;
      }
      await Promise.all([loadResources(), loadDashboardStats()]);
      return;
    }

    if (button.dataset.resourceAction === "delete") {
      if (!confirm(`Delete “${resource.title}”? This will also remove its PDF file.`)) return;
      const { error: fileError } = await db.storage.from(BUCKET).remove([resource.file_path]);
      if (fileError) {
        alert(`The PDF could not be removed: ${fileError.message}`);
        return;
      }
      const { error } = await db.from("resources").delete().eq("id", resource.id);
      if (error) {
        alert(`The PDF was removed, but the database record could not be deleted: ${error.message}`);
        return;
      }
      await Promise.all([loadResources(), loadDashboardStats()]);
    }
  }

  async function loadDashboardStats() {
    const [total, published] = await Promise.all([
      db.from("resources").select("id", { count: "exact", head: true }),
      db.from("resources").select("id", { count: "exact", head: true }).eq("is_published", true)
    ]);
    const totalEl = $("#totalResourcesStat");
    const publishedEl = $("#publishedResourcesStat");
    const resourceNavCount = $("#resourceNavCount");
    if (totalEl) totalEl.textContent = total.error ? "—" : String(total.count ?? 0);
    if (publishedEl) publishedEl.textContent = published.error ? "—" : String(published.count ?? 0);
    if (resourceNavCount) resourceNavCount.textContent = total.error ? "—" : String(total.count ?? 0);
  }

  function initLogin() {
    loginForm?.addEventListener("submit", async event => {
      event.preventDefault();
      const button = $("#adminLoginButton");
      button.disabled = true;
      button.textContent = "Signing in…";
      setText(loginFeedback, "Checking administrator credentials…");

      const email = $("#adminEmail").value.trim();
      const password = $("#adminPassword").value;
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) {
        setText(loginFeedback, "Login failed. Check the email and password, then try again.", true);
      } else {
        const authorized = await verifyAdminSession();
        if (authorized) loginForm.reset();
      }

      button.disabled = false;
      button.textContent = "Sign in to Admin Studio";
    });
  }

  async function init() {
    if (!db) {
      showLogin("Supabase SDK/configuration is missing. Check internet access and the Supabase config file.", true);
      return;
    }

    initNavigation();
    initLogin();
    const dashboardDate = $("#dashboardDate");
    if (dashboardDate) {
      dashboardDate.textContent = new Intl.DateTimeFormat("en-LK", {
        weekday: "long", day: "2-digit", month: "long", year: "numeric"
      }).format(new Date()).toUpperCase();
    }
    db.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") showLogin();
    });

    const { data, error } = await db.auth.getSession();
    if (error) {
      showLogin(`Could not read the login session: ${error.message}`, true);
      return;
    }
    if (!data?.session) {
      showLogin();
      return;
    }
    await verifyAdminSession();
  }

  document.addEventListener("DOMContentLoaded", init, { once: true });
})();
