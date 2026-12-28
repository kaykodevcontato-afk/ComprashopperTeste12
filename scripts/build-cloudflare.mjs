import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");

// Somente arquivos públicos do site entram no deploy.
// painel-cadastro.html, relatorio.html, docs, LEIA-ME, scripts e planilhas ficam fora.
// modelo.html é demonstração pública ligada na página Seja parceiro.
// src/worker.js e functions/ rodam no Cloudflare Worker e não vão em dist/.
const publicEntries = [
  "index.html",
  "parceiros.html",
  "modelo.html",
  "assets",
  "css",
  "js",
  "_headers"
];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const entry of publicEntries) {
  const source = join(root, entry);
  if (!existsSync(source)) {
    throw new Error(`Arquivo/pasta público não encontrado: ${entry}`);
  }
  cpSync(source, join(dist, entry), { recursive: true });
}

const forbidden = [
  "painel-cadastro.html",
  "relatorio.html",
  "CompraE-controle-fornecedores-v1.0.0.xlsx",
  "functions",
  "src",
  "docs",
  "scripts",
  "_routes.json"
];
for (const entry of forbidden) {
  if (existsSync(join(dist, entry))) {
    throw new Error(`Item interno entrou no deploy por engano: ${entry}`);
  }
}

console.log("Build Cloudflare pronto em dist/ (painel e arquivos internos fora do deploy; modelo público incluído).");
