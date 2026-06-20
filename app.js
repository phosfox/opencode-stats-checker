// Main app: wires UI events, runs parse + compute, renders results.
import { parseStats } from './parser.js';
import { buildReport } from './compute.js';
import { PRICING_AS_OF, COMPARISON_MODELS } from './pricing.js';
import {
  renderComparisonChart,
  renderGoBreakdownChart,
  renderTokenSplitChart,
  destroyAllCharts,
} from './charts.js';

// ── format helpers ─────────────────────────────────────────────────────

const fmtUSD = (n) => {
  if (n == null || Number.isNaN(n)) return '$0.00';
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
};
const fmtPct = (n) => {
  if (n == null || Number.isNaN(n)) return '0%';
  return `${n.toFixed(1)}%`;
};
const fmtTokens = (n) => {
  if (n == null || Number.isNaN(n)) return '0';
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
};
const fmtNum = (n) => (n == null ? '0' : n.toLocaleString('en-US'));

// ── element helpers ────────────────────────────────────────────────────

const el = (id) => document.getElementById(id);
function show(node, on) { node.classList.toggle('hidden', !on); }
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let lastReport = null;

// ── main analyze ───────────────────────────────────────────────────────

function analyze() {
  const input = el('stats-input').value;
  const errBox = el('error-box');
  show(errBox, false);

  try {
    const parsed = parseStats(input);
    const report = buildReport(parsed);
    lastReport = report;
    renderReport(report);
    show(el('results'), true);
    show(el('empty-state'), false);
    el('copy-btn').disabled = false;
  } catch (e) {
    el('error-text').textContent = e.message || String(e);
    show(errBox, true);
    show(el('results'), false);
  }
}

function clearAll() {
  el('stats-input').value = '';
  show(el('results'), false);
  show(el('error-box'), false);
  show(el('empty-state'), true);
  el('copy-btn').disabled = true;
  destroyAllCharts();
  lastReport = null;
}

// ── render ─────────────────────────────────────────────────────────────

function renderReport(report) {
  renderHeadline(report);
  renderSavingsTable(report);
  renderBreakdownTable(report);
  renderOverview(report);
  renderWarnings(report);

  // Defer chart rendering so canvases are visible first.
  requestAnimationFrame(() => {
    renderComparisonChart('chart-comparison', report);
    renderGoBreakdownChart('chart-breakdown', report);
    renderTokenSplitChart('chart-tokensplit', report);
  });
}

function renderHeadline(report) {
  const best = report.best;
  el('headline-savings').textContent = fmtUSD(best.savingsAbs);
  el('headline-pct').textContent = fmtPct(best.savingsPct) + ' gespart';
  el('headline-vs-model').textContent = `vs. ${best.model.name}`;
  el('headline-go-cost').textContent = fmtUSD(report.totals.costReported);
  el('headline-comparison-cost').textContent = fmtUSD(best.comparisonCost);

  // Sub headline: smallest savings (worst case) — fairest comparison.
  const worst = report.worst;
  el('headline-worst-vs-model').textContent = worst.model.name;
  el('headline-worst-pct').textContent = fmtPct(worst.savingsPct);
  el('headline-worst-abs').textContent = fmtUSD(worst.savingsAbs);
}

function renderSavingsTable(report) {
  const rows = report.savings.map((s) => `
    <tr>
      <td>${escapeHtml(s.model.name)}<span class="vendor">${escapeHtml(s.model.vendor)}</span></td>
      <td class="num">${fmtUSD(s.comparisonCost)}</td>
      <td class="num go-cost">${fmtUSD(s.goCost)}</td>
      <td class="num savings">${fmtUSD(s.savingsAbs)}</td>
      <td class="num savings">${fmtPct(s.savingsPct)}</td>
    </tr>
  `).join('');
  el('savings-tbody').innerHTML = rows;
}

function renderBreakdownTable(report) {
  const cmpHead = COMPARISON_MODELS.map((cm) => `
    <th class="num">${escapeHtml(cm.name)}<span class="vendor">${escapeHtml(cm.vendor)}</span></th>
  `).join('');
  el('breakdown-cmp-head').innerHTML = cmpHead;

  const rows = report.perModel.map((m) => {
    const cmp = m.comparisons.map((c) => `
      <td class="num">${fmtUSD(c.cost)}</td>
    `).join('');
    const warning = m.goPriceKnown ? '' : ' <span class="badge" title="Kein Go-Preis für dieses Modell — Vergleich wird trotzdem berechnet.">no go-price</span>';
    return `
      <tr>
        <td>${escapeHtml(m.id)}${warning}</td>
        <td class="num">${fmtNum(m.messages)}</td>
        <td class="num">${fmtTokens(m.tokens.inputTokens)}</td>
        <td class="num">${fmtTokens(m.tokens.outputTokens)}</td>
        <td class="num">${fmtTokens(m.tokens.cacheRead)}</td>
        <td class="num">${fmtTokens(m.tokens.cacheWrite)}</td>
        <td class="num go-cost">${fmtUSD(m.reportedCost)}</td>
        ${cmp}
      </tr>
    `;
  }).join('');
  el('breakdown-tbody').innerHTML = rows;
}

function renderOverview(report) {
  const o = report.parsed.overview;
  const t = report.totals;
  el('ov-sessions').textContent = fmtNum(o.sessions);
  el('ov-messages').textContent = fmtNum(o.messages);
  el('ov-days').textContent = fmtNum(o.days);
  el('ov-input').textContent = fmtTokens(t.inputTokens);
  el('ov-output').textContent = fmtTokens(t.outputTokens);
  el('ov-cache-read').textContent = fmtTokens(t.cacheRead);
  el('ov-cache-write').textContent = fmtTokens(t.cacheWrite);
  el('ov-go-cost').textContent = fmtUSD(t.costReported);
}

function renderWarnings(report) {
  const warnBox = el('warnings-box');
  const warnList = el('warnings-list');
  const warns = [];

  const r = report.goReconciliation;
  if (r.theoretical != null && r.theoretical > 0 && r.diffPct > 5) {
    warns.push(
      `Reported Go cost (${fmtUSD(r.reported)}) weicht von theoretischem Go cost ` +
      `(${fmtUSD(r.theoretical)}) um ${r.diffPct.toFixed(1)}% ab. Stats evtl. unvollständig ` +
      `oder einige genutzte Modelle fehlen in der lokalen Preistabelle.`
    );
  }

  if (report.unknownGoModels.length > 0) {
    warns.push(
      `Keine Preisdaten für: ${report.unknownGoModels.join(', ')}. ` +
      `Vergleichskosten werden dennoch aus den Tokens berechnet; die Go-Kosten-Reconciliation ` +
      `wird für diese Modelle übersprungen.`
    );
  }

  if (warns.length === 0) {
    show(warnBox, false);
    return;
  }
  warnList.innerHTML = warns.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
  show(warnBox, true);
}

// ── copy result as markdown ────────────────────────────────────────────

function copyResult() {
  if (!lastReport) return;
  const md = buildMarkdownSummary(lastReport);
  navigator.clipboard.writeText(md).then(() => {
    const btn = el('copy-btn');
    const original = btn.textContent;
    btn.textContent = 'Kopiert!';
    setTimeout(() => { btn.textContent = original; }, 1500);
  }).catch(() => {
    const btn = el('copy-btn');
    btn.textContent = 'Fehler beim Kopieren';
    setTimeout(() => { btn.textContent = 'Resultat kopieren'; }, 1500);
  });
}

function buildMarkdownSummary(r) {
  const o = r.parsed.overview;
  const lines = [];
  lines.push('# OpenCode Go Stats — Kostenvergleich');
  lines.push('');
  lines.push(`Zeitraum: ${o.days} Tage · ${o.sessions} Sessions · ${o.messages} Nachrichten`);
  lines.push(`OpenCode Go Kosten (reported): **${fmtUSD(r.totals.costReported)}**`);
  lines.push('');
  lines.push('## Vergleichsmodelle');
  lines.push('');
  lines.push('| Modell | hypothetische Kosten | Go Kosten | Ersparnis | Ersparnis % |');
  lines.push('|---|---:|---:|---:|---:|');
  for (const s of r.savings) {
    lines.push(`| ${s.model.name} | ${fmtUSD(s.comparisonCost)} | ${fmtUSD(s.goCost)} | ${fmtUSD(s.savingsAbs)} | ${fmtPct(s.savingsPct)} |`);
  }
  lines.push('');
  lines.push('## Go-Modell-Aufschlüsselung');
  lines.push('');
  const cmpHead = COMPARISON_MODELS.map((c) => ` ${c.name} `).join(' | ');
  const cmpSep  = COMPARISON_MODELS.map(() => '---:').join(' | ');
  lines.push(`| Modell | Msgs | In | Out | Cache R | Cache W | Go cost | ${cmpHead} |`);
  lines.push(`|---|---:|---:|---:|---:|---:|---:| ${cmpSep} |`);
  for (const m of r.perModel) {
    const cmp = m.comparisons.map((c) => fmtUSD(c.cost)).join(' | ');
    lines.push(
      `| ${m.id} | ${m.messages} | ${fmtTokens(m.tokens.inputTokens)} | ${fmtTokens(m.tokens.outputTokens)} | ` +
      `${fmtTokens(m.tokens.cacheRead)} | ${fmtTokens(m.tokens.cacheWrite)} | ${fmtUSD(m.reportedCost)} | ${cmp} |`
    );
  }
  lines.push('');
  lines.push(`_Preise Stand ${PRICING_AS_OF}. Vergleichspreise: ${COMPARISON_MODELS.map((c) => c.name).join(', ')}._`);
  lines.push(`_Erzeugt mit opencode-stats-checker._`);
  return lines.join('\n');
}

// ── sample data loader ─────────────────────────────────────────────────

const SAMPLE = `┌────────────────────────────────────────────────────────┐
│                       OVERVIEW                         │
├────────────────────────────────────────────────────────┤
│Sessions                                             10 │
│Messages                                            457 │
│Days                                                 31 │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                    COST & TOKENS                       │
├────────────────────────────────────────────────────────┤
│Total Cost                                        $7.44 │
│Avg Cost/Day                                      $0.24 │
│Avg Tokens/Session                                 1.9M │
│Median Tokens/Session                            182.3K │
│Input                                            853.4K │
│Output                                           144.9K │
│Cache Read                                        16.9M │
│Cache Write                                      862.3K │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                      MODEL USAGE                       │
├────────────────────────────────────────────────────────┤
│ opencode-go/deepseek-v4-flash                          │
│  Messages                                          185 │
│  Input Tokens                                   291.4K │
│  Output Tokens                                   58.7K │
│  Cache Read                                       7.8M │
│  Cache Write                                         0 │
│  Cost                                          $0.0790 │
├────────────────────────────────────────────────────────┤
│ opencode-go/glm-5.2                                    │
│  Messages                                          126 │
│  Input Tokens                                   561.5K │
│  Output Tokens                                   53.8K │
│  Cache Read                                       5.6M │
│  Cache Write                                         0 │
│  Cost                                          $2.4860 │
├────────────────────────────────────────────────────────┤
│ opencode-go/qwen3.7-max                                │
│  Messages                                           89 │
│  Input Tokens                                      516 │
│  Output Tokens                                   56.1K │
│  Cache Read                                       3.5M │
│  Cache Write                                    862.3K │
│  Cost                                          $4.8782 │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                      TOOL USAGE                        │
├────────────────────────────────────────────────────────┤
│ bash               ████████████████████ 243 (42.5%)    │
│ read               ██████████           131 (22.9%)    │
│ edit               ███████               93 (16.3%)    │
│ write              ███                   37 ( 6.5%)    │
│ glob               █                     24 ( 4.2%)    │
│ todowrite          █                     16 ( 2.8%)    │
│ webfetch           █                     10 ( 1.7%)    │
│ question           █                      9 ( 1.6%)    │
│ grep               █                      8 ( 1.4%)    │
│ task               █                      1 ( 0.2%)    │
└────────────────────────────────────────────────────────┘`;

function loadSample() {
  el('stats-input').value = SAMPLE;
  analyze();
}

// ── init ───────────────────────────────────────────────────────────────

function init() {
  el('analyze-btn').addEventListener('click', analyze);
  el('clear-btn').addEventListener('click', clearAll);
  el('sample-btn').addEventListener('click', loadSample);
  el('empty-sample-btn').addEventListener('click', loadSample);
  el('copy-btn').addEventListener('click', copyResult);

  // Cmd/Ctrl+Enter to analyze.
  el('stats-input').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      analyze();
    }
  });

  el('pricing-as-of').textContent = PRICING_AS_OF;
}

document.addEventListener('DOMContentLoaded', init);
