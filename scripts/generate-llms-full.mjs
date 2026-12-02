// Gera llms-full.txt: versão completa (texto integral) do conteúdo do site,
// complementando o llms.txt (que só tem links + descrições curtas).
// Concatena a visão geral da empresa, o corpo de todos os posts do blog e o
// resumo de todos os cases de clientes.
//
// Uso: node scripts/generate-llms-full.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readManifest } from './rebuild-blog-index.mjs';
import { cases } from './lib/cases-data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function decodeEntities(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<\/(p|li|h2|h3|ul|ol)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

function extractArticleBody(html) {
  const m = html.match(/<article class="article-body">([\s\S]*?)<\/article>/);
  if (!m) return '';
  // Remove a caixa de CTA e o bloco de FAQ (schema já cobre o FAQ em outro lugar).
  const body = m[1]
    .replace(/<div class="article-cta-box"[\s\S]*?<\/div>\s*<\/div>/g, '')
    .replace(/<h2>Perguntas frequentes<\/h2>[\s\S]*$/, '');
  return htmlToText(body);
}

function buildBlogSection(posts) {
  const parts = posts.map((p) => {
    const html = readFileSync(path.join(ROOT, 'blog', p.slug, 'index.html'), 'utf8');
    const body = extractArticleBody(html);
    return `## ${p.title}\n\nURL: https://www.imobilmkt.com.br/blog/${p.slug}/\nData: ${p.datePublished}\nTag: ${p.tag}\n\n${body}`;
  });
  return parts.join('\n\n---\n\n');
}

function buildCasesSection(cases) {
  const parts = cases.map((c) => {
    const lines = [
      `## ${c.name}`,
      '',
      `URL: https://www.imobilmkt.com.br/cases/${c.slug}/`,
      `Segmento: ${c.segmentLabel}`,
      `Local: ${c.location}`,
      '',
      c.about,
    ];
    if (c.result) {
      lines.push('', `Resultado: ${c.result}`);
    }
    return lines.join('\n');
  });
  return parts.join('\n\n---\n\n');
}

function buildLlmsFull() {
  const llmsTxt = readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
  // Usa só a parte fixa do llms.txt (antes do bloco de blog gerado), que já
  // tem a visão geral da empresa, serviços, diferenciais e cases.
  const overview = llmsTxt.split('<!-- BLOG:START')[0].trim();

  const posts = readManifest();

  const sections = [
    overview,
    '\n\n---\n\n# Conteúdo completo do blog\n\n' + buildBlogSection(posts),
    '\n\n---\n\n# Cases de clientes (texto completo)\n\n' + buildCasesSection(cases),
  ];

  writeFileSync(path.join(ROOT, 'llms-full.txt'), sections.join('\n') + '\n', 'utf8');
}

buildLlmsFull();
console.log('OK: llms-full.txt gerado a partir de llms.txt, blog/posts.json e cases-data.mjs.');
