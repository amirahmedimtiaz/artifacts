/* ==========================================================================
   235 Years of Technological Booms & Busts (1790–2026)
   Interactive Monograph Application Logic
   ========================================================================== */

(function () {
  'use strict';

  const STATE = {
    data: null,
    companiesById: new Map(),
    matrixById: new Map(),
    erasById: new Map(),
    crossEraById: new Map(),
    theme: 'light',
    gdpMode: 'capex',
    includeSmallEcon: false,
    crossEraSortKey: 'era_id',
    crossEraSortDir: 'asc',
    matrixY: 'shareholder_return_score',
    matrixEra: 'all',
    ddEra: 'all',
    ddArch: 'all',
    activeEraId: 'era_1',
    ledgerSearch: '',
    ledgerEra: 'all',
    ledgerArch: 'all',
    ledgerOutcome: 'all',
    ledgerFounder: 'all',
    ledgerSortKey: 'peak_market_cap_pct_gdp',
    ledgerSortDir: 'desc',
    activeMechIdx: 0,
    archiveView: 'photos',
    archiveEra: 'all',
    archiveSearch: '',
    activeDossierId: null,
    dossierChartMode: 'usd',
    dossierRangeMode: 'window'
  };

  const ERA_SHORT_NAMES = {
    era_1: 'Railways',
    era_2: 'Electrification',
    era_3: 'Automobiles',
    era_4: 'Radio & Jets',
    era_5: 'Chips & PCs',
    era_6: 'Dot-Com',
    era_7: 'Mobile & EV',
    era_8: 'GenAI'
  };

  const ARCHETYPE_ORDER = [
    'Visionary Compounders',
    'Picks-and-Shovels & Ecosystem Consolidators',
    'Right Tech, Wrong Timing / Capital Structure',
    'Hype, Leverage & Fraud Busts'
  ];

  const SMALL_ECON_IDS = new Set(['nokia', 'tsmc']);

  const MATRIX_CALLOUT_IDS = new Set([
    'nvidia', 'apple', 'amazon', 'microsoft', 'tsmc', 'att_bell',
    'gm', 'ibm', 'cisco', 'great_northern', 'tesla_inc', 'openai',
    'nokia', 'nikola_tesla', 'worldcom', 'wework', 'ftx', 'solyndra',
    'george_hudson', 'insull_utilities', 'kodak', 'blackberry', 'dec'
  ]);

  /* ------------------------------------------------------------------------
     Utility & Formatting Helpers (Zero NaN / Zero undefined)
     ------------------------------------------------------------------------ */
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeStr(val, fallback = '—') {
    if (val === null || val === undefined) return fallback;
    const s = String(val).trim();
    return s.length ? s : fallback;
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function fmtPct(v, decimals = 2) {
    if (!isFiniteNum(v)) return '—';
    if (Math.abs(v) >= 10) return `${v.toFixed(1)}%`;
    if (Math.abs(v) < 0.01 && v !== 0) return `${v.toFixed(4)}%`;
    return `${v.toFixed(decimals)}%`;
  }

  function fmtDrawdown(v) {
    if (!isFiniteNum(v)) return '—';
    return `${v.toFixed(Math.abs(v % 1) > 0.01 ? 1 : 0)}%`;
  }

  function fmtUsdBn(v) {
    if (!isFiniteNum(v)) return '—';
    if (v >= 1000) return `$${(v / 1000).toFixed(2)}T`;
    if (v >= 100) return `$${Math.round(v).toLocaleString()}B`;
    return `$${v.toFixed(2)}B`;
  }

  function fmtUsdMn(v) {
    if (!isFiniteNum(v)) return '—';
    if (v >= 1000000) return `$${(v / 1000000).toFixed(2)}T`;
    if (v >= 1000) return `$${(v / 1000).toFixed(1)}B`;
    return `$${v.toLocaleString(undefined, { maximumFractionDigits: 1 })}M`;
  }

  function getPalette() {
    const dark = STATE.theme === 'dark';
    return {
      paperBg: dark ? '#1C1B18' : '#FFFFFF',
      plotBg: dark ? '#1C1B18' : '#FFFFFF',
      subPlotBg: dark ? '#131311' : '#FAF7F2',
      ink: dark ? '#F3EFE7' : '#141413',
      muted: dark ? '#A39D92' : '#5A5750',
      grid: dark ? '#2E2B26' : '#ECE6DC',
      zeroLine: dark ? '#4A453E' : '#C8BFB2',
      emerald: dark ? '#2DD4BF' : '#0F766E',
      indigo: dark ? '#818CF8' : '#3730A3',
      amber: dark ? '#F59E0B' : '#B45309',
      crimson: dark ? '#F87171' : '#B91C1C',
      slate: dark ? '#9CA3AF' : '#6B7280'
    };
  }

  function archetypeColor(archetype) {
    const p = getPalette();
    switch (archetype) {
      case 'Visionary Compounders': return p.emerald;
      case 'Picks-and-Shovels & Ecosystem Consolidators': return p.indigo;
      case 'Right Tech, Wrong Timing / Capital Structure': return p.amber;
      case 'Hype, Leverage & Fraud Busts': return p.crimson;
      default: return p.slate;
    }
  }

  function archetypeBadgeClass(archetype) {
    switch (archetype) {
      case 'Visionary Compounders': return 'badge-emerald';
      case 'Picks-and-Shovels & Ecosystem Consolidators': return 'badge-indigo';
      case 'Right Tech, Wrong Timing / Capital Structure': return 'badge-amber';
      case 'Hype, Leverage & Fraud Busts': return 'badge-crimson';
      default: return 'badge-neutral';
    }
  }

  function archetypeShort(archetype) {
    switch (archetype) {
      case 'Visionary Compounders': return 'Visionary Compounder';
      case 'Picks-and-Shovels & Ecosystem Consolidators': return 'Picks & Shovels';
      case 'Right Tech, Wrong Timing / Capital Structure': return 'Right Tech / Wrong Capital';
      case 'Hype, Leverage & Fraud Busts': return 'Hype / Leverage / Fraud';
      default: return safeStr(archetype);
    }
  }

  function outcomeBadgeClass(outcome) {
    if (!outcome) return 'badge-neutral';
    if (outcome.includes('Leader')) return 'badge-emerald';
    if (outcome.includes('Survivor')) return 'badge-indigo';
    if (outcome.includes('Pioneer')) return 'badge-amber';
    return 'badge-crimson';
  }

  function drawdownClass(dd) {
    if (!isFiniteNum(dd)) return '';
    if (dd <= -80) return 'neg-dd';
    if (dd <= -50) return 'mid-dd';
    return 'mild-dd';
  }

  const PP_PILLARS = [
    { key: 'household_breadth', label: 'Household Breadth', shortLabel: 'Breadth', colorKey: 'emerald' },
    { key: 'leverage_and_access', label: 'Leverage & Access', shortLabel: 'Leverage & Access', colorKey: 'amber' },
    { key: 'cultural_media_mania', label: 'Media Mania', shortLabel: 'Media Mania', colorKey: 'indigo' },
    { key: 'direct_retail_funding_exposure', label: 'Direct Retail Funding', shortLabel: 'Direct Retail Funding', colorKey: 'crimson' }
  ];

  function ppTierBadgeClass(tier, score) {
    const t = String(tier || '').toLowerCase();
    if (t.includes('extreme') || (isFiniteNum(score) && score >= 85)) return 'badge-crimson';
    if (t.includes('broad') || t.includes('indirect')) return 'badge-indigo';
    if (t.includes('high') || t.includes('leveraged')) return 'badge-amber';
    if (t.includes('moderate')) return 'badge-emerald';
    return 'badge-neutral';
  }

  function ppTierColor(tier, score) {
    const p = getPalette();
    const t = String(tier || '').toLowerCase();
    if (t.includes('extreme') || (isFiniteNum(score) && score >= 85)) return p.crimson;
    if (t.includes('broad') || t.includes('indirect')) return p.indigo;
    if (t.includes('high') || t.includes('leveraged')) return p.amber;
    if (t.includes('moderate')) return p.emerald;
    return p.slate;
  }

  function parseFinancialWindow(winStr) {
    if (!winStr || typeof winStr !== 'string') return null;
    const parts = winStr.split(/[-–]/).map((s) => Number(s.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return [parts[0], parts[1]];
    }
    return null;
  }

  function dataBasisBadge(basis) {
    switch (basis) {
      case 'audited_filing': return { cls: 'basis-audited', label: 'Audited' };
      case 'historical_archive': return { cls: 'basis-archive', label: 'Archive' };
      case 'estimate': return { cls: 'basis-estimate', label: 'Estimate' };
      case 'bankrupt_or_liquidated': return { cls: 'basis-bankrupt', label: 'Bankrupt' };
      default: return { cls: 'basis-archive', label: safeStr(basis, 'Archive') };
    }
  }

  function plotlyConfig() {
    return {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d']
    };
  }

  /* Gentle Wikimedia image retry helper in case of 429 burst */
  window.__handleImgError = function (imgEl) {
    const retries = Number(imgEl.dataset.retries || '0');
    if (retries < 2) {
      imgEl.dataset.retries = String(retries + 1);
      const baseSrc = imgEl.dataset.origSrc || imgEl.src;
      imgEl.dataset.origSrc = baseSrc;
      setTimeout(() => {
        const sep = baseSrc.includes('?') ? '&' : '?';
        imgEl.src = `${baseSrc}${sep}retry=${retries + 1}`;
      }, 900 * (retries + 1));
    }
  };

  /* ------------------------------------------------------------------------
     Bootstrap & Data Hydration
     ------------------------------------------------------------------------ */
  async function init() {
    initTheme();
    try {
      const resp = await fetch('data/synthesis.json');
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading data/synthesis.json`);
      STATE.data = await resp.json();
    } catch (err) {
      document.getElementById('hero-subheadline').textContent =
        `Unable to load synthesis.json: ${err.message}`;
      console.error(err);
      return;
    }

    indexData(STATE.data);
    populateFilterOptions();
    renderMastheadAndThesis();
    renderCrossEraTable();
    renderMacroGdpChart();
    renderPublicParticipationSection();
    renderMatrixLegend();
    renderOptimismMatrixChart();
    renderArchetypeCards();
    renderDrawdownChart();
    renderEraTabs();
    renderEraPanel(STATE.activeEraId);
    renderLedgerTable();
    renderMechanismsNav();
    renderMechanismDetail(STATE.activeMechIdx);
    renderArchiveEraPills();
    renderArchiveContent();
    renderFooterMethodology();
    bindGlobalEvents();
  }

  function indexData(data) {
    (data.cross_era_gdp_comparison || []).forEach((row) => {
      STATE.crossEraById.set(row.era_id, row);
    });
    (data.founder_optimism_matrix || []).forEach((m) => {
      STATE.matrixById.set(m.company_id, m);
    });
    (data.normalized_eras || []).forEach((era) => {
      STATE.erasById.set(era.id, era);
      (era.companies || []).forEach((c) => {
        STATE.companiesById.set(c.id, { ...c, era_name: era.name, era_period: era.period });
      });
    });
  }

  function initTheme() {
    const saved = localStorage.getItem('tech-booms-theme');
    if (saved === 'dark' || saved === 'light') {
      STATE.theme = saved;
    }
    applyThemeDom();
  }

  function applyThemeDom() {
    document.documentElement.setAttribute('data-theme', STATE.theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.querySelector('.theme-icon').textContent = STATE.theme === 'dark' ? '☀' : '☾';
      btn.querySelector('.theme-label').textContent = STATE.theme === 'dark' ? 'Light' : 'Dark';
    }
  }

  function toggleTheme() {
    STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('tech-booms-theme', STATE.theme);
    applyThemeDom();
    if (!STATE.data) return;
    renderMacroGdpChart();
    renderPublicParticipationSection();
    renderMatrixLegend();
    renderOptimismMatrixChart();
    renderArchetypeCards();
    renderDrawdownChart();
    renderEraPublicParticipationCard(STATE.erasById.get(STATE.activeEraId));
    renderEraTimeseriesChart(STATE.erasById.get(STATE.activeEraId));
    if (STATE.activeDossierId) {
      renderDossierCompanyChart(STATE.companiesById.get(STATE.activeDossierId));
    }
  }

  /* ------------------------------------------------------------------------
     Section 1: Masthead & Executive Verdict
     ------------------------------------------------------------------------ */
  function renderMastheadAndThesis() {
    const { metadata, executive_thesis: thesis } = STATE.data;
    const stats = thesis.headline_stats || {};

    document.getElementById('audit-badge').textContent =
      `Source-Verified · Audit Date ${safeStr(metadata.as_of_date)}`;
    document.getElementById('hero-headline').textContent = safeStr(thesis.headline);
    document.getElementById('hero-subheadline').textContent = safeStr(thesis.subheadline);

    document.getElementById('kpi-booms').textContent = `${metadata.total_eras} Booms`;
    document.getElementById('kpi-companies').textContent = `${metadata.total_companies} Companies`;
    document.getElementById('kpi-snapshots').textContent = `${metadata.total_financial_history_rows} Snapshots`;
    document.getElementById('kpi-optimism-split').textContent =
      `${stats.high_optimism_tech_vindicated_pct}% / ${stats.high_optimism_severe_loss_pct}%`;
    document.getElementById('kpi-incumbents').textContent = '100% Disrupted';

    const proseEl = document.getElementById('executive-thesis-body');
    const parasHtml = (thesis.paragraphs || [])
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
    proseEl.innerHTML = `<h3>Executive Thesis</h3>${parasHtml}`;

    document.getElementById('verdict-summary-text').textContent =
      safeStr(thesis.founder_optimism_verdict_summary);

    const benchList = document.getElementById('gdp-benchmarks-list');
    const items = [
      {
        label: 'All-Time Peak Capex (% GDP)',
        val: `${stats.all_time_peak_capex_pct_gdp?.pct_gdp ?? 6.7}% (${safeStr(stats.all_time_peak_capex_pct_gdp?.era)})`
      },
      {
        label: '2026 Big-4 AI Capex (% US GDP)',
        val: safeStr(stats.era_8_ai_2026_capex_pct_gdp?.pct_gdp_range, '2.18%–2.27%')
      },
      {
        label: 'Highest US Single Company',
        val: `${stats.highest_us_single_company_pct_gdp?.pct_gdp ?? 17.49}% · NVIDIA ($5.78T)`
      },
      {
        label: 'Highest Small-Economy Peak',
        val: `194.4% · Nokia (Finland) · TSMC 128.7%`
      }
    ];
    benchList.innerHTML = items
      .map((it) => `<li><span class="cm-label">${escapeHtml(it.label)}</span><span class="cm-val">${escapeHtml(it.val)}</span></li>`)
      .join('');

    document.getElementById('valley-count').textContent =
      String(stats.winners_surviving_60pct_crash_count ?? 12);
  }

  /* ------------------------------------------------------------------------
     Section 2: Macro GDP Scale Across 235 Years (Chart #1 + Cross-Era Table)
     ------------------------------------------------------------------------ */
  function renderMacroGdpChart() {
    const p = getPalette();
    const eras = STATE.data.cross_era_gdp_comparison || [];
    const subtitleEl = document.getElementById('gdp-chart-subtitle');
    const footnoteEl = document.getElementById('gdp-chart-footnote');
    const smallEconWrap = document.getElementById('small-econ-wrapper');

    const chartDiv = document.getElementById('chart-macro-gdp');

    if (STATE.gdpMode === 'capex' || STATE.gdpMode === 'sector_mktcap') {
      smallEconWrap.classList.add('hidden');
      const isCapex = STATE.gdpMode === 'capex';
      subtitleEl.textContent = isCapex
        ? 'Peak annual boom capital expenditure as a share of home-country nominal GDP across all 8 technological revolutions.'
        : 'Peak combined sector market capitalization as a share of home-country nominal GDP across all 8 technological revolutions.';
      footnoteEl.textContent = isCapex
        ? '1847 UK Railway Mania (~6.7% of UK GDP) remains the all-time capital-intensity record; 2026 Big-4 AI hyperscaler guidance (2.18%–2.27% of US GDP, midpoint 2.23%) is the largest US buildout since Gilded Age railroads.'
        : 'Era 8 Generative AI (~68% of US GDP including hyperscalers + NVIDIA) and Era 6 Dot-Com/Telecom (~65% of US GDP at March 2000 NASDAQ peak) mark the highest equity-market concentrations relative to GDP in 236 years.';

      const xLabels = eras.map((e) => `${ERA_SHORT_NAMES[e.era_id] || e.era_name}<br>(${e.peak_year})`);
      const yVals = eras.map((e) => isCapex ? e.peak_boom_capex_pct_gdp : e.peak_sector_mktcap_pct_gdp);
      const colors = eras.map((e) => {
        if (e.era_id === 'era_8') return p.indigo;
        if (isCapex && e.era_id === 'era_1') return p.amber;
        if (!isCapex && e.era_id === 'era_6') return p.amber;
        return p.emerald;
      });
      const hoverTexts = eras.map((e) => {
        const note = isCapex ? e.capex_note : e.sector_mktcap_note;
        return (
          `<b>${escapeHtml(e.era_name)} (${e.period})</b><br>` +
          `Peak Year: ${e.peak_year} · ${escapeHtml(e.country)}<br>` +
          `${isCapex ? 'Peak Boom Capex' : 'Peak Sector Mkt Cap'}: <b>${isCapex ? e.peak_boom_capex_pct_gdp : e.peak_sector_mktcap_pct_gdp}% of GDP</b><br>` +
          `GDP Denominator: ${escapeHtml(e.country_gdp_note)}<br>` +
          `<span style="color:#ccc">${escapeHtml(note)}</span>`
        );
      });

      const trace = {
        type: 'bar',
        x: xLabels,
        y: yVals,
        text: yVals.map((v) => `${v}%`),
        textposition: 'outside',
        textfont: { family: 'JetBrains Mono, monospace', size: 12, color: p.ink },
        marker: { color: colors, line: { width: 0 } },
        hovertemplate: '%{customdata}<extra></extra>',
        customdata: hoverTexts
      };

      const layout = {
        paper_bgcolor: p.paperBg,
        plot_bgcolor: p.plotBg,
        font: { family: 'Inter, sans-serif', color: p.ink, size: 12 },
        margin: { t: 28, r: 24, b: 64, l: 58 },
        xaxis: {
          tickfont: { size: 11, color: p.muted },
          gridcolor: 'transparent',
          linecolor: p.zeroLine
        },
        yaxis: {
          title: { text: isCapex ? 'Peak Annual Capex (% of GDP)' : 'Peak Sector Market Cap (% of GDP)', font: { size: 12, color: p.muted } },
          ticksuffix: '%',
          gridcolor: p.grid,
          zerolinecolor: p.zeroLine,
          range: [0, isCapex ? 7.9 : 80]
        },
        hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
      };

      Plotly.newPlot(chartDiv, [trace], layout, plotlyConfig());
    } else if (STATE.gdpMode === 'public_participation') {
      smallEconWrap.classList.add('hidden');
      subtitleEl.textContent =
        'Public Participation Score (0–100) decomposed into four 25-point pillars: Household Breadth, Leverage & Access, Media Mania, and Direct Retail Funding Exposure.';
      footnoteEl.textContent =
        'Click any stacked bar to jump to that Era’s Deep Dive. Notice how 2000 Dot-Com (88) and 2021 Mobile/EV (92) combined broad retail access with heavy direct retail funding (20–22/25), whereas 2026 GenAI (78) pairs record indirect household breadth (24/25) with unusually low direct retail capex funding (10/25).';

      const xLabels = eras.map((e) => `${ERA_SHORT_NAMES[e.era_id] || e.era_name}<br>(${e.peak_year})`);

      const traces = PP_PILLARS.map((pillar) => {
        const yVals = eras.map((e) => e.public_participation_breakdown?.[pillar.key] ?? 0);
        const customdata = eras.map((e) => {
          const b = e.public_participation_breakdown || {};
          return {
            eraId: e.era_id,
            hover: (
              `<b>${escapeHtml(e.era_name)} (${e.peak_year})</b><br>` +
              `Total Score: <b>${e.public_participation_score} / 100</b> · ${escapeHtml(e.public_participation_tier)}<br>` +
              `${escapeHtml(pillar.label)}: <b>${b[pillar.key] ?? 0} / 25</b><br>` +
              `Breakdown: Breadth ${b.household_breadth ?? 0} · Leverage ${b.leverage_and_access ?? 0} · Media ${b.cultural_media_mania ?? 0} · Direct Funding ${b.direct_retail_funding_exposure ?? 0}<br>` +
              `Household Ownership: <span style="color:#ccc">${escapeHtml(safeStr(e.household_equity_ownership_note))}</span><br>` +
              `<i>Click bar to open Era Deep Dive</i>`
            )
          };
        });
        return {
          name: pillar.label,
          type: 'bar',
          x: xLabels,
          y: yVals,
          marker: { color: p[pillar.colorKey], line: { width: 0 } },
          customdata,
          hovertemplate: '%{customdata.hover}<extra></extra>'
        };
      });

      // Total score labels cleanly placed above each stacked bar
      traces.push({
        type: 'scatter',
        mode: 'text',
        x: xLabels,
        y: eras.map((e) => (e.public_participation_score ?? 0) + 3.2),
        text: eras.map((e) => `<b>${e.public_participation_score ?? 0}</b>`),
        textfont: { family: 'JetBrains Mono, monospace', size: 12, color: p.ink },
        showlegend: false,
        hoverinfo: 'skip'
      });

      const layout = {
        barmode: 'stack',
        paper_bgcolor: p.paperBg,
        plot_bgcolor: p.plotBg,
        font: { family: 'Inter, sans-serif', color: p.ink, size: 12 },
        margin: { t: 42, r: 24, b: 64, l: 58 },
        legend: {
          orientation: 'h',
          y: 1.13,
          x: 0,
          font: { size: 11.5, color: p.ink }
        },
        xaxis: {
          tickfont: { size: 11, color: p.muted },
          gridcolor: 'transparent',
          linecolor: p.zeroLine
        },
        yaxis: {
          title: { text: 'Public Participation Score (0–100)', font: { size: 12, color: p.muted } },
          range: [0, 108],
          dtick: 20,
          gridcolor: p.grid,
          zerolinecolor: p.zeroLine
        },
        hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
      };

      Plotly.newPlot(chartDiv, traces, layout, plotlyConfig()).then(() => {
        chartDiv.removeAllListeners && chartDiv.removeAllListeners('plotly_click');
        chartDiv.on('plotly_click', (ev) => {
          const cd = ev?.points?.[0]?.customdata;
          if (cd && cd.eraId) {
            selectEra(cd.eraId);
            document.getElementById('era-explorer').scrollIntoView({ behavior: 'smooth' });
          }
        });
      });
    } else {
      smallEconWrap.classList.remove('hidden');
      subtitleEl.textContent = STATE.includeSmallEcon
        ? 'Largest single-company peak market valuations as % of home-country nominal GDP—including small-economy global export champions Nokia (Finland, 194.4%) and TSMC (Taiwan, 128.7%).'
        : 'Largest single-company peak market valuations as % of home-country nominal GDP across major continental economies (small-economy champions Nokia & TSMC excluded for clean scale).';
      footnoteEl.textContent = 'Click any company bar to open its full Dossier. Toggle the checkbox above to compare continental giants (NVIDIA 17.49%, Apple 12.68%, Cisco 5.41%, AT&T 4.02%, IBM 3.54%, GE 2.73%) against small-economy export champions.';

      let rows = (STATE.data.founder_optimism_matrix || [])
        .filter((c) => isFiniteNum(c.peak_market_cap_pct_gdp));
      if (!STATE.includeSmallEcon) {
        rows = rows.filter((c) => !SMALL_ECON_IDS.has(c.company_id));
      }
      rows.sort((a, b) => b.peak_market_cap_pct_gdp - a.peak_market_cap_pct_gdp);
      const topRows = rows.slice(0, 16).reverse();

      const yLabels = topRows.map((c) => {
        const shortName = c.name.length > 34 ? c.name.slice(0, 32) + '…' : c.name;
        return `${shortName} (${c.peak_market_cap_year})`;
      });
      const xVals = topRows.map((c) => c.peak_market_cap_pct_gdp);
      const barColors = topRows.map((c) => archetypeColor(c.archetype));

      const hoverTexts = topRows.map((c) => (
        `<b>${escapeHtml(c.name)}</b> (${escapeHtml(c.country)}, ${c.peak_market_cap_year})<br>` +
        `Era: ${escapeHtml(c.era_name)}<br>` +
        `Peak Market Cap: <b>${fmtUsdMn(c.peak_market_cap_usd_mn)}</b> (${fmtPct(c.peak_market_cap_pct_gdp, 2)} of home GDP)<br>` +
        `Archetype: ${escapeHtml(c.archetype)}<br>` +
        `<i>Click bar to open Company Dossier</i>`
      ));

      const maxX = Math.max(...xVals, 10);

      const trace = {
        type: 'bar',
        orientation: 'h',
        y: yLabels,
        x: xVals,
        text: xVals.map((v) => `${v >= 10 ? v.toFixed(1) : v.toFixed(2)}%`),
        textposition: 'outside',
        textfont: { family: 'JetBrains Mono, monospace', size: 11, color: p.ink },
        marker: { color: barColors },
        hovertemplate: '%{customdata.hover}<extra></extra>',
        customdata: topRows.map((c, idx) => ({ id: c.company_id, hover: hoverTexts[idx] }))
      };

      const layout = {
        paper_bgcolor: p.paperBg,
        plot_bgcolor: p.plotBg,
        font: { family: 'Inter, sans-serif', color: p.ink, size: 12 },
        margin: { t: 16, r: 72, b: 48, l: 255 },
        xaxis: {
          title: { text: 'Peak Market Cap (% of Home Country Nominal GDP)', font: { size: 12, color: p.muted } },
          ticksuffix: '%',
          gridcolor: p.grid,
          zerolinecolor: p.zeroLine,
          range: [0, maxX * 1.18]
        },
        yaxis: {
          tickfont: { size: 11, color: p.ink },
          automargin: true
        },
        hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
      };

      Plotly.newPlot(chartDiv, [trace], layout, plotlyConfig()).then(() => {
        chartDiv.removeAllListeners && chartDiv.removeAllListeners('plotly_click');
        chartDiv.on('plotly_click', (ev) => {
          const cd = ev?.points?.[0]?.customdata;
          if (cd && cd.id) openDossier(cd.id);
        });
      });
    }
  }

  function renderCrossEraTable() {
    const tbody = document.getElementById('cross-era-tbody');
    const rows = [...(STATE.data.cross_era_gdp_comparison || [])];

    const key = STATE.crossEraSortKey;
    const dir = STATE.crossEraSortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const va = a[key];
      const vb = b[key];
      const aNull = va === null || va === undefined;
      const bNull = vb === null || vb === undefined;
      if (aNull && bNull) return 0;
      if (aNull) return 1;
      if (bNull) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });

    document.querySelectorAll('#cross-era-table th.sortable').forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (!ind) return;
      if (th.dataset.crossSort === key) {
        ind.textContent = dir === 1 ? '▲' : '▼';
      } else {
        ind.textContent = '';
      }
    });

    tbody.innerHTML = rows.map((r) => {
      const score = r.public_participation_score;
      const tier = safeStr(r.public_participation_tier, '—');
      const tierCls = ppTierBadgeClass(tier, score);
      return `
        <tr class="era-jump-row" data-era-jump="${escapeHtml(r.era_id)}" title="Jump to ${escapeHtml(r.era_name)} Deep Dive">
          <td>
            <span class="company-cell-name">${escapeHtml(r.era_name)}</span>
            <span class="company-cell-sub">${escapeHtml(r.period)} · ${escapeHtml(r.country)}</span>
          </td>
          <td class="mono">${escapeHtml(r.peak_year)}</td>
          <td>${fmtUsdBn(r.country_gdp_at_peak_usd_bn)}</td>
          <td class="num">${fmtPct(r.peak_boom_capex_pct_gdp, 2)}</td>
          <td class="num">${fmtPct(r.peak_sector_mktcap_pct_gdp, 1)}</td>
          <td>
            <span class="company-cell-name">${escapeHtml(r.largest_company_name)}</span>
            <span class="company-cell-sub mono">${fmtPct(r.largest_company_mktcap_pct_gdp, 2)} of GDP</span>
          </td>
          <td>
            <div class="pp-table-cell">
              <span class="pp-score-line"><span class="pp-score-num">${isFiniteNum(score) ? score : '—'}</span><span class="pp-score-denom">/ 100</span></span>
              <span class="badge ${tierCls}">${escapeHtml(tier)}</span>
            </div>
          </td>
          <td class="num ${drawdownClass(r.boom_drawdown_pct)}">${fmtDrawdown(r.boom_drawdown_pct)}</td>
          <td class="num">${isFiniteNum(r.recovery_years) ? `${r.recovery_years} yrs` : 'Ongoing'}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.era-jump-row').forEach((tr) => {
      tr.style.cursor = 'pointer';
      tr.addEventListener('click', () => {
        const eraId = tr.dataset.eraJump;
        selectEra(eraId);
        document.getElementById('era-explorer').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Subsection 2B: Public Participation & Retail Mania Index + Scatter Chart
     ------------------------------------------------------------------------ */
  function renderPublicParticipationSection() {
    const analysis = STATE.data.public_participation_analysis || {};
    const p = getPalette();

    const insightEl = document.getElementById('pp-headline-insight');
    if (insightEl) {
      const paras = safeStr(analysis.headline_insight, '')
        .split(/\n\n+/)
        .map((t) => t.trim())
        .filter(Boolean);
      insightEl.innerHTML = paras.map((txt) => `<p>${escapeHtml(txt)}</p>`).join('');
    }

    const badgesEl = document.getElementById('pp-pillar-badges');
    if (badgesEl) {
      const defs = analysis.pillar_definitions || [];
      const pillarColorMap = {};
      PP_PILLARS.forEach((pl) => { pillarColorMap[pl.key] = p[pl.colorKey]; });
      badgesEl.innerHTML = defs.map((d) => {
        const accent = pillarColorMap[d.key] || p.indigo;
        return `
          <div class="pp-pillar-badge" style="border-left-color:${accent}">
            <div class="pp-pillar-head">
              <span class="pp-pillar-name">${escapeHtml(d.label)}</span>
              <span class="pp-pillar-pts">0–${d.max_score ?? 25} pts</span>
            </div>
            <p class="pp-pillar-desc">${escapeHtml(d.description)}</p>
          </div>
        `;
      }).join('');
    }

    const methEl = document.getElementById('pp-methodology-text');
    if (methEl) methEl.textContent = safeStr(analysis.methodology, '');

    const srcEl = document.getElementById('pp-sources-list');
    if (srcEl) {
      srcEl.innerHTML = (analysis.sources || [])
        .map((s) => `<li>${escapeHtml(s)}</li>`)
        .join('');
    }

    renderPublicParticipationScatter();
  }

  function renderPublicParticipationScatter() {
    const p = getPalette();
    const chartDiv = document.getElementById('chart-pp-scatter');
    if (!chartDiv) return;
    const eras = STATE.data.cross_era_gdp_comparison || [];

    // Render clean tier legend + bubble size cue
    const legendEl = document.getElementById('pp-scatter-legend');
    if (legendEl) {
      const legendItems = [
        { label: 'Extreme Retail Mania (88–92)', color: p.crimson },
        { label: 'Broad / Indirect Mass Exposure (78)', color: p.indigo },
        { label: 'High / Leveraged Retail Mania (65–67)', color: p.amber },
        { label: 'Moderate Retail (54–59)', color: p.emerald },
        { label: 'Institutional-Led (38)', color: p.slate }
      ];
      legendEl.innerHTML =
        legendItems.map((it) => `
          <span class="legend-pill">
            <span class="legend-dot" style="background:${it.color}"></span>
            ${escapeHtml(it.label)}
          </span>
        `).join('') +
        `<span class="legend-pill" style="margin-left:auto;font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-muted)">● Bubble area = Peak Boom Capex % GDP</span>`;
    }

    const textPosByEra = {
      era_1: 'top center',
      era_2: 'middle right',
      era_3: 'bottom left',
      era_4: 'top center',
      era_5: 'top left',
      era_6: 'bottom left',
      era_7: 'top center',
      era_8: 'top center'
    };

    const xVals = eras.map((e) => e.public_participation_score);
    const yVals = eras.map((e) => e.boom_drawdown_pct);
    const sizes = eras.map((e) => {
      const capex = isFiniteNum(e.peak_boom_capex_pct_gdp) ? e.peak_boom_capex_pct_gdp : 1.0;
      return Math.round(16 + Math.sqrt(capex) * 12);
    });
    const colors = eras.map((e) => ppTierColor(e.public_participation_tier, e.public_participation_score));
    const labels = eras.map((e) => `${e.peak_year} ${ERA_SHORT_NAMES[e.era_id] || e.era_name} (${e.public_participation_score})`);
    const textPositions = eras.map((e) => textPosByEra[e.era_id] || 'top center');

    const customdata = eras.map((e) => {
      const b = e.public_participation_breakdown || {};
      return {
        eraId: e.era_id,
        hover: (
          `<b>${escapeHtml(e.era_name)} (${e.peak_year})</b><br>` +
          `Public Participation Score: <b>${e.public_participation_score} / 100</b> (${escapeHtml(e.public_participation_tier)})<br>` +
          `Peak-to-Trough Boom Drawdown: <b>${fmtDrawdown(e.boom_drawdown_pct)}</b><br>` +
          `Peak Boom Capex: <b>${fmtPct(e.peak_boom_capex_pct_gdp, 2)} of GDP</b><br>` +
          `Pillars (0–25): Breadth <b>${b.household_breadth ?? 0}</b> · Leverage <b>${b.leverage_and_access ?? 0}</b> · Media <b>${b.cultural_media_mania ?? 0}</b> · Direct Funding <b>${b.direct_retail_funding_exposure ?? 0}</b><br>` +
          `Ownership: <span style="color:#ccc">${escapeHtml(safeStr(e.household_equity_ownership_note))}</span><br>` +
          `<i>Click bubble to open Era Deep Dive</i>`
        )
      };
    });

    const trace = {
      type: 'scatter',
      mode: 'markers+text',
      x: xVals,
      y: yVals,
      text: labels,
      textposition: textPositions,
      textfont: { family: 'Inter, sans-serif', size: 11, color: p.ink },
      marker: {
        size: sizes,
        color: colors,
        opacity: 0.86,
        line: { width: 2, color: p.paperBg }
      },
      customdata,
      hovertemplate: '%{customdata.hover}<extra></extra>',
      showlegend: false
    };

    const layout = {
      paper_bgcolor: p.paperBg,
      plot_bgcolor: p.plotBg,
      font: { family: 'Inter, sans-serif', color: p.ink, size: 12 },
      margin: { t: 28, r: 36, b: 56, l: 64 },
      xaxis: {
        title: { text: 'Public Participation Score (0 = Institutional · 100 = Peak Retail Mania)', font: { size: 12, color: p.muted } },
        range: [26, 104],
        dtick: 10,
        gridcolor: p.grid,
        zeroline: false
      },
      yaxis: {
        title: { text: 'Peak-to-Trough Boom Drawdown (%)', font: { size: 12, color: p.muted } },
        range: [-106, -54],
        ticksuffix: '%',
        gridcolor: p.grid,
        zeroline: false
      },
      shapes: [
        { type: 'line', x0: 65, x1: 65, y0: -106, y1: -54, line: { color: p.zeroLine, width: 1.2, dash: 'dot' } }
      ],
      annotations: [
        {
          x: 78,
          y: -66.0,
          ax: 50,
          ay: 52,
          text: '<b>2026 GenAI Split Profile</b><br>24/25 Breadth · 10/25 Direct Funding',
          showarrow: true,
          arrowhead: 2,
          arrowsize: 0.9,
          arrowwidth: 1.4,
          arrowcolor: p.indigo,
          bgcolor: p.subPlotBg,
          bordercolor: p.indigo,
          borderwidth: 1,
          borderpad: 6,
          font: { size: 10.5, color: p.ink, family: 'Inter, sans-serif' }
        },
        {
          x: 66.5,
          y: -55.8,
          xanchor: 'left',
          text: 'HIGH RETAIL PARTICIPATION ZONE (≥65) →',
          showarrow: false,
          font: { size: 10, color: p.muted, family: 'JetBrains Mono, monospace' }
        }
      ],
      hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
    };

    Plotly.newPlot(chartDiv, [trace], layout, plotlyConfig()).then(() => {
      chartDiv.removeAllListeners && chartDiv.removeAllListeners('plotly_click');
      chartDiv.on('plotly_click', (ev) => {
        const cd = ev?.points?.[0]?.customdata;
        if (cd && cd.eraId) {
          selectEra(cd.eraId);
          document.getElementById('era-explorer').scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Section 3: Founder Optimism vs. Reality Matrix (Chart #2)
     ------------------------------------------------------------------------ */
  function renderMatrixLegend() {
    const el = document.getElementById('matrix-legend');
    el.innerHTML = ARCHETYPE_ORDER.map((arch) => `
      <span class="legend-pill">
        <span class="legend-dot" style="background:${archetypeColor(arch)}"></span>
        ${escapeHtml(arch)}
      </span>
    `).join('');
  }

  function deterministicJitter(idStr, amp = 0.14) {
    let h = 2166136261;
    for (let i = 0; i < idStr.length; i++) {
      h ^= idStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const norm = ((h >>> 0) % 1000) / 1000; // 0..1
    return (norm * 2 - 1) * amp;
  }

  function bubbleSizeFromPctGdp(pctGdp) {
    if (!isFiniteNum(pctGdp) || pctGdp <= 0) return 12;
    const s = 11 + Math.log10(pctGdp * 100 + 1) * 7.2;
    return Math.max(11, Math.min(38, s));
  }

  function renderOptimismMatrixChart() {
    const p = getPalette();
    const chartDiv = document.getElementById('chart-optimism-matrix');
    const isReturn = STATE.matrixY === 'shareholder_return_score';

    let rows = STATE.data.founder_optimism_matrix || [];
    if (STATE.matrixEra !== 'all') {
      rows = rows.filter((r) => r.era_id === STATE.matrixEra);
    }

    const traces = ARCHETYPE_ORDER.map((arch) => {
      const subset = rows.filter((r) => r.archetype === arch);
      const color = archetypeColor(arch);
      const x = subset.map((c) => c.optimism_score);
      const y = subset.map((c) => {
        const base = isReturn ? c.shareholder_return_score : c.tech_vindication_score;
        return Math.max(0.75, Math.min(5.25, base + deterministicJitter(c.company_id, 0.15)));
      });
      const sizes = subset.map((c) => bubbleSizeFromPctGdp(c.peak_market_cap_pct_gdp));
      const symbols = subset.map((c) => isFiniteNum(c.peak_market_cap_pct_gdp) ? 'circle' : 'circle-open-dot');
      const labels = subset.map((c) => {
        if (STATE.matrixEra !== 'all' || MATRIX_CALLOUT_IDS.has(c.company_id)) {
          return c.name.replace(/ Corporation| Inc\.| Platforms \(Facebook\)| \(Bell System\)/g, '').split(' (')[0].slice(0, 18);
        }
        return '';
      });

      const customdata = subset.map((c) => ({
        id: c.company_id,
        hover: (
          `<b>${escapeHtml(c.name)}</b> (${escapeHtml(ERA_SHORT_NAMES[c.era_id] || c.era_name)})<br>` +
          `Founders: ${escapeHtml(c.founders)}<br>` +
          `Optimism Score: <b>${c.optimism_score} / 5</b> · Tech Vindication: <b>${c.tech_vindication_score} / 5</b> · Return: <b>${c.shareholder_return_score} / 5</b><br>` +
          `Peak Mkt Cap % GDP: <b>${isFiniteNum(c.peak_market_cap_pct_gdp) ? fmtPct(c.peak_market_cap_pct_gdp, 2) + ' (' + c.peak_market_cap_year + ')' : 'N/A (Private / Pre-equity)'}</b><br>` +
          `Peak-to-Trough Drawdown: <b>${fmtDrawdown(c.peak_to_trough_drawdown_pct)}</b><br>` +
          `Archetype: ${escapeHtml(c.archetype)}<br>` +
          `<i>Click dot to open full Company Dossier</i>`
        )
      }));

      return {
        name: archetypeShort(arch),
        type: 'scatter',
        mode: 'markers+text',
        x,
        y,
        text: labels,
        textposition: 'top center',
        textfont: { size: 10, color: p.ink, family: 'Inter, sans-serif' },
        marker: {
          size: sizes,
          symbol: symbols,
          color: color,
          opacity: 0.85,
          line: { width: 1.5, color: p.paperBg }
        },
        customdata,
        hovertemplate: '%{customdata.hover}<extra></extra>'
      };
    });

    const quadrantAnnotations = isReturn
      ? [
          { x: 4.92, y: 5.28, text: '<b>VISIONARY COMPOUNDERS &amp; CONSOLIDATORS</b>', xanchor: 'right', font: { color: p.emerald, size: 11 } },
          { x: 4.92, y: 0.68, text: '<b>RIGHT TECH / EQUITY GRAVEYARD &amp; FRAUD</b>', xanchor: 'right', font: { color: p.crimson, size: 11 } },
          { x: 1.10, y: 0.68, text: '<b>INCUMBENT BLIND SPOT</b>', xanchor: 'left', font: { color: p.amber, size: 11 } },
          { x: 1.10, y: 5.28, text: '<b>DISCIPLINED OPERATORS</b>', xanchor: 'left', font: { color: p.indigo, size: 11 } }
        ]
      : [
          { x: 4.92, y: 5.28, text: '<b>VINDICATED VISIONARIES (93.2% OF OPTIMISTS)</b>', xanchor: 'right', font: { color: p.emerald, size: 11 } },
          { x: 4.92, y: 0.68, text: '<b>HYPE / TECHNOLOGY MIRAGE</b>', xanchor: 'right', font: { color: p.crimson, size: 11 } },
          { x: 1.10, y: 5.28, text: '<b>RELUCTANT / BLIND-SPOT INCUMBENTS</b>', xanchor: 'left', font: { color: p.amber, size: 11 } },
          { x: 1.10, y: 0.68, text: '<b>FAILED DEAD ENDS</b>', xanchor: 'left', font: { color: p.muted, size: 11 } }
        ];

    const layout = {
      paper_bgcolor: p.paperBg,
      plot_bgcolor: p.plotBg,
      font: { family: 'Inter, sans-serif', color: p.ink, size: 12 },
      margin: { t: 24, r: 24, b: 56, l: 60 },
      showlegend: false,
      xaxis: {
        title: { text: 'Founder Optimism Score (1 = Skeptical Incumbent · 5 = Extreme Visionary / Hype)', font: { size: 12, color: p.muted } },
        range: [1.0, 5.15],
        dtick: 0.5,
        gridcolor: p.grid,
        zeroline: false
      },
      yaxis: {
        title: { text: isReturn ? 'Shareholder Return Score (1 = Wipeout · 5 = Generational Compounder)' : 'Technology Vindication Score (1 = Mirage · 5 = World-Changing Reality)', font: { size: 12, color: p.muted } },
        range: [0.5, 5.45],
        tickvals: [1, 2, 3, 4, 5],
        gridcolor: p.grid,
        zeroline: false
      },
      shapes: [
        { type: 'line', x0: 3.0, x1: 3.0, y0: 0.5, y1: 5.45, line: { color: p.zeroLine, width: 1.3, dash: 'dot' } },
        { type: 'line', x0: 1.0, x1: 5.15, y0: 3.0, y1: 3.0, line: { color: p.zeroLine, width: 1.3, dash: 'dot' } }
      ],
      annotations: quadrantAnnotations.map((a) => ({
        ...a,
        showarrow: false,
        opacity: 0.88
      })),
      hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
    };

    Plotly.newPlot(chartDiv, traces, layout, plotlyConfig()).then(() => {
      chartDiv.removeAllListeners && chartDiv.removeAllListeners('plotly_click');
      chartDiv.on('plotly_click', (ev) => {
        const cd = ev?.points?.[0]?.customdata;
        if (cd && cd.id) openDossier(cd.id);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Section 4: Archetype Cards & Return Dispersion Drawdown Chart (Chart #3)
     ------------------------------------------------------------------------ */
  function renderArchetypeCards() {
    const grid = document.getElementById('archetype-cards');
    const summary = STATE.data.executive_thesis.archetype_summary || [];
    grid.innerHTML = summary.map((a) => {
      const color = archetypeColor(a.archetype);
      const badgeCls = archetypeBadgeClass(a.archetype);
      const activeCls = STATE.ddArch === a.archetype ? 'active-filter' : '';
      return `
        <button type="button" class="arch-card ${activeCls}" data-arch-card="${escapeHtml(a.archetype)}" style="border-top-color:${color}">
          <div class="arch-card-head">
            <span class="arch-card-title">${escapeHtml(a.archetype)}</span>
            <span class="arch-count-badge ${badgeCls}">${a.count} (${a.pct_of_total}%)</span>
          </div>
          <div class="arch-stats-row">
            <div class="arch-stat-item">
              <span class="arch-stat-lbl">Avg Return</span>
              <span class="arch-stat-val">${a.avg_shareholder_return_score} / 5</span>
            </div>
            <div class="arch-stat-item">
              <span class="arch-stat-lbl">Tech Right</span>
              <span class="arch-stat-val">${a.avg_tech_vindication_score} / 5</span>
            </div>
            <div class="arch-stat-item">
              <span class="arch-stat-lbl">Median DD</span>
              <span class="arch-stat-val">${fmtDrawdown(a.median_drawdown_pct)}</span>
            </div>
          </div>
          <p class="arch-card-note">${escapeHtml(a.thesis_note)}</p>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.arch-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clicked = btn.dataset.archCard;
        STATE.ddArch = STATE.ddArch === clicked ? 'all' : clicked;
        document.getElementById('dd-arch-filter').value = STATE.ddArch;
        renderArchetypeCards();
        renderDrawdownChart();
      });
    });
  }

  function renderDrawdownChart() {
    const p = getPalette();
    const chartDiv = document.getElementById('chart-drawdowns');
    let rows = (STATE.data.founder_optimism_matrix || [])
      .filter((c) => isFiniteNum(c.peak_to_trough_drawdown_pct));

    if (STATE.ddEra !== 'all') {
      rows = rows.filter((c) => c.era_id === STATE.ddEra);
    }
    if (STATE.ddArch !== 'all') {
      rows = rows.filter((c) => c.archetype === STATE.ddArch);
    }

    // Sort so deepest drawdowns (-100%) are at bottom and mildest survivors at top
    rows.sort((a, b) => a.peak_to_trough_drawdown_pct - b.peak_to_trough_drawdown_pct);

    document.getElementById('dd-count-label').textContent =
      `${rows.length} ${rows.length === 1 ? 'company' : 'companies'} with public drawdown data`;

    const height = Math.max(360, Math.min(1380, rows.length * 24 + 90));
    chartDiv.style.height = `${height}px`;

    if (rows.length === 0) {
      Plotly.purge(chartDiv);
      chartDiv.innerHTML = '<div style="padding:40px;text-align:center;color:var(--ink-muted)">No companies match the selected drawdown filters.</div>';
      return;
    }
    chartDiv.innerHTML = '';

    const yLabels = rows.map((c) => `${c.name.length > 34 ? c.name.slice(0, 32) + '…' : c.name} · ${ERA_SHORT_NAMES[c.era_id] || ''}`);
    const xVals = rows.map((c) => c.peak_to_trough_drawdown_pct);
    const colors = rows.map((c) => archetypeColor(c.archetype));

    const customdata = rows.map((c) => ({
      id: c.company_id,
      hover: (
        `<b>${escapeHtml(c.name)}</b> (${escapeHtml(c.era_name)})<br>` +
        `Peak-to-Trough Drawdown: <b>${fmtDrawdown(c.peak_to_trough_drawdown_pct)}</b><br>` +
        `Shareholder Return Score: <b>${c.shareholder_return_score} / 5</b><br>` +
        `Archetype: ${escapeHtml(c.archetype)}<br>` +
        `Outcome: ${escapeHtml(c.outcome_category)}<br>` +
        `<i>Click bar to open Company Dossier</i>`
      )
    }));

    const trace = {
      type: 'bar',
      orientation: 'h',
      y: yLabels,
      x: xVals,
      text: xVals.map((v) => fmtDrawdown(v)),
      textposition: 'outside',
      textfont: { family: 'JetBrains Mono, monospace', size: 10.5, color: p.ink },
      marker: { color: colors },
      customdata,
      hovertemplate: '%{customdata.hover}<extra></extra>'
    };

    const layout = {
      height,
      paper_bgcolor: p.paperBg,
      plot_bgcolor: p.plotBg,
      font: { family: 'Inter, sans-serif', color: p.ink, size: 11.5 },
      margin: { t: 16, r: 30, b: 48, l: 270 },
      xaxis: {
        title: { text: 'Peak-to-Trough Equity Drawdown (%)', font: { size: 12, color: p.muted } },
        range: [-114, 4],
        ticksuffix: '%',
        gridcolor: p.grid,
        zerolinecolor: p.zeroLine
      },
      yaxis: {
        tickfont: { size: 11, color: p.ink },
        automargin: true
      },
      shapes: [
        { type: 'line', x0: -60, x1: -60, y0: -0.5, y1: rows.length - 0.5, line: { color: p.amber, width: 1.2, dash: 'dash' } }
      ],
      annotations: [
        {
          x: -60, y: rows.length - 0.5, yshift: 10, text: '-60% Valley of Death Threshold',
          showarrow: false, font: { size: 10.5, color: p.amber, family: 'JetBrains Mono, monospace' }
        }
      ],
      hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
    };

    Plotly.newPlot(chartDiv, [trace], layout, plotlyConfig()).then(() => {
      chartDiv.removeAllListeners && chartDiv.removeAllListeners('plotly_click');
      chartDiv.on('plotly_click', (ev) => {
        const cd = ev?.points?.[0]?.customdata;
        if (cd && cd.id) openDossier(cd.id);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Section 5: Era-by-Era Deep Dive Explorer (8 Tabs + Chart #4)
     ------------------------------------------------------------------------ */
  function renderEraTabs() {
    const container = document.getElementById('era-tabs');
    const eras = STATE.data.normalized_eras || [];
    container.innerHTML = eras.map((era, idx) => `
      <button type="button" class="era-tab-btn ${era.id === STATE.activeEraId ? 'active' : ''}" data-era-tab="${escapeHtml(era.id)}" role="tab" aria-selected="${era.id === STATE.activeEraId}">
        <span class="era-tab-num">Era ${idx + 1}</span>
        <span class="era-tab-name">${escapeHtml(ERA_SHORT_NAMES[era.id] || era.name)}</span>
        <span class="era-tab-period">${escapeHtml(era.period)}</span>
      </button>
    `).join('');

    container.querySelectorAll('.era-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectEra(btn.dataset.eraTab));
    });
  }

  function selectEra(eraId) {
    if (!STATE.erasById.has(eraId)) return;
    STATE.activeEraId = eraId;
    document.querySelectorAll('.era-tab-btn').forEach((btn) => {
      const isAct = btn.dataset.eraTab === eraId;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    renderEraPanel(eraId);
  }

  function renderEraPanel(eraId) {
    const era = STATE.erasById.get(eraId);
    const cross = STATE.crossEraById.get(eraId) || {};
    if (!era) return;
    const eraIndex = (STATE.data.normalized_eras || []).findIndex((e) => e.id === eraId) + 1;
    const ctx = era.macro_gdp_context || {};

    document.getElementById('era-eyebrow').textContent =
      `ERA ${eraIndex} · ${era.period} · ${era.primary_country}`;
    document.getElementById('era-title').textContent = era.name;
    document.getElementById('era-peak-year').textContent = String(era.peak_year);
    document.getElementById('era-macro-summary').textContent = safeStr(ctx.macro_summary);

    // KPI strip
    const kpiStrip = document.getElementById('era-kpi-strip');
    const kpis = [
      {
        lbl: 'Country GDP at Peak',
        val: fmtUsdBn(ctx.country_gdp_at_peak_usd_bn ?? cross.country_gdp_at_peak_usd_bn),
        note: safeStr(ctx.country_gdp_native || cross.country_gdp_note, '')
      },
      {
        lbl: 'Peak Boom Capex % GDP',
        val: fmtPct(cross.peak_boom_capex_pct_gdp, 2),
        note: safeStr(ctx.boom_capex_pct_gdp_peak_note || cross.capex_note, '')
      },
      {
        lbl: 'Peak Sector Mkt Cap % GDP',
        val: fmtPct(cross.peak_sector_mktcap_pct_gdp, 1),
        note: safeStr(ctx.sector_market_cap_pct_gdp_peak_note || cross.sector_mktcap_note, '')
      },
      {
        lbl: 'Boom Drawdown',
        val: fmtDrawdown(cross.boom_drawdown_pct),
        note: safeStr(cross.drawdown_note, '')
      },
      {
        lbl: 'Recovery Duration',
        val: isFiniteNum(cross.recovery_years) ? `${cross.recovery_years} years` : 'Cycle Ongoing',
        note: safeStr(cross.recovery_note, '')
      }
    ];
    kpiStrip.innerHTML = kpis.map((k) => `
      <div class="era-kpi-box">
        <div class="era-kpi-lbl">${escapeHtml(k.lbl)}</div>
        <div class="era-kpi-val">${escapeHtml(k.val)}</div>
        <div class="era-kpi-note">${escapeHtml(k.note.length > 95 ? k.note.slice(0, 93) + '…' : k.note)}</div>
      </div>
    `).join('');

    renderEraPublicParticipationCard(era);

    document.getElementById('era-gdp-source').textContent = `Source: ${safeStr(ctx.gdp_source, 'Historical GDP accounts')}`;
    renderEraTimeseriesChart(era);

    // Milestones strip
    const ts = era.key_macro_timeseries || [];
    document.getElementById('era-milestones').innerHTML = ts.map((pt) => `
      <div class="milestone-item">
        <span class="milestone-year">${pt.year}</span>${escapeHtml(pt.event)}
      </div>
    `).join('');

    // Promise vs Reality & Mechanism
    document.getElementById('era-promise-text').textContent = safeStr(era.technology_promise_vs_reality);
    document.getElementById('era-mechanism-text').textContent = safeStr(era.boom_to_bust_mechanism);

    // Era Peer Comparison Table
    const peersTbody = document.getElementById('era-peers-tbody');
    const companies = [...(era.companies || [])].sort((a, b) => {
      return (b.shareholder_return_score || 0) - (a.shareholder_return_score || 0);
    });
    peersTbody.innerHTML = companies.map((c) => {
      const m = STATE.matrixById.get(c.id) || {};
      const dd = m.peak_to_trough_drawdown_pct ?? c.key_metrics?.peak_to_trough_drawdown_pct;
      return `
        <tr data-company-id="${escapeHtml(c.id)}">
          <td>
            <span class="company-cell-name">${escapeHtml(c.name)}</span>
            <span class="company-cell-sub">${escapeHtml(c.country)} · Est. ${escapeHtml(c.founded_year)}</span>
          </td>
          <td>${escapeHtml(c.founders_or_leaders)}</td>
          <td><span class="badge ${archetypeBadgeClass(c.archetype)}">${escapeHtml(archetypeShort(c.archetype))}</span></td>
          <td class="num">${c.optimism_score_refined ?? c.optimism_score} / 5</td>
          <td class="num">${c.shareholder_return_score} / 5</td>
          <td class="num">${isFiniteNum(c.peak_market_cap_pct_gdp) ? `${fmtPct(c.peak_market_cap_pct_gdp, 2)} <span class="muted-xs">(${c.peak_market_cap_year})</span>` : '—'}</td>
          <td class="num ${drawdownClass(dd)}">${fmtDrawdown(dd)}</td>
          <td><span class="badge ${outcomeBadgeClass(c.outcome_category)}">${escapeHtml(c.outcome_category)}</span></td>
        </tr>
      `;
    }).join('');

    peersTbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => openDossier(tr.dataset.companyId));
    });

    // Era Archival Photo Strip
    const eraImages = (STATE.data.verified_media?.images || []).filter((img) => img.era_id === eraId);
    const photoStrip = document.getElementById('era-photo-strip');
    photoStrip.innerHTML = eraImages.map((img) => renderPhotoCardHtml(img, false)).join('');
    bindPhotoCardClicks(photoStrip);

    // Era News Clippings
    const eraNews = (STATE.data.verified_media?.news_archive || []).filter((n) => n.era_id === eraId);
    const newsGrid = document.getElementById('era-news-grid');
    newsGrid.innerHTML = eraNews.map((n) => renderNewsCardHtml(n)).join('');
  }

  function renderEraPublicParticipationCard(era) {
    const el = document.getElementById('era-pp-scorecard');
    if (!el || !era) return;
    const cross = STATE.crossEraById.get(era.id) || {};
    const pp = era.public_participation || cross;
    const p = getPalette();

    const score = pp.public_participation_score;
    const tier = safeStr(pp.public_participation_tier, '—');
    const breakdown = pp.public_participation_breakdown || {};
    const ownership = safeStr(pp.household_equity_ownership_note, '—');
    const summary = safeStr(pp.retail_participation_summary, '');
    const tierCls = ppTierBadgeClass(tier, score);
    const accentColor = ppTierColor(tier, score);

    el.style.borderLeftColor = accentColor;

    const barsHtml = PP_PILLARS.map((pillar) => {
      const val = isFiniteNum(breakdown[pillar.key]) ? breakdown[pillar.key] : 0;
      const pct = Math.max(0, Math.min(100, (val / 25) * 100));
      return `
        <div class="pp-bar-row">
          <div class="pp-bar-meta">
            <span class="pp-bar-label">${escapeHtml(pillar.shortLabel)}</span>
            <span class="pp-bar-val">${val} / 25</span>
          </div>
          <div class="pp-bar-track" role="progressbar" aria-valuenow="${val}" aria-valuemin="0" aria-valuemax="25" aria-label="${escapeHtml(pillar.label)}">
            <div class="pp-bar-fill" style="width:${pct}%;background:${p[pillar.colorKey]}"></div>
          </div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      <div class="pp-scorecard-top">
        <div class="pp-scorecard-title-group">
          <div class="pp-scorecard-kicker">PUBLIC PARTICIPATION SCORECARD</div>
          <div class="pp-scorecard-ownership"><strong>Household Equity Ownership:</strong> ${escapeHtml(ownership)}</div>
        </div>
        <div class="pp-scorecard-score-box">
          <div class="pp-big-score">${isFiniteNum(score) ? score : '—'}<span> / 100</span></div>
          <span class="badge ${tierCls}">${escapeHtml(tier)}</span>
        </div>
      </div>
      <div class="pp-scorecard-grid">
        <div class="pp-bars-list">${barsHtml}</div>
        <p class="pp-scorecard-summary">${escapeHtml(summary)}</p>
      </div>
    `;
  }

  function renderEraTimeseriesChart(era) {
    if (!era) return;
    const p = getPalette();
    const chartDiv = document.getElementById('chart-era-timeseries');
    const ts = era.key_macro_timeseries || [];

    const years = ts.map((pt) => pt.year);
    const gdpVals = ts.map((pt) => pt.gdp_nominal_usd_bn);
    const capexVals = ts.map((pt) => pt.boom_capex_pct_gdp);
    const mcVals = ts.map((pt) => pt.sector_mktcap_pct_gdp);

    const hasCapex = capexVals.some(isFiniteNum);
    const hasMc = mcVals.some(isFiniteNum);
    const hasPctAxis = hasCapex || hasMc;

    const traces = [];

    // Nominal Country GDP trace
    traces.push({
      name: 'Nominal Country GDP ($B)',
      type: 'scatter',
      mode: 'lines+markers',
      x: years,
      y: gdpVals,
      yaxis: hasPctAxis ? 'y2' : 'y',
      line: { color: p.slate, width: 2, dash: hasPctAxis ? 'dot' : 'solid' },
      fill: hasPctAxis ? 'none' : 'tozeroy',
      fillcolor: STATE.theme === 'dark' ? 'rgba(129,140,248,0.12)' : 'rgba(55,48,163,0.08)',
      marker: { size: 7, color: hasPctAxis ? p.slate : p.indigo },
      customdata: ts.map((pt) => `<b>${pt.year}</b><br>Nominal GDP: <b>${fmtUsdBn(pt.gdp_nominal_usd_bn)}</b><br>${escapeHtml(pt.event)}`),
      hovertemplate: '%{customdata}<extra></extra>'
    });

    if (hasMc) {
      traces.push({
        name: 'Sector Market Cap (% GDP)',
        type: 'scatter',
        mode: 'lines+markers',
        x: years,
        y: mcVals,
        yaxis: 'y',
        connectgaps: false,
        line: { color: p.indigo, width: 2.8 },
        marker: { size: 9, color: p.indigo },
        customdata: ts.map((pt) => `<b>${pt.year}</b><br>Sector Mkt Cap: <b>${fmtPct(pt.sector_mktcap_pct_gdp, 1)} of GDP</b><br>${escapeHtml(pt.event)}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    if (hasCapex) {
      traces.push({
        name: 'Boom Capex (% GDP)',
        type: 'bar',
        x: years,
        y: capexVals,
        yaxis: 'y',
        marker: { color: p.amber, opacity: 0.78 },
        customdata: ts.map((pt) => `<b>${pt.year}</b><br>Boom Capex: <b>${fmtPct(pt.boom_capex_pct_gdp, 2)} of GDP</b><br>${escapeHtml(pt.event)}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    const layout = {
      paper_bgcolor: p.subPlotBg,
      plot_bgcolor: p.subPlotBg,
      font: { family: 'Inter, sans-serif', color: p.ink, size: 11.5 },
      margin: { t: 20, r: hasPctAxis ? 68 : 26, b: 44, l: 62 },
      legend: { orientation: 'h', y: 1.12, x: 0, font: { size: 11 } },
      xaxis: {
        tickmode: 'array',
        tickvals: years,
        gridcolor: p.grid,
        linecolor: p.zeroLine
      },
      yaxis: {
        title: { text: hasPctAxis ? '% of Home-Country Nominal GDP' : 'Nominal Country GDP ($ Billions)', font: { size: 11.5, color: p.muted } },
        ticksuffix: hasPctAxis ? '%' : '',
        tickprefix: hasPctAxis ? '' : '$',
        gridcolor: p.grid,
        zerolinecolor: p.zeroLine
      },
      hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
    };

    if (hasPctAxis) {
      layout.yaxis2 = {
        title: { text: 'Nominal GDP ($B)', font: { size: 11.5, color: p.muted } },
        overlaying: 'y',
        side: 'right',
        tickprefix: '$',
        showgrid: false
      };
    }

    Plotly.newPlot(chartDiv, traces, layout, plotlyConfig());
  }

  /* ------------------------------------------------------------------------
     Section 6: Master 59-Company Ledger (Search, Filter, Sort)
     ------------------------------------------------------------------------ */
  function populateFilterOptions() {
    const eras = STATE.data.normalized_eras || [];
    const matrix = STATE.data.founder_optimism_matrix || [];

    const eraOpts = eras.map((e, i) => `<option value="${escapeHtml(e.id)}">Era ${i + 1}: ${escapeHtml(e.name)}</option>`).join('');
    document.getElementById('matrix-era-filter').innerHTML = `<option value="all">All 8 Eras (${matrix.length} companies)</option>${eraOpts}`;
    document.getElementById('dd-era-filter').innerHTML = `<option value="all">All 8 Eras</option>${eraOpts}`;
    document.getElementById('ledger-era-filter').innerHTML = `<option value="all">All 8 Eras</option>${eraOpts}`;

    const archOpts = ARCHETYPE_ORDER.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    document.getElementById('dd-arch-filter').innerHTML = `<option value="all">All 4 Archetypes</option>${archOpts}`;
    document.getElementById('ledger-arch-filter').innerHTML = `<option value="all">All 4 Archetypes</option>${archOpts}`;

    const outcomes = [...new Set(matrix.map((m) => m.outcome_category))].sort();
    document.getElementById('ledger-outcome-filter').innerHTML =
      `<option value="all">All Outcomes</option>` + outcomes.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');

    const founderOutcomes = [...new Set(matrix.map((m) => m.founder_outcome))].sort();
    document.getElementById('ledger-founder-filter').innerHTML =
      `<option value="all">All Founder Outcomes</option>` + founderOutcomes.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');
  }

  function renderLedgerTable() {
    const tbody = document.getElementById('master-ledger-tbody');
    const q = STATE.ledgerSearch.trim().toLowerCase();

    let rows = [...(STATE.data.founder_optimism_matrix || [])];

    if (STATE.ledgerEra !== 'all') rows = rows.filter((r) => r.era_id === STATE.ledgerEra);
    if (STATE.ledgerArch !== 'all') rows = rows.filter((r) => r.archetype === STATE.ledgerArch);
    if (STATE.ledgerOutcome !== 'all') rows = rows.filter((r) => r.outcome_category === STATE.ledgerOutcome);
    if (STATE.ledgerFounder !== 'all') rows = rows.filter((r) => r.founder_outcome === STATE.ledgerFounder);

    if (q) {
      rows = rows.filter((r) => {
        const hay = `${r.name} ${r.founders} ${r.era_name} ${r.country} ${r.archetype} ${r.one_line_verdict} ${r.verified_quote}`.toLowerCase();
        return hay.includes(q);
      });
    }

    const key = STATE.ledgerSortKey;
    const dir = STATE.ledgerSortDir === 'asc' ? 1 : -1;

    rows.sort((a, b) => {
      const va = a[key];
      const vb = b[key];
      const aNull = va === null || va === undefined;
      const bNull = vb === null || vb === undefined;
      if (aNull && bNull) return 0;
      if (aNull) return 1;
      if (bNull) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });

    // Financial snapshots count for filtered subset
    const snapCount = rows.reduce((acc, r) => {
      const full = STATE.companiesById.get(r.company_id);
      return acc + (full?.financial_history?.length || 0);
    }, 0);

    document.getElementById('ledger-count-summary').textContent =
      `Showing ${rows.length} of ${STATE.data.metadata.total_companies} companies · ${snapCount} financial snapshots`;

    // Update sort indicators
    document.querySelectorAll('#master-ledger-table th.sortable').forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (th.dataset.sort === key) {
        ind.textContent = STATE.ledgerSortDir === 'asc' ? '▲' : '▼';
      } else {
        ind.textContent = '';
      }
    });

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--ink-muted)">No companies match your search and filter criteria.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map((r) => `
      <tr data-company-id="${escapeHtml(r.company_id)}">
        <td>
          <span class="company-cell-name">${escapeHtml(r.name)}</span>
          <span class="company-cell-sub">${escapeHtml(r.country)}</span>
        </td>
        <td><span class="mono muted-xs">${escapeHtml(ERA_SHORT_NAMES[r.era_id] || r.era_name)}</span></td>
        <td>${escapeHtml(r.founders)}</td>
        <td><span class="badge ${archetypeBadgeClass(r.archetype)}">${escapeHtml(archetypeShort(r.archetype))}</span></td>
        <td class="num">${r.optimism_score.toFixed(1)}</td>
        <td class="num">${r.shareholder_return_score} / 5</td>
        <td class="num">${isFiniteNum(r.peak_market_cap_pct_gdp) ? `${fmtPct(r.peak_market_cap_pct_gdp, 2)} <span class="muted-xs">(${r.peak_market_cap_year})</span>` : '—'}</td>
        <td class="num ${drawdownClass(r.peak_to_trough_drawdown_pct)}">${fmtDrawdown(r.peak_to_trough_drawdown_pct)}</td>
        <td><span class="badge ${outcomeBadgeClass(r.outcome_category)}">${escapeHtml(r.outcome_category)}</span></td>
        <td><span class="muted-sm">${escapeHtml(r.founder_outcome)}</span></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('tr[data-company-id]').forEach((tr) => {
      tr.addEventListener('click', () => openDossier(tr.dataset.companyId));
    });
  }

  /* ------------------------------------------------------------------------
     Company Dossier Slide-Over Modal + Chart #5
     ------------------------------------------------------------------------ */
  function openDossier(companyId) {
    const c = STATE.companiesById.get(companyId);
    const m = STATE.matrixById.get(companyId) || {};
    if (!c) return;

    STATE.activeDossierId = companyId;
    STATE.dossierChartMode = 'usd';

    const backdrop = document.getElementById('dossier-backdrop');
    document.getElementById('dossier-meta-line').innerHTML = `
      <span class="badge badge-neutral mono">${escapeHtml(ERA_SHORT_NAMES[c.era_id] || c.era_name)}</span>
      <span class="badge ${archetypeBadgeClass(c.archetype)}">${escapeHtml(c.archetype)}</span>
      <span class="badge ${outcomeBadgeClass(c.outcome_category)}">${escapeHtml(c.outcome_category)}</span>
    `;
    document.getElementById('dossier-company-name').textContent = c.name;
    document.getElementById('dossier-founders').textContent =
      `${c.founders_or_leaders} · ${c.country} · Founded ${c.founded_year}`;

    const dd = m.peak_to_trough_drawdown_pct ?? c.key_metrics?.peak_to_trough_drawdown_pct;
    const km = c.key_metrics || {};
    const wl = c.why_won_or_lost || {};
    const fh = c.financial_history || [];
    const winBounds = parseFinancialWindow(c.financial_window);
    const hasOutsideWindow = Boolean(winBounds && fh.some((r) => r.year < winBounds[0] || r.year > winBounds[1]));
    STATE.dossierRangeMode = hasOutsideWindow ? 'window' : 'all';

    const hasUsdSeries = fh.some((r) => isFiniteNum(r.revenue_usd_mn) || isFiniteNum(r.net_income_usd_mn) || isFiniteNum(r.market_cap_usd_mn));
    const hasGdpPctSeries = fh.some((r) => isFiniteNum(r.revenue_pct_gdp) || isFiniteNum(r.market_cap_pct_gdp));
    const winLabel = safeStr(c.financial_window, fh.length ? `${fh[0].year}–${fh[fh.length - 1].year}` : '—');

    const bodyEl = document.getElementById('dossier-body');
    bodyEl.innerHTML = `
      <!-- KPI Strip -->
      <div class="dossier-kpi-grid">
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Optimism Score</div>
          <div class="dossier-kpi-val">${c.optimism_score_refined ?? c.optimism_score} / 5</div>
          <div class="dossier-kpi-sub">Tech Vindication: ${c.tech_vindication_score} / 5</div>
        </div>
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Shareholder Return</div>
          <div class="dossier-kpi-val">${c.shareholder_return_score} / 5</div>
          <div class="dossier-kpi-sub">Founder: ${escapeHtml(c.founder_outcome)}</div>
        </div>
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Peak Market Cap % GDP</div>
          <div class="dossier-kpi-val">${isFiniteNum(c.peak_market_cap_pct_gdp) ? fmtPct(c.peak_market_cap_pct_gdp, 2) : 'N/A'}</div>
          <div class="dossier-kpi-sub">${escapeHtml(safeStr(c.peak_market_cap_nominal))} (${safeStr(c.peak_market_cap_year)})</div>
        </div>
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Peak-to-Trough Drawdown</div>
          <div class="dossier-kpi-val ${drawdownClass(dd)}">${fmtDrawdown(dd)}</div>
          <div class="dossier-kpi-sub">${escapeHtml(safeStr(km.peak_to_trough_drawdown_note, '').slice(0, 70))}</div>
        </div>
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Country GDP at Peak</div>
          <div class="dossier-kpi-val">${fmtUsdBn(c.country_gdp_at_peak_usd_bn)}</div>
          <div class="dossier-kpi-sub">${escapeHtml(safeStr(c.country_gdp_at_peak_nominal))}</div>
        </div>
        <div class="dossier-kpi">
          <div class="dossier-kpi-lbl">Financial Snapshots</div>
          <div class="dossier-kpi-val">${fh.length} Annual Rows</div>
          <div class="dossier-kpi-sub">Peak ±5 Yr Window: ${escapeHtml(winLabel)}</div>
        </div>
      </div>

      <!-- Founder Quote -->
      <blockquote class="quote-block">“${escapeHtml(safeStr(m.verified_quote || c.founder_quote))}”</blockquote>

      <!-- Optimism Verdict & Analysis -->
      <section class="dossier-section">
        <h4>Founder Optimism Verdict &amp; Analysis</h4>
        <p><strong>Verdict:</strong> ${escapeHtml(safeStr(c.optimism_verdict))}</p>
        <p>${escapeHtml(safeStr(c.founder_optimism_analysis))}</p>
      </section>

      <!-- Shareholder Return & Founder Wealth -->
      <section class="dossier-section">
        <h4>Shareholder Return &amp; Founder Wealth Outcome</h4>
        <p><strong>Shareholder Return:</strong> ${escapeHtml(safeStr(c.shareholder_return_summary))}</p>
        <p><strong>Founder Wealth:</strong> ${escapeHtml(safeStr(c.founder_wealth_outcome))}</p>
        <div class="dossier-metrics-pills">
          <div class="metric-note-box"><strong>Total Return / Multiple</strong>${escapeHtml(safeStr(km.total_return_or_multiple))}</div>
          <div class="metric-note-box"><strong>ROIC / ROE Profile</strong>${escapeHtml(safeStr(km.roic_or_roe_note))}</div>
          <div class="metric-note-box"><strong>Peak Leverage / Burn</strong>${escapeHtml(safeStr(km.peak_leverage_or_burn_note))}</div>
        </div>
      </section>

      <!-- Chart #5: Company Revenue, Net Income & Market Cap vs Country GDP -->
      <section class="dossier-section">
        <h4 style="flex-wrap:wrap;gap:8px;">
          <span>Revenue, Net Income &amp; Market Cap vs. GDP <span class="window-pill">Peak ±5 Yr: ${escapeHtml(winLabel)}</span></span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${hasOutsideWindow ? `
              <div class="segmented-control" id="dossier-range-toggle">
                <button type="button" class="seg-btn active" data-drange="window">Peak ±5 Yr</button>
                <button type="button" class="seg-btn" data-drange="all">All Years (${fh.length})</button>
              </div>
            ` : ''}
            ${(hasUsdSeries && hasGdpPctSeries) ? `
              <div class="segmented-control" id="dossier-chart-toggle">
                <button type="button" class="seg-btn active" data-dmode="usd">$ USD Millions</button>
                <button type="button" class="seg-btn" data-dmode="pct">% of Home GDP</button>
              </div>
            ` : ''}
          </div>
        </h4>
        <div id="chart-company-dossier" class="plotly-container plotly-company"></div>
      </section>

      <!-- Full Financial History Table -->
      <section class="dossier-section">
        <h4>
          <span>Historical Financial &amp; GDP Ledger (${fh.length} Annual Rows) <span class="window-pill">Peak ±5 Yr: ${escapeHtml(winLabel)}</span></span>
        </h4>
        <div class="table-scroll">
          <table class="data-table compact-table">
            <thead>
              <tr>
                <th>Year</th>
                <th>Basis</th>
                <th>Revenue</th>
                <th>Net Income</th>
                <th>Capex / Assets</th>
                <th>Debt</th>
                <th>Market Cap</th>
                <th>Country GDP</th>
                <th class="num">Rev % GDP</th>
                <th class="num">Mkt Cap % GDP</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${fh.map((r) => {
                const isPeak = isFiniteNum(c.peak_market_cap_year) && r.year === c.peak_market_cap_year;
                const basis = dataBasisBadge(r.data_basis);
                const niNeg = isFiniteNum(r.net_income_usd_mn) && r.net_income_usd_mn < 0;
                return `
                  <tr class="${isPeak ? 'peak-year-row' : ''}">
                    <td class="mono"><strong>${escapeHtml(r.year)}</strong>${isPeak ? '<span class="peak-yr-tag">PEAK</span>' : ''}</td>
                    <td><span class="basis-badge ${basis.cls}">${escapeHtml(basis.label)}</span></td>
                    <td>${escapeHtml(safeStr(r.revenue_nominal))}</td>
                    <td class="${niNeg ? 'neg-ni' : ''}">${escapeHtml(safeStr(r.net_income_nominal))}</td>
                    <td>${escapeHtml(safeStr(r.capex_or_assets_nominal))}</td>
                    <td>${escapeHtml(safeStr(r.debt_nominal))}</td>
                    <td>${escapeHtml(safeStr(r.market_cap_nominal))}</td>
                    <td>${escapeHtml(safeStr(r.country_gdp_nominal))}</td>
                    <td class="num">${isFiniteNum(r.revenue_pct_gdp) ? fmtPct(r.revenue_pct_gdp, 3) : '—'}</td>
                    <td class="num">${isFiniteNum(r.market_cap_pct_gdp) ? fmtPct(r.market_cap_pct_gdp, 2) : '—'}</td>
                    <td><span class="muted-xs">${escapeHtml(safeStr(r.notes, ''))}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Why They Won or Lost -->
      <section class="dossier-section">
        <h4>Why They Won or Lost</h4>
        <ul class="dossier-drivers-list">
          ${(wl.primary_drivers_list || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
        </ul>
        <p><strong>Structural Moat / Fatal Flaw:</strong> ${escapeHtml(safeStr(wl.structural_moat_or_fatal_flaw))}</p>
        <p><strong>Comparison vs. Era Peers:</strong> ${escapeHtml(safeStr(wl.comparison_vs_era_peers))}</p>
      </section>

      ${(c.verification_notes && c.verification_notes.length) ? `
        <section class="dossier-section">
          <h4>Verification Audit Notes</h4>
          <ul class="dossier-drivers-list">
            ${c.verification_notes.map((vn) => `<li>${escapeHtml(vn)}</li>`).join('')}
          </ul>
        </section>
      ` : ''}

      <!-- Primary Sources -->
      <section class="dossier-section">
        <h4>Primary Sources (${(c.sources || []).length})</h4>
        <ul class="sources-list">
          ${(c.sources || []).map((s) => `
            <li>
              <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeStr(s.title, s.url))}</a>
              <span class="muted-xs">${escapeHtml(safeStr(s.publication, ''))}${s.date ? ` · ${escapeHtml(s.date)}` : ''}</span>
            </li>
          `).join('')}
        </ul>
      </section>
    `;

    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    bodyEl.scrollTop = 0;

    const rangeToggleWrap = document.getElementById('dossier-range-toggle');
    if (rangeToggleWrap) {
      rangeToggleWrap.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          STATE.dossierRangeMode = btn.dataset.drange;
          rangeToggleWrap.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
          renderDossierCompanyChart(c);
        });
      });
    }

    const toggleWrap = document.getElementById('dossier-chart-toggle');
    if (toggleWrap) {
      toggleWrap.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          STATE.dossierChartMode = btn.dataset.dmode;
          toggleWrap.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
          renderDossierCompanyChart(c);
        });
      });
    }

    renderDossierCompanyChart(c);
  }

  function renderDossierCompanyChart(c) {
    if (!c) return;
    const chartDiv = document.getElementById('chart-company-dossier');
    if (!chartDiv) return;
    const p = getPalette();
    const allFh = c.financial_history || [];
    const winBounds = parseFinancialWindow(c.financial_window);
    const fh = (STATE.dossierRangeMode === 'window' && winBounds)
      ? allFh.filter((r) => r.year >= winBounds[0] && r.year <= winBounds[1])
      : allFh;
    const years = fh.map((r) => String(r.year));

    const isPct = STATE.dossierChartMode === 'pct';
    const revVals = fh.map((r) => isPct ? r.revenue_pct_gdp : r.revenue_usd_mn);
    const niVals = fh.map((r) => isPct ? null : r.net_income_usd_mn);
    const mcVals = fh.map((r) => isPct ? r.market_cap_pct_gdp : r.market_cap_usd_mn);
    const gdpVals = fh.map((r) => r.country_gdp_usd_bn);

    const hasRev = revVals.some(isFiniteNum);
    const hasNi = !isPct && niVals.some(isFiniteNum);
    const hasMc = mcVals.some(isFiniteNum);

    const traces = [];

    if (hasRev) {
      traces.push({
        name: isPct ? 'Revenue (% Home GDP)' : 'Revenue ($M USD)',
        type: 'bar',
        x: years,
        y: revVals,
        marker: { color: p.emerald, opacity: 0.84 },
        customdata: fh.map((r) => `<b>${r.year}</b> · ${escapeHtml(dataBasisBadge(r.data_basis).label)}<br>Revenue: <b>${escapeHtml(safeStr(r.revenue_nominal))}</b><br>Net Income: ${escapeHtml(safeStr(r.net_income_nominal))}<br>Rev % GDP: ${isFiniteNum(r.revenue_pct_gdp) ? fmtPct(r.revenue_pct_gdp, 3) : '—'}<br>Country GDP: ${escapeHtml(safeStr(r.country_gdp_nominal))}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    if (hasNi) {
      traces.push({
        name: 'Net Income ($M USD)',
        type: 'bar',
        x: years,
        y: niVals,
        marker: {
          color: niVals.map((v) => (isFiniteNum(v) && v < 0 ? p.crimson : p.amber)),
          opacity: 0.88
        },
        customdata: fh.map((r) => `<b>${r.year}</b> · ${escapeHtml(dataBasisBadge(r.data_basis).label)}<br>Net Income: <b>${escapeHtml(safeStr(r.net_income_nominal))}</b><br>Revenue: ${escapeHtml(safeStr(r.revenue_nominal))}<br>Country GDP: ${escapeHtml(safeStr(r.country_gdp_nominal))}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    if (hasMc) {
      traces.push({
        name: isPct ? 'Market Cap (% Home GDP)' : 'Market Cap ($M USD)',
        type: 'scatter',
        mode: 'lines+markers',
        x: years,
        y: mcVals,
        yaxis: ((hasRev || hasNi) && !isPct) ? 'y2' : 'y',
        line: { color: p.indigo, width: 2.6 },
        marker: { size: 8.5, color: p.indigo, line: { width: 1.2, color: p.paperBg } },
        connectgaps: false,
        customdata: fh.map((r) => `<b>${r.year}</b> · ${escapeHtml(dataBasisBadge(r.data_basis).label)}<br>Market Cap: <b>${escapeHtml(safeStr(r.market_cap_nominal))}</b><br>Mkt Cap % GDP: ${isFiniteNum(r.market_cap_pct_gdp) ? fmtPct(r.market_cap_pct_gdp, 2) : '—'}<br>Country GDP: ${escapeHtml(safeStr(r.country_gdp_nominal))}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    // Fallback for companies with only qualitative financials (e.g., Farnsworth)
    if (!hasRev && !hasNi && !hasMc) {
      traces.push({
        name: 'Contemporaneous Country GDP ($B)',
        type: 'bar',
        x: years,
        y: gdpVals,
        marker: { color: p.amber, opacity: 0.78 },
        customdata: fh.map((r) => `<b>${r.year}</b> · ${escapeHtml(dataBasisBadge(r.data_basis).label)}<br>Country GDP: <b>${escapeHtml(safeStr(r.country_gdp_nominal))}</b><br>Company Status: ${escapeHtml(safeStr(r.revenue_nominal))}<br>${escapeHtml(safeStr(r.notes, ''))}`),
        hovertemplate: '%{customdata}<extra></extra>'
      });
    }

    const useDualAxis = (hasRev || hasNi) && hasMc && !isPct;

    // Peak ±5 Yr window shading (in All Years mode) + Peak Year vertical dashed line
    const shapes = [];
    const annotations = [];

    if (winBounds && fh.length > 1) {
      const inWinIndices = fh
        .map((r, idx) => (r.year >= winBounds[0] && r.year <= winBounds[1] ? idx : -1))
        .filter((idx) => idx >= 0);
      if (inWinIndices.length >= 2) {
        shapes.push({
          type: 'rect',
          xref: 'x',
          yref: 'paper',
          x0: inWinIndices[0] - 0.45,
          x1: inWinIndices[inWinIndices.length - 1] + 0.45,
          y0: 0,
          y1: 1,
          fillcolor: STATE.theme === 'dark' ? 'rgba(129,140,248,0.08)' : 'rgba(55,48,163,0.055)',
          line: { width: 0 },
          layer: 'below'
        });
      }
    }

    if (isFiniteNum(c.peak_market_cap_year)) {
      const peakIdx = fh.findIndex((r) => r.year === c.peak_market_cap_year);
      if (peakIdx >= 0) {
        const alignRight = peakIdx >= Math.max(1, fh.length - 2);
        shapes.push({
          type: 'line',
          xref: 'x',
          yref: 'paper',
          x0: peakIdx,
          x1: peakIdx,
          y0: 0,
          y1: 1,
          line: { color: p.amber, width: 1.6, dash: 'dash' }
        });
        annotations.push({
          xref: 'x',
          yref: 'paper',
          x: peakIdx,
          y: 0.97,
          xanchor: alignRight ? 'right' : 'left',
          xshift: alignRight ? -6 : 6,
          yanchor: 'top',
          text: `<b>Peak (${c.peak_market_cap_year})</b>`,
          showarrow: false,
          bgcolor: p.paperBg,
          bordercolor: p.amber,
          borderwidth: 1,
          borderpad: 3,
          font: { size: 10, color: p.amber, family: 'JetBrains Mono, monospace' }
        });
      }
    }

    const layout = {
      height: 335,
      barmode: 'group',
      paper_bgcolor: p.paperBg,
      plot_bgcolor: p.paperBg,
      font: { family: 'Inter, sans-serif', color: p.ink, size: 11.5 },
      margin: { t: 46, r: useDualAxis ? 68 : 20, b: 44, l: 64 },
      legend: { orientation: 'h', y: 1.07, yanchor: 'bottom', x: 0, font: { size: 11 } },
      xaxis: { type: 'category', gridcolor: 'transparent', linecolor: p.zeroLine, tickfont: { size: 10.5 } },
      yaxis: {
        title: {
          text: (!hasRev && !hasNi && !hasMc)
            ? 'Country GDP ($B)'
            : (isPct ? '% of Home Country GDP' : (hasRev || hasNi ? 'Revenue / Net Income ($M USD)' : 'Market Cap ($M USD)')),
          font: { size: 11, color: p.muted }
        },
        ticksuffix: isPct ? '%' : '',
        tickprefix: isPct ? '' : '$',
        gridcolor: p.grid,
        zeroline: true,
        zerolinecolor: p.zeroLine,
        zerolinewidth: 1.4
      },
      shapes,
      annotations,
      hoverlabel: { bgcolor: '#1A1917', bordercolor: '#444', font: { color: '#FAF7F2', size: 12 } }
    };

    if (useDualAxis) {
      layout.yaxis2 = {
        title: { text: 'Market Cap ($M USD)', font: { size: 11, color: p.indigo } },
        overlaying: 'y',
        side: 'right',
        tickprefix: '$',
        showgrid: false,
        zeroline: false
      };
    }

    Plotly.newPlot(chartDiv, traces, layout, plotlyConfig());
  }

  function closeDossier() {
    const backdrop = document.getElementById('dossier-backdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    STATE.activeDossierId = null;
    if (document.getElementById('lightbox-backdrop').classList.contains('hidden')) {
      document.body.classList.remove('modal-open');
    }
  }

  /* ------------------------------------------------------------------------
     Section 7: The 7 Recurring Mechanisms
     ------------------------------------------------------------------------ */
  function renderMechanismsNav() {
    const nav = document.getElementById('mechanisms-nav');
    const mechs = STATE.data.boom_vs_bust_anatomy || [];
    nav.innerHTML = mechs.map((m, idx) => `
      <button type="button" class="mech-nav-btn ${idx === STATE.activeMechIdx ? 'active' : ''}" data-mech-idx="${idx}" role="tab" aria-selected="${idx === STATE.activeMechIdx}">
        <span class="mech-rank">0${m.rank}</span>
        <span class="mech-btn-title">${escapeHtml(m.title)}</span>
      </button>
    `).join('');

    nav.querySelectorAll('.mech-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.activeMechIdx = Number(btn.dataset.mechIdx);
        nav.querySelectorAll('.mech-nav-btn').forEach((b, i) => {
          b.classList.toggle('active', i === STATE.activeMechIdx);
          b.setAttribute('aria-selected', String(i === STATE.activeMechIdx));
        });
        renderMechanismDetail(STATE.activeMechIdx);
      });
    });
  }

  function renderMechanismDetail(idx) {
    const m = (STATE.data.boom_vs_bust_anatomy || [])[idx];
    if (!m) return;
    const el = document.getElementById('mechanism-detail');
    el.innerHTML = `
      <div class="era-eyebrow mono">RECURRING LAW #${m.rank} OF 7</div>
      <h3 class="era-panel-title">${escapeHtml(m.title)}</h3>
      <div class="mech-principle">${escapeHtml(m.core_principle)}</div>
      <p class="mech-explanation">${escapeHtml(m.mechanism_explanation)}</p>

      <div class="pattern-grid">
        <div class="pattern-box pattern-win">
          <div class="pattern-label">WINNERS PATTERN</div>
          <p>${escapeHtml(m.winners_pattern)}</p>
        </div>
        <div class="pattern-box pattern-lose">
          <div class="pattern-label">LOSERS PATTERN</div>
          <p>${escapeHtml(m.losers_pattern)}</p>
        </div>
      </div>

      <div class="ai-implication-box">
        <div class="card-kicker">2026 GENERATIVE AI IMPLICATION</div>
        <p>${escapeHtml(m.era_8_ai_implication)}</p>
      </div>

      <div class="subsection-head" style="margin-bottom:10px">
        <h4 class="sub-card-title">Historical Proof Points (Click any company for Dossier)</h4>
      </div>
      <div class="evidence-grid">
        ${(m.evidence || []).map((ev) => `
          <button type="button" class="evidence-card" data-ev-company="${escapeHtml(ev.company_id)}">
            <div class="ev-top">
              <span class="ev-name">${escapeHtml(ev.company_name)}</span>
              <span class="ev-year">${escapeHtml(ev.year)}</span>
            </div>
            <div class="ev-metric">${escapeHtml(ev.metric)}</div>
            <div class="ev-detail">${escapeHtml(ev.detail)}</div>
          </button>
        `).join('')}
      </div>
    `;

    el.querySelectorAll('.evidence-card').forEach((card) => {
      card.addEventListener('click', () => openDossier(card.dataset.evCompany));
    });
  }

  /* ------------------------------------------------------------------------
     Section 8: Archival Photo Gallery & Primary News Archive + Lightbox
     ------------------------------------------------------------------------ */
  function renderPhotoCardHtml(img, showEraBadge = true) {
    return `
      <article class="photo-card" data-photo-id="${escapeHtml(img.id)}" tabindex="0" role="button" aria-label="View archival photo: ${escapeHtml(img.title)}">
        <div class="photo-frame">
          <img
            src="${escapeHtml(img.image_url)}"
            alt="${escapeHtml(img.title)}"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            onerror="window.__handleImgError(this)"
          />
          <span class="photo-year-badge">${escapeHtml(img.year)}</span>
          ${showEraBadge ? `<span class="photo-era-badge">${escapeHtml(ERA_SHORT_NAMES[img.era_id] || img.era_name)}</span>` : ''}
        </div>
        <div class="photo-body">
          <div class="photo-title">${escapeHtml(img.title)}</div>
          <div class="photo-caption">${escapeHtml(img.caption)}</div>
          <div class="photo-credit">
            <span>${escapeHtml(img.license)}</span>
            <span>Wikimedia Commons ↗</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderNewsCardHtml(n) {
    return `
      <article class="news-card">
        <div class="news-meta">
          <span class="news-pub">${escapeHtml(n.publication)}</span>
          <span class="news-date">${escapeHtml(n.date)}</span>
        </div>
        <a class="news-headline" href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer">
          ${escapeHtml(n.headline)} ↗
        </a>
        <p class="news-sig">${escapeHtml(n.significance)}</p>
        <div class="news-tags">
          <span class="tag-chip mono">${escapeHtml(ERA_SHORT_NAMES[n.era_id] || n.era_name)}</span>
          ${(n.companies_referenced || []).slice(0, 4).map((co) => `<span class="tag-chip">${escapeHtml(co)}</span>`).join('')}
        </div>
      </article>
    `;
  }

  function bindPhotoCardClicks(container) {
    container.querySelectorAll('.photo-card').forEach((card) => {
      const open = () => openLightbox(card.dataset.photoId);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function openLightbox(photoId) {
    const img = (STATE.data.verified_media?.images || []).find((i) => i.id === photoId);
    if (!img) return;
    const lbImg = document.getElementById('lightbox-img');
    lbImg.src = img.image_url;
    lbImg.alt = img.title;
    document.getElementById('lightbox-eyebrow').textContent =
      `${safeStr(img.era_name).toUpperCase()} · ${img.year}`;
    document.getElementById('lightbox-title').textContent = img.title;
    document.getElementById('lightbox-caption').textContent = img.caption;
    document.getElementById('lightbox-meta').innerHTML = `
      <div><strong>Subject:</strong> ${escapeHtml(img.company_or_founder)}</div>
      <div><strong>License:</strong> ${escapeHtml(img.license)}</div>
      <div><strong>Attribution:</strong> ${escapeHtml(img.attribution)}</div>
      <div><a href="${escapeHtml(img.source_page_url)}" target="_blank" rel="noopener noreferrer">Inspect original file on Wikimedia Commons ↗</a></div>
    `;
    const backdrop = document.getElementById('lightbox-backdrop');
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeLightbox() {
    const backdrop = document.getElementById('lightbox-backdrop');
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    if (document.getElementById('dossier-backdrop').classList.contains('hidden')) {
      document.body.classList.remove('modal-open');
    }
  }

  function renderArchiveEraPills() {
    const container = document.getElementById('archive-era-pills');
    const eras = STATE.data.normalized_eras || [];
    container.innerHTML =
      `<button type="button" class="era-pill active" data-arch-era="all">All Eras</button>` +
      eras.map((e, i) => `<button type="button" class="era-pill" data-arch-era="${escapeHtml(e.id)}">Era ${i + 1}: ${escapeHtml(ERA_SHORT_NAMES[e.id])}</button>`).join('');

    container.querySelectorAll('.era-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.archiveEra = btn.dataset.archEra;
        container.querySelectorAll('.era-pill').forEach((b) => b.classList.toggle('active', b === btn));
        renderArchiveContent();
      });
    });
  }

  function renderArchiveContent() {
    const q = STATE.archiveSearch.trim().toLowerCase();
    const vm = STATE.data.verified_media || {};

    let imgs = vm.images || [];
    let news = vm.news_archive || [];

    if (STATE.archiveEra !== 'all') {
      imgs = imgs.filter((i) => i.era_id === STATE.archiveEra);
      news = news.filter((n) => n.era_id === STATE.archiveEra);
    }

    if (q) {
      imgs = imgs.filter((i) => `${i.title} ${i.caption} ${i.company_or_founder} ${i.era_name} ${i.year}`.toLowerCase().includes(q));
      news = news.filter((n) => `${n.headline} ${n.publication} ${n.significance} ${(n.companies_referenced || []).join(' ')} ${n.era_name}`.toLowerCase().includes(q));
    }

    const galleryEl = document.getElementById('full-photo-gallery');
    galleryEl.innerHTML = imgs.length
      ? imgs.map((img) => renderPhotoCardHtml(img, true)).join('')
      : '<p class="muted-sm">No archival photographs match this filter.</p>';
    bindPhotoCardClicks(galleryEl);

    const newsEl = document.getElementById('full-news-archive');
    newsEl.innerHTML = news.length
      ? news.map((n) => renderNewsCardHtml(n)).join('')
      : '<p class="muted-sm">No news clippings match this filter.</p>';
  }

  /* ------------------------------------------------------------------------
     Methodology & Data Verification Footer
     ------------------------------------------------------------------------ */
  function renderFooterMethodology() {
    const { metadata, verified_media: vm } = STATE.data;
    document.getElementById('footer-stamp').textContent =
      `As of ${safeStr(metadata.as_of_date)} · Schema v${safeStr(metadata.schema_version)} · ${metadata.total_companies} Companies · ${metadata.total_financial_history_rows} Financial Snapshots`;

    const listEl = document.getElementById('methodology-notes-list');
    listEl.innerHTML = (metadata.methodology_and_comparability_notes || [])
      .map((n) => `<li>${escapeHtml(n)}</li>`)
      .join('');

    const summary = metadata.verifier_corrections_applied_summary || {};
    const labelMap = {
      era_8_verified_updates: 'Era 8 Verified Live Updates (Dec 2026)',
      high_severity_fixes: 'High-Severity Normalization Fixes',
      medium_fact_fixes: 'Fact-Checked Historical Corrections',
      schema_normalizations: 'Schema Normalizations Applied'
    };
    const verifierBox = document.getElementById('verifier-summary-box');
    verifierBox.innerHTML = Object.entries(summary)
      .map(([k, vals]) => `
        <div class="verifier-group">
          <strong>${escapeHtml(labelMap[k] || k)}:</strong>
          ${escapeHtml(Array.isArray(vals) ? vals.join(' · ') : String(vals))}
        </div>
      `).join('');

    document.getElementById('media-audit-summary').textContent = safeStr(vm?.media_audit_summary);
  }

  /* ------------------------------------------------------------------------
     Global Event Listeners
     ------------------------------------------------------------------------ */
  function bindGlobalEvents() {
    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // Chart #1 mode toggles
    document.querySelectorAll('[data-gdp-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.gdpMode = btn.dataset.gdpMode;
        document.querySelectorAll('[data-gdp-mode]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderMacroGdpChart();
      });
    });

    document.getElementById('toggle-small-econ').addEventListener('change', (e) => {
      STATE.includeSmallEcon = e.target.checked;
      renderMacroGdpChart();
    });

    // Cross-Era Comparison Table sorting
    document.querySelectorAll('#cross-era-table th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.crossSort;
        if (STATE.crossEraSortKey === key) {
          STATE.crossEraSortDir = STATE.crossEraSortDir === 'asc' ? 'desc' : 'asc';
        } else {
          STATE.crossEraSortKey = key;
          STATE.crossEraSortDir = (key === 'era_id' || key === 'peak_year') ? 'asc' : 'desc';
        }
        renderCrossEraTable();
      });
    });

    // Chart #2 toggles
    document.querySelectorAll('[data-matrix-y]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.matrixY = btn.dataset.matrixY;
        document.querySelectorAll('[data-matrix-y]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        renderOptimismMatrixChart();
      });
    });

    document.getElementById('matrix-era-filter').addEventListener('change', (e) => {
      STATE.matrixEra = e.target.value;
      renderOptimismMatrixChart();
    });

    // Chart #3 drawdown filters
    document.getElementById('dd-era-filter').addEventListener('change', (e) => {
      STATE.ddEra = e.target.value;
      renderDrawdownChart();
    });

    document.getElementById('dd-arch-filter').addEventListener('change', (e) => {
      STATE.ddArch = e.target.value;
      renderArchetypeCards();
      renderDrawdownChart();
    });

    document.getElementById('dd-reset-btn').addEventListener('click', () => {
      STATE.ddEra = 'all';
      STATE.ddArch = 'all';
      document.getElementById('dd-era-filter').value = 'all';
      document.getElementById('dd-arch-filter').value = 'all';
      renderArchetypeCards();
      renderDrawdownChart();
    });

    // Ledger search, filters, and sorting
    document.getElementById('ledger-search').addEventListener('input', (e) => {
      STATE.ledgerSearch = e.target.value;
      renderLedgerTable();
    });
    document.getElementById('ledger-era-filter').addEventListener('change', (e) => {
      STATE.ledgerEra = e.target.value;
      renderLedgerTable();
    });
    document.getElementById('ledger-arch-filter').addEventListener('change', (e) => {
      STATE.ledgerArch = e.target.value;
      renderLedgerTable();
    });
    document.getElementById('ledger-outcome-filter').addEventListener('change', (e) => {
      STATE.ledgerOutcome = e.target.value;
      renderLedgerTable();
    });
    document.getElementById('ledger-founder-filter').addEventListener('change', (e) => {
      STATE.ledgerFounder = e.target.value;
      renderLedgerTable();
    });
    document.getElementById('ledger-reset-btn').addEventListener('click', () => {
      STATE.ledgerSearch = '';
      STATE.ledgerEra = 'all';
      STATE.ledgerArch = 'all';
      STATE.ledgerOutcome = 'all';
      STATE.ledgerFounder = 'all';
      document.getElementById('ledger-search').value = '';
      document.getElementById('ledger-era-filter').value = 'all';
      document.getElementById('ledger-arch-filter').value = 'all';
      document.getElementById('ledger-outcome-filter').value = 'all';
      document.getElementById('ledger-founder-filter').value = 'all';
      renderLedgerTable();
    });

    document.querySelectorAll('#master-ledger-table th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (STATE.ledgerSortKey === key) {
          STATE.ledgerSortDir = STATE.ledgerSortDir === 'asc' ? 'desc' : 'asc';
        } else {
          STATE.ledgerSortKey = key;
          STATE.ledgerSortDir = (key === 'name' || key === 'era_id' || key === 'founders') ? 'asc' : 'desc';
        }
        renderLedgerTable();
      });
    });

    // Archive view switcher & search
    document.querySelectorAll('[data-archive-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.archiveView = btn.dataset.archiveView;
        document.querySelectorAll('[data-archive-view]').forEach((b) => {
          const act = b === btn;
          b.classList.toggle('active', act);
          b.setAttribute('aria-selected', String(act));
        });
        document.getElementById('archive-photos-panel').classList.toggle('hidden', STATE.archiveView !== 'photos');
        document.getElementById('archive-news-panel').classList.toggle('hidden', STATE.archiveView !== 'news');
      });
    });

    document.getElementById('archive-search').addEventListener('input', (e) => {
      STATE.archiveSearch = e.target.value;
      renderArchiveContent();
    });

    // Modal closing
    document.getElementById('dossier-close-btn').addEventListener('click', closeDossier);
    document.getElementById('dossier-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'dossier-backdrop') closeDossier();
    });

    document.getElementById('lightbox-close-btn').addEventListener('click', closeLightbox);
    document.getElementById('lightbox-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox-backdrop') closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('lightbox-backdrop').classList.contains('hidden')) {
          closeLightbox();
        } else if (!document.getElementById('dossier-backdrop').classList.contains('hidden')) {
          closeDossier();
        }
      }
    });

    // Resize Plotly charts smoothly
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        ['chart-macro-gdp', 'chart-pp-scatter', 'chart-optimism-matrix', 'chart-drawdowns', 'chart-era-timeseries', 'chart-company-dossier']
          .forEach((id) => {
            const el = document.getElementById(id);
            if (el && el.data) Plotly.Plots.resize(el);
          });
      }, 150);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
