// Google Drive Klasörünü Otomatik Tarayan Apps Script Köprüsü
// DİNİ ÇALIŞMALARIM klasörü için önceden ayarlanmıştır.
// Dağıt > Yeni dağıtım > Web uygulaması olarak yayınlayın (Erişimi olanlar: Herkes).

var ROOT_FOLDER_ID = "1BOKFebMASmnptCx7njnH71oYwoPh_Ijv";
var CACHE_SECONDS = 120; // 2 dakikalık hızlı önbellek

function doGet(e) {
  var cache = CacheService.getScriptCache();
  var cacheKey = "drive_tree_" + ROOT_FOLDER_ID;
  var forceRefresh = e && e.parameter && e.parameter.refresh === "1";

  if (!forceRefresh) {
    var cached = cache.get(cacheKey);
    if (cached) {
      return jsonResponse(cached);
    }
  }

  var rootFolder = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var tree = scanFolder(rootFolder);
  var jsonText = JSON.stringify(tree);

  try {
    cache.put(cacheKey, jsonText, CACHE_SECONDS);
  } catch (err) {
    // Çok büyük klasörlerde önbellek limiti aşılırsa doğrudan yanıt döner
  }

  return jsonResponse(jsonText);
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
