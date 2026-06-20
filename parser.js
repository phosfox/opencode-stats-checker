// Parser for `opencode stats` text output.
// Only models with the `opencode-go/` prefix are evaluated, per spec.

// ── value helpers ──────────────────────────────────────────────────────

// "853.4K" -> 853400, "16.9M" -> 16900000, "0" -> 0, "1.9M" -> 1900000
export function parseTokenValue(s) {
  if (s == null) return null;
  const m = String(s).trim().match(/^([\d.]+)\s*([KMB]?)$/i);
  if (!m) return null;
  const num = parseFloat(m[1]);
  if (Number.isNaN(num)) return null;
  const suffix = m[2].toUpperCase();
  if (suffix === 'K') return Math.round(num * 1e3);
  if (suffix === 'M') return Math.round(num * 1e6);
  if (suffix === 'B') return Math.round(num * 1e9);
  return Math.round(num);
}

// "$7.44" -> 7.44, "$0.0790" -> 0.079
export function parseCostValue(s) {
  if (s == null) return null;
  const m = String(s).trim().match(/^\$\s*([\d.]+)$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isNaN(n) ? null : n;
}

// ── row extraction ─────────────────────────────────────────────────────

// Matches "│ Label          value │" where label & value are separated by
// 2+ spaces. Returns { label, value } or null.
const ROW_RE = /^\s*│\s*(.+?)\s{2,}(\S(?:.*\S)?)\s*│\s*$/;

// Matches a model name row inside MODEL USAGE: "│ opencode-go/<id>  │"
const MODEL_NAME_RE = /^\s*│\s*(opencode-go\/\S+)\s*│\s*$/;

// Box-drawing line: ┌─┐ │ ├ └ ─
const BOX_LINE_RE = /^[┌┐└┘├┤─│\s]+$/;

function extractRow(line) {
  const m = line.match(ROW_RE);
  if (!m) return null;
  return { label: m[1].trim(), value: m[2].trim() };
}

// ── main parser ────────────────────────────────────────────────────────

export function parseStats(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('No input: paste the output of `opencode stats --models`.');
  }
  const lines = text.split(/\r?\n/);

  const result = {
    overview: {},
    costTokens: {},
    models: [],
    tools: [],
    unknownGoModels: [],
  };

  let section = null;
  let currentModel = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Section header rows are centered, e.g. "│        OVERVIEW         │"
    const headerMatch = line.match(/^\s*│\s*([A-Z][A-Z &']*[A-Z])\s*│\s*$/);
    if (headerMatch) {
      const name = headerMatch[1].trim();
      if (/OVERVIEW/.test(name)) section = 'overview';
      else if (/COST\s*&\s*TOKENS/.test(name)) section = 'costTokens';
      else if (/MODEL\s*USAGE/.test(name)) section = 'models';
      else if (/TOOL\s*USAGE/.test(name)) section = 'tools';
      continue;
    }

    if (BOX_LINE_RE.test(line)) continue;

    // ── MODEL USAGE section ──────────────────────────────────────────
    if (section === 'models') {
      const nameMatch = line.match(MODEL_NAME_RE);
      if (nameMatch) {
        if (currentModel) result.models.push(currentModel);
        currentModel = {
          id: nameMatch[1], // full "opencode-go/<id>"
          goId: nameMatch[1].replace(/^opencode-go\//, ''),
          messages: 0,
          inputTokens: 0,
          outputTokens: 0,
          cacheRead: 0,
          cacheWrite: 0,
          cost: 0,
        };
        continue;
      }

      if (currentModel) {
        const row = extractRow(line);
        if (row) {
          const v = row.value;
          switch (row.label) {
            case 'Messages':      currentModel.messages      = parseInt(v, 10) || 0; break;
            case 'Input Tokens':  currentModel.inputTokens  = parseTokenValue(v) ?? 0; break;
            case 'Output Tokens': currentModel.outputTokens = parseTokenValue(v) ?? 0; break;
            case 'Cache Read':    currentModel.cacheRead    = parseTokenValue(v) ?? 0; break;
            case 'Cache Write':   currentModel.cacheWrite   = parseTokenValue(v) ?? 0; break;
            case 'Cost':          currentModel.cost         = parseCostValue(v) ?? 0; break;
          }
        }
      }
      continue;
    }

    // ── TOOL USAGE section ───────────────────────────────────────────
    if (section === 'tools') {
      // "│ bash               ████ 243 (42.5%)    │"
      // "│ write              ███   37 ( 6.5%)    │"  ← note leading space in "( 6.5%)"
      const m = line.match(/^\s*│\s*(\S+)\s+\S+(?:\s+\S+)*\s+(\d+)\s*\(\s*([\d.]+)\s*%\)\s*│\s*$/);
      if (m) {
        result.tools.push({
          name: m[1],
          count: parseInt(m[2], 10),
          percent: parseFloat(m[3]),
        });
      }
      continue;
    }

    // ── OVERVIEW / COST & TOKENS ─────────────────────────────────────
    if (section === 'overview' || section === 'costTokens') {
      const row = extractRow(line);
      if (row) {
        const target = section === 'overview' ? result.overview : result.costTokens;
        // Keep raw string + a typed value where possible.
        target[row.label] = row.value;
      }
      continue;
    }
  }

  if (currentModel) result.models.push(currentModel);

  // Post-process overview / costTokens typed values for convenience.
  result.overview.sessions = parseInt(result.overview.Sessions, 10) || 0;
  result.overview.messages = parseInt(result.overview.Messages, 10) || 0;
  result.overview.days = parseInt(result.overview.Days, 10) || 0;

  result.costTokens.totalCost = parseCostValue(result.costTokens['Total Cost']);
  result.costTokens.avgCostPerDay = parseCostValue(result.costTokens['Avg Cost/Day']);
  result.costTokens.input = parseTokenValue(result.costTokens.Input);
  result.costTokens.output = parseTokenValue(result.costTokens.Output);
  result.costTokens.cacheRead = parseTokenValue(result.costTokens['Cache Read']);
  result.costTokens.cacheWrite = parseTokenValue(result.costTokens['Cache Write']);

  // Flag Go models we don't have pricing for.
  // (imported lazily to avoid a circular import; pricing has no deps anyway)
  // We do the check in compute.js instead to keep parser pure.

  if (result.models.length === 0) {
    throw new Error(
      'No `opencode-go/` models found in MODEL USAGE. Make sure you ran ' +
      '`opencode stats --models` and that the output contains a MODEL USAGE section.'
    );
  }

  return result;
}

// Aggregate token counts over all (Go) models parsed.
export function aggregateTokens(models) {
  const agg = {
    messages: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheRead: 0,
    cacheWrite: 0,
    costReported: 0,
  };
  for (const m of models) {
    agg.messages      += m.messages;
    agg.inputTokens   += m.inputTokens;
    agg.outputTokens  += m.outputTokens;
    agg.cacheRead     += m.cacheRead;
    agg.cacheWrite    += m.cacheWrite;
    agg.costReported  += m.cost;
  }
  return agg;
}
