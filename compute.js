// Cost computation & savings logic.
import { GO_MODELS, COMPARISON_MODELS } from './pricing.js';
import { aggregateTokens } from './parser.js';

const M = 1e6;

// Cost of a token bundle at a given price table (per 1 MTok).
// `prices` may omit cacheWrite (treated as 0 / free).
export function costFor(tokens, prices) {
  const inT  = tokens.inputTokens  ?? 0;
  const outT = tokens.outputTokens ?? 0;
  const crT  = tokens.cacheRead     ?? 0;
  const cwT  = tokens.cacheWrite    ?? 0;
  return (
    (inT  / M) * (prices.input      ?? 0) +
    (outT / M) * (prices.output     ?? 0) +
    (crT  / M) * (prices.cacheRead  ?? 0) +
    (cwT  / M) * (prices.cacheWrite ?? 0)
  );
}

// Build the full comparison report from parsed stats.
export function buildReport(parsed) {
  const goModels = parsed.models;
  const totals = aggregateTokens(goModels);

  // Per-Go-model breakdown with comparison costs.
  const perModel = goModels.map((m) => {
    const goPrice = GO_MODELS[m.goId] ?? null;
    const goTheoretical = goPrice ? costFor(m, goPrice) : null;
    const comparisons = COMPARISON_MODELS.map((cm) => ({
      model: cm,
      cost: costFor(m, cm),
    }));
    return {
      id: m.goId,
      fullId: m.id,
      messages: m.messages,
      tokens: {
        inputTokens: m.inputTokens,
        outputTokens: m.outputTokens,
        cacheRead: m.cacheRead,
        cacheWrite: m.cacheWrite,
      },
      reportedCost: m.cost,
      goPriceKnown: !!goPrice,
      goTheoreticalCost: goTheoretical,
      comparisons, // array of { model, cost }
    };
  });

  // Aggregate comparison costs across all Go models.
  const comparisonTotals = COMPARISON_MODELS.map((cm) => {
    const cost = costFor(totals, cm);
    return {
      model: cm,
      cost,
    };
  });

  // Go cost = sum of reported costs in stats (most accurate).
  const goCost = totals.costReported;

  // Savings vs each comparison model.
  const savings = comparisonTotals.map((c) => ({
    model: c.model,
    comparisonCost: c.cost,
    goCost,
    savingsAbs: c.cost - goCost,
    savingsPct: c.cost > 0 ? (1 - goCost / c.cost) * 100 : 0,
  }));

  // Best / worst comparison for headline.
  const sorted = [...savings].sort((a, b) => b.savingsAbs - a.savingsAbs);
  const best = sorted[0];     // biggest absolute savings
  const worst = sorted[sorted.length - 1];

  // Sanity check: reported Go total vs theoretical Go total.
  const goTheoreticalTotal = perModel
    .filter((m) => m.goTheoreticalCost != null)
    .reduce((s, m) => s + m.goTheoreticalCost, 0);
  const goReconciliation = {
    reported: goCost,
    theoretical: goTheoreticalTotal,
    diff: goCost - goTheoreticalTotal,
    diffPct: goTheoreticalTotal > 0
      ? (Math.abs(goCost - goTheoreticalTotal) / goTheoreticalTotal) * 100
      : 0,
  };

  return {
    parsed,
    totals,
    perModel,
    comparisonTotals,
    savings,
    best,
    worst,
    goReconciliation,
    unknownGoModels: perModel.filter((m) => !m.goPriceKnown).map((m) => m.id),
  };
}
