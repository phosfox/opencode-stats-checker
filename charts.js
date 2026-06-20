// Chart.js rendering helpers. Chart.js is loaded globally via CDN in index.html.
// Each render function is idempotent: it destroys a previous instance on the
// same canvas before drawing the new one.

const CHARTS = new Map(); // canvasId -> Chart instance

function destroyIfExists(canvasId) {
  if (CHARTS.has(canvasId)) {
    CHARTS.get(canvasId).destroy();
    CHARTS.delete(canvasId);
  }
}

const COLORS = {
  go:        '#22c55e', // green
  anthropic: '#d97757', // claude-ish orange
  openai:    '#10a37f', // openai green-teal
  grid:      'rgba(255,255,255,0.08)',
  text:      '#cfcfce',
  muted:     '#8a8a89',
};

function colorForVendor(vendor) {
  if (vendor === 'Anthropic') return COLORS.anthropic;
  if (vendor === 'OpenAI')    return COLORS.openai;
  return '#6b7280';
}

function baseOpts() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: COLORS.text, font: { size: 12 } },
      },
      tooltip: {
        backgroundColor: '#15151a',
        titleColor: '#fff',
        bodyColor: COLORS.text,
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label || ctx.label}: $${fmt(ctx.parsed.y ?? ctx.parsed)} `,
        },
      },
    },
    scales: {
      x: { ticks: { color: COLORS.muted }, grid: { color: COLORS.grid } },
      y: { ticks: { color: COLORS.muted }, grid: { color: COLORS.grid } },
    },
  };
}

function fmt(n) {
  if (n == null || Number.isNaN(n)) return '0.00';
  return n.toFixed(2);
}

// Bar chart: Go reported cost vs each comparison model's hypothetical cost.
export function renderComparisonChart(canvasId, report) {
  destroyIfExists(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const labels = ['OpenCode Go', ...report.comparisonTotals.map((c) => c.model.name)];
  const data   = [report.totals.costReported, ...report.comparisonTotals.map((c) => c.cost)];
  const bg     = [COLORS.go, ...report.comparisonTotals.map((c) => colorForVendor(c.model.vendor))];

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Cost (USD)',
        data,
        backgroundColor: bg,
        borderRadius: 4,
        maxBarThickness: 80,
      }],
    },
    options: {
      ...baseOpts(),
      plugins: {
        ...baseOpts().plugins,
        legend: { display: false },
      },
      scales: {
        x: { ticks: { color: COLORS.muted }, grid: { color: COLORS.grid } },
        y: {
          ticks: {
            color: COLORS.muted,
            callback: (v) => `$${v}`,
          },
          grid: { color: COLORS.grid },
          beginAtZero: true,
        },
      },
    },
  });
  CHARTS.set(canvasId, chart);
}

// Donut: distribution of reported cost across the Go models used.
export function renderGoBreakdownChart(canvasId, report) {
  destroyIfExists(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const labels = report.perModel.map((m) => m.id);
  const data   = report.perModel.map((m) => m.reportedCost);
  const palette = [
    '#22c55e', '#38bdf8', '#a78bfa', '#f59e0b',
    '#ec4899', '#14b8a6', '#f97316', '#84cc16',
    '#eab308', '#06b6d4', '#8b5cf6', '#ef4444',
  ];
  const bg = labels.map((_, i) => palette[i % palette.length]);

  const chart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: bg,
        borderColor: '#15151a',
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'right',
          labels: { color: COLORS.text, font: { size: 11 }, boxWidth: 12 },
        },
        tooltip: {
          backgroundColor: '#15151a',
          titleColor: '#fff',
          bodyColor: COLORS.text,
          callbacks: {
            label: (ctx) => {
              const total = data.reduce((s, n) => s + n, 0);
              const pct = total > 0 ? (ctx.parsed / total) * 100 : 0;
              return ` ${ctx.label}: $${fmt(ctx.parsed)} (${pct.toFixed(1)}%) `;
            },
          },
        },
      },
    },
  });
  CHARTS.set(canvasId, chart);
}

// Bar chart: per-Go-model cost broken down by token kind (input/output/cache).
export function renderTokenSplitChart(canvasId, report) {
  destroyIfExists(canvasId);
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const labels = report.perModel.map((m) => m.id);
  const M = 1e6;
  const inputCost  = report.perModel.map((m) => (m.tokens.inputTokens  / M));
  const outputCost = report.perModel.map((m) => (m.tokens.outputTokens / M));
  const cacheReadCost = report.perModel.map((m) => (m.tokens.cacheRead / M));
  const cacheWriteCost = report.perModel.map((m) => (m.tokens.cacheWrite / M));

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Input (MTok)',       data: inputCost,       backgroundColor: '#38bdf8' },
        { label: 'Output (MTok)',      data: outputCost,      backgroundColor: '#a78bfa' },
        { label: 'Cache Read (MTok)',  data: cacheReadCost,   backgroundColor: '#22c55e' },
        { label: 'Cache Write (MTok)', data: cacheWriteCost,  backgroundColor: '#f59e0b' },
      ],
    },
    options: {
      ...baseOpts(),
      scales: {
        x: { stacked: true, ticks: { color: COLORS.muted }, grid: { color: COLORS.grid } },
        y: { stacked: true, ticks: { color: COLORS.muted }, grid: { color: COLORS.grid }, beginAtZero: true },
      },
    },
  });
  CHARTS.set(canvasId, chart);
}

export function destroyAllCharts() {
  for (const id of [...CHARTS.keys()]) destroyIfExists(id);
}
