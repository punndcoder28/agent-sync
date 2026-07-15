import fs from "node:fs";
import path from "node:path";

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

/** Copy a file or directory into backupRoot/<timestamp>/<label>/ */
export function backupPath(
  backupRoot: string,
  label: string,
  sourcePath: string,
): string | null {
  if (!fs.existsSync(sourcePath)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destDir = path.join(backupRoot, stamp, label);
  ensureDir(destDir);
  const base = path.basename(sourcePath);
  const dest = path.join(destDir, base);
  const stat = fs.lstatSync(sourcePath);
  if (stat.isDirectory()) {
    fs.cpSync(sourcePath, dest, { recursive: true });
  } else {
    fs.copyFileSync(sourcePath, dest);
  }
  return dest;
}
