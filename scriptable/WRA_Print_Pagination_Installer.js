// Variables used by Scriptable.
// icon-color: orange; icon-glyph: print;
// Spray GenX WRA Manager - reversible print pagination patch.
const fm = FileManager.iCloud();
const dir = fm.documentsDirectory();
const marker = "/* SGX_PRINT_PAGINATION_V1 */";
const anchor = '</style></head><body><main class="page">';
const css = `
${marker}
/* Smaller bottom padding also protects QuickLook's screen-layout print path. */
.page { padding-bottom:18px; }
@media print {
  html, body { margin:0 !important; padding:0 !important; }
  .page { max-width:none !important; width:auto !important; margin:0 !important; padding:0 !important; }
  .docline h2 { margin:0 0 6px; }
  .docline { margin:10px 0; }
  .box { margin:8px 0; }
  .box h3 { margin:0 0 6px; }
  .box .scope { margin:0; line-height:1.25; }
  .grid { margin:8px 0; }
  .grid > .box { margin:0; }
  .total-copy p { margin:5px 0; }
  .terms { margin-top:8px; padding-top:6px; }
  .terms p { margin:4px 0; }
  .top, .docline, .total-box { break-inside:avoid; page-break-inside:avoid; }
  .box h3 { break-after:avoid; page-break-after:avoid; }
  p { orphans:2; widows:2; }
}
`;

async function show(title, message, button) {
  const a = new Alert();
  a.title = title; a.message = message;
  a.addAction(button || "OK");
  if (button) a.addCancelAction("Cancel");
  return await a.presentAlert();
}

async function install() {
  const exact = fm.joinPath(dir, "Spray GenX WRA Manager.js");
  let targets = fm.fileExists(exact) ? [exact] : fm.listContents(dir)
    .filter(n => /\.js$/i.test(n) && /WRA.*Manager|Spray.*GenX.*Manager/i.test(n) && !/Install|Installer|Backup/i.test(n))
    .map(n => fm.joinPath(dir, n));
  if (targets.length === 0) {
    await show("WRA Manager Not Found", "No matching script in Scriptable iCloud Drive. No changes made.");
    return;
  }
  let target = targets[0];
  if (targets.length > 1) {
    const a = new Alert();
    a.title = "Select your active WRA Manager";
    targets.forEach(p => a.addAction(p.split("/").pop()));
    a.addCancelAction("Cancel");
    const ix = await a.presentSheet();
    if (ix < 0) return;
    target = targets[ix];
  }
  if (fm.isFileDownloaded && !fm.isFileDownloaded(target)) await fm.downloadFileFromiCloud(target);
  const original = fm.readString(target);
  if (original.includes(marker)) {
    await show("Already Installed", "The pagination patch is already present. No changes made.");
    return;
  }
  if (!original.includes("async function buildHtml(d,k)") ||
      !original.includes("@page{size:letter;margin:.35in}") ||
      original.split(anchor).length !== 2) {
    await show("Version Mismatch", "The expected HTML template was not found exactly once. No changes made.");
    return;
  }
  const revised = original.replace(anchor, css + anchor);
  if (revised === original || !revised.includes(marker) ||
      revised.replace(css + anchor, anchor) !== original) {
    await show("Validation Failed", "No changes made.");
    return;
  }
  if (await show("Install Print Pagination Patch?", "Backs up the selected script and changes only its print layout. All saved proposals, invoices, numbering, clipboard importer and logo remain untouched. Long documents may still use additional pages.", "Back Up & Install") !== 0) return;
  const backDir = fm.joinPath(dir, "SprayGenX/Backups/WRA_Script");
  if (!fm.fileExists(backDir)) fm.createDirectory(backDir, true);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backup = fm.joinPath(backDir, "WRA_Manager_before_pagination_" + stamp + ".js");
  if (fm.fileExists(backup)) throw new Error("Backup already exists; no changes made.");
  fm.writeString(backup, original);
  if (fm.readString(backup) !== original) throw new Error("Backup validation failed; no changes made.");
  try {
    fm.writeString(target, revised);
    if (fm.readString(target) !== revised) throw new Error("Verification failed");
  } catch (err) {
    fm.writeString(target, original);
    if (fm.readString(target) !== original) throw new Error("Restore verification failed. Backup: " + backup);
    throw new Error("Patch could not be installed; original restored. Backup: " + backup);
  }
  await show("Print Layout Updated", "Open WRA Manager, select the existing proposal, then Preview / Print. Original script backup:\n" + backup);
}

try { await install(); }
catch (e) { await show("Installer Stopped", String(e.message || e)); }

