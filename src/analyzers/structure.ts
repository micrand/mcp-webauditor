import fs from "fs/promises";
import path from "path";

const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", "coverage", "__pycache__"]);

export async function analyzeProjectStructure(projectPath: string, maxDepth = 4) {
  const tree: string[] = [];
  const extensionsCount: Record<string, number> = {};
  let totalFiles = 0;

  async function walk(dir: string, depth: number, prefix = "") {
    if (depth > maxDepth) return;
    const entries = await fs.readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()));

    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        tree.push(`${prefix}📁 ${entry.name}/`);
        await walk(fullPath, depth + 1, prefix + "  ");
      } else {
        totalFiles++;
        const ext = path.extname(entry.name) || "sans-extension";
        extensionsCount[ext] = (extensionsCount[ext] || 0) + 1;
        tree.push(`${prefix}📄 ${entry.name}`);
      }
    }
  }

  await walk(projectPath, 0);

  // Détection de la stack via package.json
  let stack: Record<string, unknown> = {};
  try {
    const pkgRaw = await fs.readFile(path.join(projectPath, "package.json"), "utf-8");
    const pkg = JSON.parse(pkgRaw);
    stack = {
      name: pkg.name,
      scripts: pkg.scripts,
      dependencies: Object.keys(pkg.dependencies || {}),
      devDependencies: Object.keys(pkg.devDependencies || {}),
    };
  } catch {
    stack = { info: "Aucun package.json détecté à la racine." };
  }

  return {
    totalFiles,
    extensionsCount,
    stack,
    architectureTree: tree.slice(0, 200).join("\n"), // Limite pour préserver le contexte LLM
  };
}
