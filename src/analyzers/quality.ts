import fs from "fs/promises";
import path from "path";

const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next"]);
const CODE_EXTENSIONS = new Set([".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte", ".py", ".css", ".scss"]);

export async function analyzeCodeQuality(projectPath: string, lineThreshold = 300) {
  const oversizedFiles: Array<{ file: string; lines: number }> = [];
  const techDebt: Array<{ file: string; line: number; tag: string; text: string }> = [];
  let consoleLogsCount = 0;

  async function scanDir(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await scanDir(fullPath);
      } else if (CODE_EXTENSIONS.has(path.extname(entry.name))) {
        const content = await fs.readFile(fullPath, "utf-8");
        const lines = content.split("\n");
        const relPath = path.relative(projectPath, fullPath);

        if (lines.length > lineThreshold) {
          oversizedFiles.push({ file: relPath, lines: lines.length });
        }

        lines.forEach((line, idx) => {
          const match = line.match(/\b(TODO|FIXME|HACK|XXX)\b[:\s]*(.*)/i);
          if (match) {
            techDebt.push({
              file: relPath,
              line: idx + 1,
              tag: match[1].toUpperCase(),
              text: match[2].trim().slice(0, 80),
            });
          }
          if (line.includes("console.log(")) consoleLogsCount++;
        });
      }
    }
  }

  await scanDir(projectPath);
  oversizedFiles.sort((a, b) => b.lines - a.lines);

  return {
    oversizedFiles: oversizedFiles.slice(0, 20),
    techDebtCount: techDebt.length,
    techDebtSamples: techDebt.slice(0, 30),
    consoleLogsCount,
  };
}
