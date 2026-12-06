// src/lib/pdfShare.js
//
// Partage un PDF généré par expo-print (factures, devis).

import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";

async function copyToNamedFile(uri, name) {
  const errors = [];

  // Nouvelle API (File / Paths)
  try {
    if (FileSystem.File && FileSystem.Paths) {
      const dest = new FileSystem.File(FileSystem.Paths.cache, name);
      if (dest.exists) dest.delete();
      new FileSystem.File(uri).copy(dest);
      return dest.uri;
    }
    errors.push("nouvelle API : File/Paths indisponibles");
  } catch (e) {
    errors.push("nouvelle API : " + (e?.message ?? e));
  }

  // Ancienne API (copyAsync)
  try {
    if (FileSystem.cacheDirectory && FileSystem.copyAsync) {
      const to = FileSystem.cacheDirectory + name;
      await FileSystem.copyAsync({ from: uri, to });
      return to;
    }
    errors.push("ancienne API : cacheDirectory/copyAsync indisponibles");
  } catch (e) {
    errors.push("ancienne API : " + (e?.message ?? e));
  }

  console.warn("[pdf] copie impossible —", errors.join(" | "));
  return uri;
}

/**
 * @param {string} uri       fichier PDF produit par Print.printToFileAsync
 * @param {string} fileName  nom du fichier partagé, ex. « INV-007.pdf »
 * @param {string} title     titre de la fenêtre de partage
 */
export async function sharePdf(uri, fileName, title) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Le partage de fichiers n'est pas disponible sur cet appareil");
  }
  const options = { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: title };
  const named = await copyToNamedFile(uri, fileName);

  try {
    await Sharing.shareAsync(named, options);
  } catch (err) {
    if (named === uri) throw err;
    // La copie renommée est refusée : on retente avec le fichier d'origine
    console.warn("[pdf] partage du fichier renommé refusé :", err?.message ?? err);
    await Sharing.shareAsync(uri, options);
  }
}