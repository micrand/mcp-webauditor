#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { analyzeProjectStructure } from "./analyzers/structure.js";
import { runSecurityAudit } from "./analyzers/security.js";
import { analyzeCodeQuality } from "./analyzers/quality.js";

const server = new McpServer({
  name: "web-auditor-mcp",
  version: "1.0.0",
});

// Tool 1 : Cartographie & Stack
server.tool(
  "audit_architecture",
  "Analyse la structure des dossiers, compte les fichiers par extension et détecte la stack technique (via package.json).",
  {
    projectPath: z.string().describe("Chemin absolu vers la racine du projet web à analyser"),
    maxDepth: z.number().optional().default(4).describe("Profondeur maximale de l'arborescence"),
  },
  async ({ projectPath, maxDepth }) => {
    const result = await analyzeProjectStructure(projectPath, maxDepth);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// Tool 2 : Audit de Sécurité
server.tool(
  "audit_security",
  "Scanne le projet à la recherche de secrets exposés, de failles XSS/SQL/eval courantes et lance un npm audit.",
  {
    projectPath: z.string().describe("Chemin absolu vers la racine du projet web"),
  },
  async ({ projectPath }) => {
    const result = await runSecurityAudit(projectPath);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

// Tool 3 : Qualité & Dette Technique
server.tool(
  "audit_quality",
  "Identifie les fichiers trop longs à refactoriser, la dette technique (TODO/FIXME/HACK) et les console.log résiduels.",
  {
    projectPath: z.string().describe("Chemin absolu vers la racine du projet web"),
    lineThreshold: z.number().optional().default(300).describe("Seuil de lignes pour considérer un fichier comme trop long"),
  },
  async ({ projectPath, lineThreshold }) => {
    const result = await analyzeCodeQuality(projectPath, lineThreshold);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Web Auditor MCP Server démarré sur stdio");
}

main().catch((error) => {
  console.error("Erreur fatale du serveur MCP:", error);
  process.exit(1);
});
