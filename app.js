// Google Drive Klasöründen Otomatik Güncellenen Belge Sitesi
(function () {
  const config = window.SITE_CONFIG || {};
  const FALLBACK_TREE = {
    id: config.ROOT_FOLDER_ID || "root",
    name: config.SITE_TITLE || "DİNİ ÇALIŞMALARIM",
    folders: [],
    files: [],
  };
  const INITIAL_TREE = window.DRIVE_INITIAL_TREE || FALLBACK_TREE;

  // Uygulama Durumu
  const state = {
    tree: INITIAL_TREE,
    currentFolderId: INITIAL_TREE.id,
    expandedIds: new Set([INITIAL_TREE.id]),
    filterType: "all",
    searchQuery: "",
    contentSearchResults: null,
    contentSearchQuery: "",
    isSearchingContent: false,
    viewMode: localStorage.getItem("viewMode") || "grid",
    theme: localStorage.getItem("theme") || "light",
    isLive: false,
  };

  // DOM Elemanları
  const el = {
    siteTitle: document.getElementById("siteTitle"),
    siteSubtitle: document.getElementById("siteSubtitle"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    contentSearchBtn: document.getElementById("contentSearchBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeIcon: document.getElementById("themeIcon"),
    themeLabel: document.getElementById("themeLabel"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    folderTree: document.getElementById("folderTree"),
    connectionDot: document.getElementById("connectionDot"),
    connectionText: document.getElementById("connectionText"),
    refreshBtn: document.getElementById("refreshBtn"),
    breadcrumb: document.getElementById("breadcrumb"),
    statusBanner: document.getElementById("statusBanner"),
    subfoldersSection: document.getElementById("subfoldersSection"),
    subfoldersContainer: document.getElementById("subfoldersContainer"),
    filesSectionTitle: document.getElementById("filesSectionTitle"),
    itemCountBadge: document.getElementById("itemCountBadge"),
    filesContainer: document.getElementById("filesContainer"),
    emptyState: document.getElementById("emptyState"),
    gridViewBtn: document.getElementById("gridViewBtn"),
    listViewBtn: document.getElementById("listViewBtn"),
    readerModal: document.getElementById("readerModal"),
    readerBackdrop: document.getElementById("readerBackdrop"),
    readerDialog: document.getElementById("readerDialog"),
    readerBadge: document.getElementById("readerBadge"),
    readerTitle: document.getElementById("readerTitle"),
    readerBody: document.getElementById("readerBody"),
    fullscreenBtn: document.getElementById("fullscreenBtn"),
    closeReaderBtn: document.getElementById("closeReaderBtn"),
  };

  // Başlangıç
  function init() {
    if (config.SITE_TITLE) {
      el.siteTitle.textContent = config.SITE_TITLE;
      document.title = config.SITE_TITLE;
    }
    if (config.SITE_SUBTITLE) {
      el.siteSubtitle.textContent = config.SITE_SUBTITLE;
    }

    applyTheme(state.theme);
    applyViewMode(state.viewMode);
    bindEvents();
    loadData(false);
  }

  // Olay Dinleyicileri
  function bindEvents() {
    el.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "light" ? "dark" : "light");
    });

    el.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.trim();
      el.clearSearchBtn.classList.toggle("hidden", !state.searchQuery);
      if (state.searchQuery !== state.contentSearchQuery) {
        state.contentSearchResults = null;
        state.contentSearchQuery = "";
        showBanner("");
      }
      renderMain();
    });

    el.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runContentSearch();
      }
    });

    el.contentSearchBtn.addEventListener("click", runContentSearch);

    el.clearSearchBtn.addEventListener("click", () => {
      state.searchQuery = "";
      state.contentSearchResults = null;
      state.contentSearchQuery = "";
      el.searchInput.value = "";
      el.clearSearchBtn.classList.add("hidden");
      showBanner("");
      renderMain();
    });

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filterType = btn.dataset.filter || "all";
        renderMain();
      });
    });

    el.gridViewBtn.addEventListener("click", () => applyViewMode("grid"));
    el.listViewBtn.addEventListener("click", () => applyViewMode("list"));

    el.menuToggleBtn.addEventListener("click", () => toggleSidebar(true));
    el.closeSidebarBtn.addEventListener("click", () => toggleSidebar(false));
    el.sidebarBackdrop.addEventListener("click", () => toggleSidebar(false));

    el.refreshBtn.addEventListener("click", () => loadData(true));

    el.closeReaderBtn.addEventListener("click", closeReader);
    el.readerBackdrop.addEventListener("click", closeReader);
    el.fullscreenBtn.addEventListener("click", () => {
      el.readerDialog.classList.toggle("fullscreen");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.readerModal.classList.contains("hidden")) {
        closeReader();
      }
    });
  }

  // Tema Yönetimi
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);

    if (theme === "dark") {
      el.themeIcon.textContent = "☀️";
      el.themeLabel.textContent = "Açık Mod";
    } else {
      el.themeIcon.textContent = "🌙";
      el.themeLabel.textContent = "Koyu Mod";
    }
  }

  // Kart / Liste Görünümü
  function applyViewMode(mode) {
    state.viewMode = mode;
    localStorage.setItem("viewMode", mode);
    el.gridViewBtn.classList.toggle("active", mode === "grid");
    el.listViewBtn.classList.toggle("active", mode === "list");
    el.filesContainer.className = mode === "list" ? "files-list" : "files-grid";
  }

  // Mobil Menü Aç/Kapat
  function toggleSidebar(open) {
    el.sidebar.classList.toggle("open", open);
    el.sidebarBackdrop.classList.toggle("hidden", !open);
    el.menuToggleBtn.setAttribute("aria-expanded", String(open));
  }

  // Veri Yükleme (Canlı Apps Script veya Yerel Drive Verisi)
  async function loadData(forceRefresh) {
    const scriptUrl = (config.APPS_SCRIPT_URL || "").trim();

    if (!scriptUrl) {
      state.tree = INITIAL_TREE;
      state.isLive = false;
      setConnectionStatus("live", "DİNİ ÇALIŞMALARIM Yüklü");
      showBanner("");
      renderAll();
      return;
    }

    renderAll();
    showBanner("Google Drive ile güncel veriler kontrol ediliyor...", false);

    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      const fetchUrl = forceRefresh ? `${scriptUrl}${sep}refresh=1` : scriptUrl;
      const response = await fetch(fetchUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Sunucu yanıtı: ${response.status}`);
      }
      const data = await response.json();
      if (!data || !data.id) {
        throw new Error("Geçersiz klasör verisi.");
      }

      state.tree = data;
      state.isLive = true;
      state.expandedIds.add(data.id);
      if (!findFolderPath(state.tree, state.currentFolderId)) {
        state.currentFolderId = data.id;
      }

      setConnectionStatus("live", "Canlı Otomatik Güncelleme");
      showBanner("");
      renderAll();
    } catch (err) {
      setConnectionStatus("error", "Bağlantı Hatası");
      showBanner(
        "Google Drive verisi alınamadı. Bağlantı adresini ve paylaşım izinlerini kontrol edin.",
        true
      );
      renderAll();
    }
  }

  function setConnectionStatus(type, text) {
    el.connectionDot.className = `status-dot ${type}`;
    el.connectionText.textContent = text;
  }

  function showBanner(message, isError) {
    if (!message) {
      el.statusBanner.classList.add("hidden");
      el.statusBanner.textContent = "";
      return;
    }
    el.statusBanner.textContent = message;
    el.statusBanner.className = isError ? "status-banner error" : "status-banner";
  }

  function renderAll() {
    renderTree();
    renderMain();
  }

  // Sol Klasör Ağacı
  function renderTree() {
    el.folderTree.innerHTML = "";
    el.folderTree.appendChild(createTreeNode(state.tree));
  }

  function createTreeNode(folder) {
    const wrapper = document.createElement("div");
    wrapper.className = "tree-node";

    const hasChildren = Array.isArray(folder.folders) && folder.folders.length > 0;
    const isExpanded = state.expandedIds.has(folder.id);

    const row = document.createElement("div");
    row.className = "tree-row" + (folder.id === state.currentFolderId ? " active" : "");

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className =
      "tree-toggle" + (hasChildren ? (isExpanded ? " expanded" : "") : " placeholder");
    toggleBtn.setAttribute("aria-label", "Alt klasörleri aç/kapat");
    toggleBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

    if (hasChildren) {
      toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.expandedIds.has(folder.id)) {
          state.expandedIds.delete(folder.id);
        } else {
          state.expandedIds.add(folder.id);
        }
        renderTree();
      });
    }

    const folderIcon = document.createElement("span");
    folderIcon.style.color = "var(--folder-fg)";
    folderIcon.style.display = "grid";
    folderIcon.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/></svg>';

    const label = document.createElement("span");
    label.className = "tree-label";
    label.setAttribute("dir", "auto");
    label.textContent = folder.name;

    row.appendChild(toggleBtn);
    row.appendChild(folderIcon);
    row.appendChild(label);

    row.addEventListener("click", () => {
      selectFolder(folder.id);
      if (hasChildren) {
        state.expandedIds.add(folder.id);
      }
      toggleSidebar(false);
    });

    wrapper.appendChild(row);

    if (hasChildren && isExpanded) {
      const childrenWrap = document.createElement("div");
      childrenWrap.className = "tree-children";
      folder.folders.forEach((child) => {
        childrenWrap.appendChild(createTreeNode(child));
      });
      wrapper.appendChild(childrenWrap);
    }

    return wrapper;
  }

  function selectFolder(folderId) {
    state.currentFolderId = folderId;
    const path = findFolderPath(state.tree, folderId);
    if (path) {
      path.forEach((f) => state.expandedIds.add(f.id));
    }
    renderAll();
  }

  // Ana İçerik Alanı (Konum Yolu, Alt Klasörler, Belgeler)
  function renderMain() {
    const path = findFolderPath(state.tree, state.currentFolderId) || [state.tree];
    const currentFolder = path[path.length - 1];

    renderBreadcrumb(path);

    if (state.searchQuery) {
      renderSearchResults();
      return;
    }

    const subfolders = currentFolder.folders || [];
    renderSubfolders(subfolders);

    const files = (currentFolder.files || []).filter(matchesTypeFilter);
    el.filesSectionTitle.textContent = "Belgeler";
    renderFiles(files, false);
  }

  function renderBreadcrumb(path) {
    el.breadcrumb.innerHTML = "";
    path.forEach((folder, idx) => {
      if (idx > 0) {
        const sep = document.createElement("span");
        sep.className = "breadcrumb-sep";
        sep.textContent = "/";
        el.breadcrumb.appendChild(sep);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "breadcrumb-btn" + (idx === path.length - 1 ? " current" : "");
      btn.setAttribute("dir", "auto");
      btn.textContent = folder.name;
      if (idx < path.length - 1) {
        btn.addEventListener("click", () => selectFolder(folder.id));
      }
      el.breadcrumb.appendChild(btn);
    });
  }

  function renderSubfolders(subfolders) {
    el.subfoldersContainer.innerHTML = "";
    if (!subfolders.length) {
      el.subfoldersSection.classList.add("hidden");
      return;
    }

    el.subfoldersSection.classList.remove("hidden");
    subfolders.forEach((folder) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "folder-card";

      const totalFiles = countAllFiles(folder);
      const subCount = (folder.folders || []).length;
      const metaParts = [];
      if (subCount > 0) metaParts.push(`${subCount} alt klasör`);
      metaParts.push(`${totalFiles} belge`);

      const icon = document.createElement("div");
      icon.className = "folder-card-icon";
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/></svg>';

      const info = document.createElement("div");
      info.className = "folder-card-info";

      const nameEl = document.createElement("span");
      nameEl.className = "folder-card-name";
      nameEl.setAttribute("dir", "auto");
      nameEl.textContent = folder.name;

      const metaEl = document.createElement("span");
      metaEl.className = "folder-card-meta";
      metaEl.textContent = metaParts.join(" · ");

      info.appendChild(nameEl);
      info.appendChild(metaEl);
      card.appendChild(icon);
      card.appendChild(info);

      card.addEventListener("click", () => selectFolder(folder.id));
      el.subfoldersContainer.appendChild(card);
    });
  }

  // Google Drive Belge İçi Tam Metin Arama
  async function runContentSearch() {
    const query = el.searchInput.value.trim();
    state.searchQuery = query;
    el.clearSearchBtn.classList.toggle("hidden", !query);

    if (query.length < 2) {
      showBanner("Belgelerin içinde aramak için en az 2 karakter yazın.", false);
      return;
    }

    const scriptUrl = (config.APPS_SCRIPT_URL || "").trim();
    if (!scriptUrl) {
      showBanner("Belge içi arama için Google Apps Script bağlantısı gereklidir.", true);
      return;
    }

    if (state.isSearchingContent) return;
    state.isSearchingContent = true;
    el.contentSearchBtn.disabled = true;
    el.contentSearchBtn.textContent = "Taranıyor...";
    showBanner(`"${query}" kelimesi belgelerin içinde aranıyor...`, false);

    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      const url = `${scriptUrl}${sep}q=${encodeURIComponent(query)}`;
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Sunucu yanıtı: ${response.status}`);
      }
      const data = await response.json();

      if (!data || data.mode !== "content_search") {
        showBanner(
          "Belge içi aramanın çalışması için Google Apps Script kodunu güncelleyip yeni sürüm olarak dağıtmanız gerekiyor.",
          true
        );
        return;
      }

      state.contentSearchResults = Array.isArray(data.files) ? data.files : [];
      state.contentSearchQuery = query;

      if (state.contentSearchResults.length === 0) {
        showBanner(`"${query}" kelimesi belgelerin içinde bulunamadı.`, false);
      } else {
        showBanner(
          `"${query}" kelimesi ${state.contentSearchResults.length} belgenin içeriğinde bulundu.`,
          false
        );
      }
      renderMain();
    } catch (err) {
      showBanner("Belge içi arama sırasında bağlantı hatası oluştu. Lütfen tekrar deneyin.", true);
    } finally {
      state.isSearchingContent = false;
      el.contentSearchBtn.disabled = false;
      el.contentSearchBtn.textContent = "İçinde Ara";
    }
  }

  function renderSearchResults() {
    const query = state.searchQuery.toLocaleLowerCase("tr");
    const matchedFolders = [];
    const matchedFilesMap = new Map();

    function walk(folder, pathNames) {
      const currentPath = [...pathNames, folder.name];
      if (folder.id !== state.tree.id && folder.name.toLocaleLowerCase("tr").includes(query)) {
        matchedFolders.push(folder);
      }
      (folder.files || []).forEach((file) => {
        if (file.name.toLocaleLowerCase("tr").includes(query) && matchesTypeFilter(file)) {
          matchedFilesMap.set(file.id, {
            ...file,
            folderPath: currentPath.join(" / "),
          });
        }
      });
      (folder.folders || []).forEach((child) => walk(child, currentPath));
    }

    walk(state.tree, []);

    const hasContentResults =
      Array.isArray(state.contentSearchResults) && state.contentSearchQuery === state.searchQuery;
    if (hasContentResults) {
      state.contentSearchResults.forEach((file) => {
        if (!matchesTypeFilter(file)) return;
        const existing = matchedFilesMap.get(file.id);
        if (existing) {
          existing.matchedInContent = true;
        } else {
          matchedFilesMap.set(file.id, {
            ...file,
            matchedInContent: true,
          });
        }
      });
    }

    const matchedFiles = Array.from(matchedFilesMap.values());
    renderSubfolders(matchedFolders);
    el.filesSectionTitle.textContent = hasContentResults
      ? `"${state.searchQuery}" için Ad ve İçerik Sonuçları`
      : `"${state.searchQuery}" için Arama Sonuçları (İçerik için Enter'a basın)`;
    renderFiles(matchedFiles, true);
  }

  function renderFiles(files, showPath) {
    el.filesContainer.innerHTML = "";
    el.itemCountBadge.textContent = `${files.length} belge`;

    if (!files.length) {
      el.emptyState.classList.remove("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");
    files.forEach((file) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "file-card";

      const top = document.createElement("div");
      top.className = "file-card-top";

      const badge = document.createElement("span");
      badge.className = `doc-badge ${file.type}`;
      badge.textContent = getTypeLabel(file.type);

      const info = document.createElement("div");
      info.className = "file-info";

      const nameEl = document.createElement("h3");
      nameEl.className = "file-name";
      nameEl.setAttribute("dir", "auto");
      nameEl.textContent = file.name;
      info.appendChild(nameEl);

      if (showPath && file.folderPath) {
        const pathEl = document.createElement("p");
        pathEl.className = "file-path";
        pathEl.setAttribute("dir", "auto");
        pathEl.textContent = file.folderPath;
        info.appendChild(pathEl);
      }

      if (file.matchedInContent) {
        const matchPill = document.createElement("span");
        matchPill.className = "content-match-pill";
        matchPill.textContent = "İçerikte bulundu";
        info.appendChild(matchPill);
      }

      top.appendChild(badge);
      top.appendChild(info);

      const footer = document.createElement("div");
      footer.className = "file-card-footer";

      const dateEl = document.createElement("span");
      dateEl.textContent = file.updatedAt ? `Güncelleme: ${file.updatedAt}` : "";

      const readPill = document.createElement("span");
      readPill.className = "read-pill";
      readPill.textContent = "Site İçinde Oku";

      footer.appendChild(dateEl);
      footer.appendChild(readPill);

      card.appendChild(top);
      card.appendChild(footer);

      card.addEventListener("click", () => openReader(file));
      el.filesContainer.appendChild(card);
    });
  }

  // Site İçi Belge Okuyucu (İndirme Butonu Yok)
  function openReader(file) {
    el.readerBadge.className = `doc-badge ${file.type}`;
    el.readerBadge.textContent = getTypeLabel(file.type);
    el.readerTitle.textContent = file.name;
    el.readerBody.innerHTML = "";
    el.readerDialog.classList.remove("fullscreen");

    if (file.previewUrl) {
      const iframe = document.createElement("iframe");
      iframe.className = "reader-iframe";
      iframe.src = file.previewUrl;
      iframe.title = file.name;
      iframe.setAttribute("allowfullscreen", "true");
      el.readerBody.appendChild(iframe);
    }

    el.readerModal.classList.remove("hidden");
  }

  function closeReader() {
    el.readerModal.classList.add("hidden");
    el.readerBody.innerHTML = "";
  }

  // Yardımcı Fonksiyonlar
  function matchesTypeFilter(file) {
    return state.filterType === "all" || file.type === state.filterType;
  }

  function getTypeLabel(type) {
    if (type === "pdf") return "PDF";
    if (type === "word") return "WORD";
    if (type === "excel") return "EXCEL";
    return "BELGE";
  }

  function findFolderPath(node, targetId) {
    if (node.id === targetId) return [node];
    for (const child of node.folders || []) {
      const subPath = findFolderPath(child, targetId);
      if (subPath) return [node, ...subPath];
    }
    return null;
  }

  function countAllFiles(folder) {
    let count = (folder.files || []).length;
    for (const child of folder.folders || []) {
      count += countAllFiles(child);
    }
    return count;
  }

  init();
})();
