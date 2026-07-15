import fs from "node:fs";
import path from "node:path";
import type { SkillInfo } from "./types.js";

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJsonFile<T>(file: string): T | null {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export function writeJsonFile(file: string, data: unknown, mode = 0o600): void {
  ensureDir(path.dirname(file));
  const tmp = `${file}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode });
  fs.renameSync(tmp, file);
  try {
    fs.chmodSync(file, mode);
  } catch {
    /* ignore on platforms that don't support */
  }
}

export function listSkills(skillsDir: string): SkillInfo[] {
  if (!fs.existsSync(skillsDir)) return [];
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const out: SkillInfo[] = [];
  for (const ent of entries) {
    if (ent.name.startsWith(".")) continue;
    const full = path.join(skillsDir, ent.name);
    let symlink = false;
    let target: string | undefined;
    try {
      const st = fs.lstatSync(full);
      if (st.isSymbolicLink()) {
        symlink = true;
        target = fs.readlinkSync(full);
      }
      // skill is a directory (or symlink to one) containing SKILL.md
      const real = fs.existsSync(full) ? full : null;
      if (!real) continue;
      const skillMd = path.join(full, "SKILL.md");
      if (fs.existsSync(skillMd) || st.isDirectory() || symlink) {
        out.push({ name: ent.name, path: full, symlink, target });
      }
    } catch {
      /* skip broken */
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Copy a skill directory into dest (replaces existing non-symlink dir). */
export function copySkillDir(src: string, dest: string): void {
  ensureDir(path.dirname(dest));
  if (fs.existsSync(dest)) {
    const st = fs.lstatSync(dest);
    if (st.isSymbolicLink()) fs.unlinkSync(dest);
    else fs.rmSync(dest, { recursive: true, force: true });
  }
  fs.cpSync(src, dest, { recursive: true });
}

/**
 * Ensure dest is a symlink pointing at target (absolute).
 * Replaces existing symlink or empty conflict carefully.
 */
export function ensureSymlink(target: string, dest: string): void {
  ensureDir(path.dirname(dest));
  const absTarget = path.resolve(target);
  if (fs.existsSync(dest) || fs.lstatSync(dest, { throwIfNoEntry: false })) {
    const st = fs.lstatSync(dest);
    if (st.isSymbolicLink()) {
      const cur = fs.readlinkSync(dest);
      if (path.resolve(path.dirname(dest), cur) === absTarget || cur === absTarget) {
        return;
      }
      fs.unlinkSync(dest);
    } else if (st.isDirectory()) {
      // Replace directory with symlink only if it looks like a skill we manage
      fs.rmSync(dest, { recursive: true, force: true });
    } else {
      fs.unlinkSync(dest);
    }
  }
  fs.symlinkSync(absTarget, dest);
}

export function stableStringify(obj: unknown): string {
  return JSON.stringify(sortKeys(obj), null, 2);
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o).sort()) {
      out[k] = sortKeys(o[k]);
    }
    return out;
  }
  return value;
}
