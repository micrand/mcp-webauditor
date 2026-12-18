# Web Auditor MCP Server

Serveur MCP (Model Context Protocol) conçu pour auditer et analyser des projets web existants (architecture, sécurité, qualité et dette technique).

## Installation & Démarrage

1. Installer les dépendances :
   ```bash
   npm install
   ```

2. Compiler le projet TypeScript :
   ```bash
   npm run build
   ```

3. Configurer votre client IA (ex: `claude_desktop_config.json` ou `.cursor/mcp.json`) :
   ```json
   {
     "mcpServers": {
       "web-auditor": {
         "command": "node",
         "args": ["D:/03_DEV_ENVIRONMENT/01_SERVER/web-auditor-mcp/dist/index.js"]
       }
     }
   }
   ```

## Outils exposés

- `audit_architecture` : cartographie des dossiers, comptage des fichiers et détection de la stack.
- `audit_security` : scan de secrets, failles XSS/SQL/eval et exécution de `npm audit`.
- `audit_quality` : fichiers trop longs, dette technique (`TODO`, `FIXME`, `HACK`) et `console.log`.
