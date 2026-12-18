import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const IGNORED_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next"]);
const CODE_EXTENSIONS = new Set([".js", ".ts", ".jsx", ".tsx", ".env", ".json", ".py", ".php"]);

const SECURITY_PATTERNS = [
  { name: "Clé API / Token potentiel", regex: /(api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/gi },
  { name: "Usage dangereux de eval()", regex: /\beval\s*\(/g },
  { name: "Risque XSS (dangerouslySetInnerHTML)", regex: /dangerouslySetInnerHTML/g },
  { name: "Risque XSS (innerHTML)", regex: /\.innerHTML\s*=/g },
  { name: "Concaténation SQL suspecte", regex: /(SELECT|INSERT|UPDATE|DELETE).*?\$\{.*?\}/gi },
];

export async function runSecurityAudit(projectPath: string) {
  const findings: Array<{ file: string; line: number; issue: string; snippet: string }> = [];

  async function scanDir(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await scanDir(fullPath);
      } else if (CODE_EXTENSIONS.has(path.extname(entry.name)) || entry.name.startsWith(".env")) {
        try {
          const content = await fs.readFile(fullPath, "utf-8");
          const lines = content.split("\n");
          lines.forEach((line, idx) => {
            for (const rule of SECURITY_PATTERNS) {
              if (rule.regex.test(line)) {
                findings.push({
                  file: path.relative(projectPath, fullPath),
                  line: idx + 1,
                  issue: rule.name,
                  snippet: line.trim().slice(0, 100),
                });
              }
              rule.regex.lastIndex = 0; // Reset regex globale
            }
          });
        } catch {
          // Ignorer les fichiers illisibles
        }
      }
    }
  }

  await scanDir(projectPath);

  // Vérification des vulnérabilités npm (si package-lock.json existe)
  let dependencyAudit = "Non exécuté (aucun package-lock.json)";
  try {
    await fs.access(path.join(projectPath, "package-lock.json"));
    const { stdout } = await execAsync("npm audit --json", { cwd: projectPath });
    const parsed = JSON.parse(stdout);
    dependencyAudit = JSON.stringify(parsed.metadata?.vulnerabilities || parsed);
  } catch (err: any) {
    // npm audit retourne un exit code != 0 s'il trouve des failles
    if (err.stdout) {
      try {
        const parsed = JSON.parse(err.stdout);
        dependencyAudit = JSON.stringify(parsed.metadata?.vulnerabilities || "Vulnérabilités détectées");
      } catch {
        dependencyAudit = "Erreur lors de la lecture de npm audit.";
      }
    }
  }

  return {
    staticFindingsCount: findings.length,
    findings: findings.slice(0, 50),
    dependencyAudit,
  };
}
