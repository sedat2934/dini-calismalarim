// Google Drive Klasörünü Otomatik Tarayan ve Belge İçi Arama Yapan Apps Script Köprüsü
// DİNİ ÇALIŞMALARIM klasörü için önceden ayarlanmıştır.
// Güncelleme: Kaydet > Dağıt > Dağıtımları yönet > Kalem (Düzenle) > Sürüm: Yeni sürüm > Dağıt

var ROOT_FOLDER_ID = "1BOKFebMASmnptCx7njnH71oYwoPh_Ijv";
var CACHE_SECONDS = 120; // 2 dakikalık hızlı önbellek

function doGet(e) {
  var query = e && e.parameter && e.parameter.q ? String(e.parameter.q).trim() : "";
  var forceRefresh = e && e.parameter && e.parameter.refresh === "1";

  var tree = getFolderTree(forceRefresh);

  // Belge içi tam metin arama (?q=aranan_kelime)
  if (query.length >= 2) {
    return jsonResponse(JSON.stringify(searchInsideDocuments(tree, query)));
  }

  return jsonResponse(JSON.stringify(tree));
}

function getFolderTree(forceRefresh) {
  var cache = CacheService.getScriptCache();
  var cacheKey = "drive_tree_" + ROOT_FOLDER_ID;

  if (!forceRefresh) {
    var cached = cache.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (err) {}
    }
  }

  var rootFolder = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var tree = scanFolder(rootFolder);

  try {
    cache.put(cacheKey, JSON.stringify(tree), CACHE_SECONDS);
  } catch (err) {
    // Çok büyük klasörlerde önbellek limiti aşılırsa doğrudan döner
  }

  return tree;
}

// Sadece DİNİ ÇALIŞMALARIM klasöründeki belgelerin içinde tam metin arama yapar
function searchInsideDocuments(tree, query) {
  var allowedFiles = {};
  collectAllowedFiles(tree, [], allowedFiles);

  var escaped = escapeDriveQuery(query);
  var searchQuery = 'fullText contains "' + escaped + '" and trashed = false';
  var results = [];
  var seen = {};
  var maxResults = 100;

  var files = DriveApp.searchFiles(searchQuery);
  while (files.hasNext() && results.length < maxResults) {
    var file = files.next();
    var id = file.getId();
    if (allowedFiles[id] && !seen[id]) {
      seen[id] = true;
      results.push(allowedFiles[id]);
    }
  }

  results.sort(function (a, b) {
    return a.name.localeCompare(b.name, "tr");
  });

  return {
    mode: "content_search",
    query: query,
    count: results.length,
    files: results
  };
}

function collectAllowedFiles(node, pathNames, outMap) {
  var currentPath = pathNames.concat([node.name]);
  var pathText = currentPath.join(" / ");

  for (var i = 0; i < (node.files || []).length; i++) {
    var f = node.files[i];
    outMap[f.id] = {
      id: f.id,
      name: f.name,
      type: f.type,
      updatedAt: f.updatedAt,
      previewUrl: f.previewUrl,
      folderPath: pathText,
      matchedInContent: true
    };
  }

  for (var j = 0; j < (node.folders || []).length; j++) {
    collectAllowedFiles(node.folders[j], currentPath, outMap);
  }
}

function escapeDriveQuery(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function scanFolder(folder) {
  var node = {
    id: folder.getId(),
    name: folder.getName(),
    folders: [],
    files: []
  };

  // Alt klasörleri tara (nokta ile başlayan sistem klasörlerini atla)
  var subFolders = folder.getFolders();
  while (subFolders.hasNext()) {
    var sub = subFolders.next();
    var subName = sub.getName();
    if (!subName || subName.charAt(0) === ".") continue;
    node.folders.push(scanFolder(sub));
  }
  node.folders.sort(function (a, b) {
    return a.name.localeCompare(b.name, "tr");
  });

  // PDF, Word ve Excel belgelerini tara (nokta ile başlayan gizli dosyaları atla)
  var files = folder.getFiles();
  while (files.hasNext()) {
    var file = files.next();
    var fileName = file.getName();
    if (!fileName || fileName.charAt(0) === ".") continue;

    var docType = detectDocType(file.getMimeType(), fileName);
    if (!docType) continue;

    node.files.push({
      id: file.getId(),
      name: fileName,
      type: docType,
      updatedAt: Utilities.formatDate(
        file.getLastUpdated(),
        Session.getScriptTimeZone(),
        "dd.MM.yyyy"
      ),
      previewUrl: "https://drive.google.com/file/d/" + file.getId() + "/preview"
    });
  }

  node.files.sort(function (a, b) {
    return a.name.localeCompare(b.name, "tr");
  });

  return node;
}

function detectDocType(mimeType, fileName) {
  var lower = (fileName || "").toLowerCase();

  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    return "pdf";
  }
  if (
    mimeType === "application/vnd.google-apps.document" ||
    mimeType === "application/msword" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".doc") ||
    lower.endsWith(".docx")
  ) {
    return "word";
  }
  if (
    mimeType === "application/vnd.google-apps.spreadsheet" ||
    mimeType === "application/vnd.ms-excel" ||
    mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    lower.endsWith(".xls") ||
    lower.endsWith(".xlsx")
  ) {
    return "excel";
  }
  return null;
}

function jsonResponse(text) {
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}
