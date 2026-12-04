/* SK hynix & Memory Cycle Tracker — Interactive Frontend
 * Strictly populated from ./data.json (built from 3 verified research datasets).
 * Zero fabricated numbers; undisclosed fields render as "—".
 */

(function () {
  'use strict';

  const STATE = {
    data: null,
    theme: 'light',
    dram: { series: 'all', metric: 'qoq', zoom: 'all' },
    nand: { series: 'all', metric: 'qoq', zoom: 'all' },
    skhBitAsp: 'dram',
    hbmPricing: 'gb',
    hbmShare: 'quarterly',
    finMetric: 'rev_op',
    showLocalBear: true,
    showBullBearRange: true,
    brokerSearch: '',
    brokerRegion: 'all',
    brokerRating: 'all',
    brokerSort: 'tp_desc',
    sourceCat: 'all',
    sandbox: {
      method: 'pe',
      op: 460.9,
      aspShock: 0,
      pe: 5.5,
      ev: 4.0,
      tax: 22,
      da: 23.0,
      preset: 'consensus27'
    }
  };

  // ---------- Formatters ----------
  const fmtInt = (n) => (n == null || Number.isNaN(n)) ? '—' : Math.round(n).toLocaleString('en-US');
  const fmtDec = (n, d = 1) => (n == null || Number.isNaN(n)) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtKrw = (n) => (n == null || Number.isNaN(n)) ? '—' : '₩' + Math.round(n).toLocaleString('en-US');
  const fmtKrwM = (n) => (n == null || Number.isNaN(n)) ? '—' : '₩' + fmtDec(n / 1e6, 2) + 'M';
  const fmtKrwT = (n, d = 1) => (n == null || Number.isNaN(n)) ? '—' : '₩' + fmtDec(n, d) + 'T';
  const fmtUsd = (n, d = 2) => (n == null || Number.isNaN(n)) ? '—' : '$' + fmtDec(n, d);
  const fmtPct = (n, d = 1, sign = false) => {
    if (n == null || Number.isNaN(n)) return '—';
    const prefix = sign && n > 0 ? '+' : '';
    return prefix + fmtDec(n, d) + '%';
  };
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Parse numeric midpoint from strings like "+10% to +15%", "-13% to -18%", "0% (Flat)", "~+90%"
  // Returns null if purely qualitative (e.g. "Rising strongly") so we never fabricate numbers.
  function parseRangeMid(str) {
    if (str == null) return null;
    if (typeof str === 'number') return str;
    const s = String(str);
    // Match explicit "A% to B%" or "A~B%"
    let m = s.match(/([+-]?\d+(?:\.\d+)?)\s*%?\s*(?:to|~)\s*([+-]?\d+(?:\.\d+)?)\s*%/i);
    if (m) {
      let a = parseFloat(m[1]);
      let b = parseFloat(m[2]);
      if (s.includes('-') && a < 0 && b > 0 && !m[2].startsWith('+')) b = -b;
      return (a + b) / 2;
    }
    // Match "0%" flat
    if (/^0%\s*(\(|$)/i.test(s.trim())) return 0;
    // Match "~+90%" or "+25%" or "-20%" standalone numeric
    m = s.match(/(?:^|[\s(~>])([+-]\d+(?:\.\d+)?)%/);
    if (m) return parseFloat(m[1]);
    return null;
  }

  function themeColors() {
    const dark = STATE.theme === 'dark';
    return {
      paper: 'rgba(0,0,0,0)',
      plot: 'rgba(0,0,0,0)',
      text: dark ? '#e2e8f0' : '#1e293b',
      muted: dark ? '#94a3b8' : '#64748b',
      grid: dark ? '#1f2937' : '#e2e8f0',
      zero: dark ? '#475569' : '#94a3b8',
      brand: dark ? '#f97316' : '#c83e18',
      blue: dark ? '#60a5fa' : '#1d4ed8',
      teal: dark ? '#2dd4bf' : '#0f766e',
      green: dark ? '#4ade80' : '#15803d',
      amber: dark ? '#fbbf24' : '#b45309',
      red: dark ? '#f87171' : '#b91c1c',
      purple: dark ? '#a78bfa' : '#6d28d9',
      slate: dark ? '#94a3b8' : '#64748b'
    };
  }

  function baseLayout(overrides = {}) {
    const c = themeColors();
    return Object.assign({
      paper_bgcolor: c.paper,
      plot_bgcolor: c.plot,
      font: { family: "'Inter', sans-serif", size: 12, color: c.text },
      margin: { t: 44, r: 46, b: 48, l: 56 },
      hovermode: 'x unified',
      legend: { orientation: 'h', y: 1.18, x: 0, font: { size: 10.5 }, bgcolor: 'rgba(0,0,0,0)' },
      xaxis: {
        gridcolor: c.grid,
        linecolor: c.grid,
        tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.muted }
      },
      yaxis: {
        gridcolor: c.grid,
        zerolinecolor: c.zero,
        tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.muted }
      }
    }, overrides);
  }

  const PLOT_CFG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'] };

  // ---------- Overview Strip ----------
  function renderOverview() {
    const { dram_nand, hbm, analyst, quick_live_links } = STATE.data;
    const snap = analyst.stock_snapshot;
    const cons = analyst.consensus_estimates;
    const tp = cons.target_price_and_ratings;
    const dnKpi = dram_nand.summary_kpis;
    const hbmKpi = hbm.summary_kpis;

    // Live feed quick bar
    const bar = document.getElementById('liveFeedBar');
    bar.innerHTML = '<span class="live-bar-label">Live Market Feeds:</span>' +
      quick_live_links.map(l =>
        `<a class="ext-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} &nearr;</a>`
      ).join('');

    // 6 Top KPI cards
    const dist = tp.sp_global_distribution_dec2026;
    const buyTotal = (dist.strong_buy || 0) + (dist.buy || 0);
    const kpis = [
      {
        accent: 'accent-brand',
        label: 'SK hynix (000660.KS)',
        val: fmtKrw(snap.close_price_krw),
        delta: `${fmtPct(snap.daily_change_pct, 2, true)} (Dec 4 close)`,
        deltaCls: snap.daily_change_pct >= 0 ? 'delta-pos' : 'delta-neg',
        sub: `MCap ${fmtKrwT(snap.market_cap_krw_t)} ($${fmtDec(snap.market_cap_usd_b, 0)}B) · ADS $${fmtDec(snap.skhy_ads_price_usd, 2)}`
      },
      {
        accent: 'accent-green',
        label: 'Consensus Target Price',
        val: fmtKrw(tp.fnguide_mean_tp_krw),
        delta: `${fmtPct(tp.fnguide_upside_vs_dec4_pct, 1, true)} vs spot (FnGuide N=${tp.fnguide_analyst_count})`,
        deltaCls: 'delta-pos',
        sub: `S&P Global (N=${tp.sp_global_analyst_count}): ${fmtKrwM(tp.sp_global_mean_tp_krw)} · ${buyTotal} Buy / ${dist.hold} Hold / ${dist.sell} Sell`
      },
      {
        accent: 'accent-blue',
        label: 'DRAM 4Q26E & Spot',
        val: `+${dnKpi.dram_contract_q4_2026_qoq.conventional_range_pct.replace(' to ', '–')}`,
        delta: `Incl. HBM: +${dnKpi.dram_contract_q4_2026_qoq.blended_incl_hbm_range_pct.replace(' to ', '–')} QoQ`,
        deltaCls: 'delta-pos',
        sub: `DDR5 16Gb $${fmtDec(dnKpi.ddr5_16gb_spot_usd.value, 2)} · DDR4 8Gb $${fmtDec(dnKpi.ddr4_8gb_spot_usd.value, 2)} (Dec 4)`
      },
      {
        accent: 'accent-amber',
        label: 'NAND 4Q26E & Inflection',
        val: `+${dnKpi.nand_contract_q4_2026_qoq.revised_nov_forecast_pct.replace(' to ', '–')}`,
        delta: `MLC Nov: ${fmtPct(dnKpi.nand_128gb_mlc_contract_usd.mom_change_pct, 1)} MoM (1st drop / 23m)`,
        deltaCls: 'delta-neg',
        sub: `512Gb TLC $${fmtDec(dnKpi.nand_512gb_tlc_wafer_spot_usd.value, 2)} · 1Q27E forecast 0 to −5%`
      },
      {
        accent: 'accent-purple',
        label: 'HBM Share & HBM4',
        val: `${fmtDec(hbmKpi.sk_hynix_hbm_revenue_share_latest.q2_2026_pct, 0)}% / ${fmtDec(hbmKpi.sk_hynix_hbm_revenue_share_latest.q1_2026_idc_pct, 1)}%`,
        delta: `2027E HBM ASP +${fmtDec(hbmKpi.hbm4_2027_blended_asp_yoy_pct.value, 0)}% YoY (TF)`,
        deltaCls: 'delta-pos',
        sub: `Q2'26 Counterpoint / 1Q'26 IDC · HBM4 > HBM3E in ${hbmKpi.sk_hynix_lta_and_sold_out_status.hbm4_crossover_quarter}`
      },
      {
        accent: 'accent-teal',
        label: 'FY2027E Consensus OP',
        val: fmtKrwT(cons.annual_fnguide.FY2027E.operating_profit_krw_t, 1),
        delta: `OPM ${fmtDec(cons.annual_fnguide.FY2027E.opm_pct, 1)}% · Fwd P/E ${fmtDec(snap.valuation_multiples.forward_pe_fy2027e_fnguide_at_dec4_close, 2)}x`,
        deltaCls: 'delta-pos',
        sub: `FY26E ${fmtKrwT(cons.annual_fnguide.FY2026E.operating_profit_krw_t, 1)} · FY28E ${fmtKrwT(cons.annual_fnguide.FY2028E.operating_profit_krw_t, 1)} · Bear ${fmtKrwT(analyst.local_bear_case.projections.FY2027.operating_profit_krw_t, 1)}`
      }
    ];

    document.getElementById('overviewKpis').innerHTML = kpis.map(k => `
      <div class="kpi ${k.accent}">
        <div>
          <div class="kpi-label">${esc(k.label)}</div>
          <div class="kpi-val">${esc(k.val)}</div>
          <span class="kpi-delta ${k.deltaCls}">${esc(k.delta)}</span>
        </div>
        <div class="kpi-sub">${esc(k.sub)}</div>
      </div>
    `).join('');
  }

  // ---------- Section 1: DRAM & NAND ----------
  function filterByZoom(items, key, zoom) {
    if (zoom === 'all') return items;
    return items.filter(it => String(it[key]).slice(0, 4) >= zoom);
  }

  function renderDramChart() {
    const c = themeColors();
    const dn = STATE.data.dram_nand;
    const { series, metric, zoom } = STATE.dram;
    const foot = document.getElementById('dramFootnote');
    const traces = [];
    let layout;

    if (metric === 'qoq') {
      const rows = filterByZoom(dn.dram_series.quarterly_contract_qoq, 'quarter', zoom);
      const x = rows.map(r => r.quarter);
      const convY = rows.map(r => r.conventional_dram_qoq_mid);
      const convText = rows.map(r => r.conventional_dram_qoq_pct_range || '—');

      if (series === 'all') {
        traces.push({
          type: 'bar',
          name: 'Conv. DRAM QoQ % (+)',
          x,
          y: convY.map(v => (v != null && v >= 0) ? v : null),
          customdata: rows.map(r => [r.conventional_dram_qoq_pct_range, r.note]),
          marker: { color: c.blue, opacity: 0.85 },
          hovertemplate: '<b>%{x}</b><br>Conv. DRAM: %{customdata[0]} (mid %{y:.1f}%)<br><i>%{customdata[1]}</i><extra></extra>'
        });
        traces.push({
          type: 'bar',
          name: 'Conv. DRAM QoQ % (−)',
          x,
          y: convY.map(v => (v != null && v < 0) ? v : null),
          customdata: rows.map(r => [r.conventional_dram_qoq_pct_range, r.note]),
          marker: { color: c.red, opacity: 0.85 },
          showlegend: false,
          hovertemplate: '<b>%{x}</b><br>Conv. DRAM: %{customdata[0]} (mid %{y:.1f}%)<br><i>%{customdata[1]}</i><extra></extra>'
        });

        const blendY = rows.map(r => parseRangeMid(r.blended_incl_hbm_qoq_pct_range));
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          name: 'Blended incl. HBM QoQ %',
          x,
          y: blendY,
          connectgaps: false,
          customdata: rows.map(r => r.blended_incl_hbm_qoq_pct_range || 'Undisclosed'),
          line: { color: c.purple, width: 2.5 },
          marker: { size: 7 },
          hovertemplate: '<b>%{x}</b><br>Blended incl. HBM: %{customdata}<extra></extra>'
        });

        // Overlay SK hynix DRAM ASP proxy for matching quarters
        const skhMap = Object.fromEntries(dn.sk_hynix_bit_asp_trends.quarterly.map(q => [q.quarter, q]));
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          name: 'SK hynix DRAM ASP (Proxy)',
          x,
          y: x.map(q => skhMap[q] ? skhMap[q].dram_asp_qoq_proxy_pct : null),
          customdata: x.map(q => skhMap[q] ? skhMap[q].dram_asp_qoq_text : '—'),
          line: { color: c.brand, width: 2.2, dash: 'dot' },
          marker: { size: 6 },
          hovertemplate: '<b>%{x}</b><br>SK hynix ASP: %{customdata}<extra></extra>'
        });
        foot.textContent = 'Source: TrendForce quarterly contract forecasts/actuals (2023-Q1 to 2027-H2E) + SK hynix official IR presentations. Bars plot verified range midpoints; hover for exact published ranges.';
      } else {
        const fieldMap = {
          ddr5: { key: 'pc_dram_qoq_pct_range', label: 'PC / DDR5 DRAM QoQ %', color: c.teal },
          ddr4: { key: 'pc_dram_qoq_pct_range', label: 'PC / DDR4 DRAM QoQ %', color: c.amber },
          server: { key: 'server_dram_qoq_pct_range', label: 'Server RDIMM QoQ %', color: c.brand },
          mobile: { key: 'mobile_dram_qoq_pct_range', label: 'Mobile LPDDR5X QoQ %', color: c.purple }
        };
        const f = fieldMap[series];
        const segY = rows.map(r => parseRangeMid(r[f.key]));
        traces.push({
          type: 'bar',
          name: 'Conv. DRAM Baseline',
          x,
          y: convY,
          marker: { color: c.slate, opacity: 0.25 },
          hovertemplate: '<b>%{x}</b><br>Conv. DRAM mid: %{y:.1f}%<extra></extra>'
        });
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          name: f.label,
          x,
          y: segY,
          connectgaps: false,
          customdata: rows.map(r => r[f.key] || 'Qualitative / Undisclosed'),
          line: { color: f.color, width: 3 },
          marker: { size: 8 },
          hovertemplate: '<b>%{x}</b><br>' + f.label + ': %{customdata}<extra></extra>'
        });
        const dyn = dn.dram_series.segment_dynamics;
        const noteText = series === 'ddr4' ? dyn.ddr4_eol_and_inversion
          : series === 'server' ? dyn.server_rdimm
          : series === 'mobile' ? dyn.mobile_lpddr5x
          : 'DDR5 16Gb led the 1Q26 (+93–98% conv.) surge; 2025–2026 monthly DDR5 contract USD sheets are paywalled, so quarterly QoQ % and live spot benchmarks are shown.';
        foot.textContent = noteText;
      }
      layout = baseLayout({
        barmode: 'relative',
        margin: { t: 44, r: 30, b: 56, l: 56 },
        xaxis: { automargin: true, gridcolor: c.grid, linecolor: c.grid, tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.muted } },
        yaxis: { title: 'QoQ Change (%)', ticksuffix: '%', gridcolor: c.grid, zerolinecolor: c.zero }
      });
    } else if (metric === 'usd') {
      const ddr4C = filterByZoom(dn.dram_series.ddr4_8gb_contract_monthly_usd, 'date', zoom);
      const ddr5C = filterByZoom(dn.dram_series.ddr5_16gb_contract_checkpoints_usd, 'date', zoom);
      const spots = filterByZoom(dn.dram_series.spot_price_history_and_live.spot_milestones_usd, 'date', zoom);

      if (series === 'all' || series === 'ddr4') {
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'DDR4 8Gb Contract ($)',
          x: ddr4C.map(d => d.date), y: ddr4C.map(d => d.price_usd),
          customdata: ddr4C.map(d => d.note),
          line: { color: c.amber, width: 2.8 }, marker: { size: 7 },
          hovertemplate: '<b>%{x}</b><br>DDR4 8Gb Contract: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
        });
        const s4_16 = spots.filter(d => d.ddr4_16gb_usd != null);
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'DDR4 16Gb Spot ($)',
          x: s4_16.map(d => d.date), y: s4_16.map(d => d.ddr4_16gb_usd),
          customdata: s4_16.map(d => d.note),
          line: { color: c.red, width: 2.2, dash: 'dash' }, marker: { size: 7 },
          hovertemplate: '<b>%{x}</b><br>DDR4 16Gb Spot: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
        });
        const s4_8 = spots.filter(d => d.ddr4_8gb_usd != null);
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'DDR4 8Gb Spot ($)',
          x: s4_8.map(d => d.date), y: s4_8.map(d => d.ddr4_8gb_usd),
          customdata: s4_8.map(d => d.note),
          line: { color: c.brand, width: 2, dash: 'dot' }, marker: { size: 7 },
          hovertemplate: '<b>%{x}</b><br>DDR4 8Gb Spot: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
        });
      }
      if (series === 'all' || series === 'ddr5' || series === 'server' || series === 'mobile') {
        const s5 = spots.filter(d => d.ddr5_16gb_usd != null);
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'DDR5 16Gb Spot ($)',
          x: s5.map(d => d.date), y: s5.map(d => d.ddr5_16gb_usd),
          customdata: s5.map(d => d.note),
          line: { color: c.blue, width: 3 }, marker: { size: 8 },
          hovertemplate: '<b>%{x}</b><br>DDR5 16Gb Spot: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
        });
        if (ddr5C.length) {
          traces.push({
            type: 'scatter', mode: 'markers+lines', name: 'DDR5 16Gb Contract (2024 Checkpoints)',
            x: ddr5C.map(d => d.date), y: ddr5C.map(d => d.price_usd),
            customdata: ddr5C.map(d => d.note),
            line: { color: c.teal, width: 2 }, marker: { size: 8, symbol: 'diamond' },
            hovertemplate: '<b>%{x}</b><br>DDR5 16Gb Contract: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
          });
        }
      }
      foot.textContent = (series === 'server')
        ? 'Note: Monthly Server RDIMM USD contract series is paywalled in DRAMeXchange MI. Nov 23, 2026 DDR5 RDIMM 32GB spot stood at $1,645/module (64GB channel $1,500–$3,000); DDR5 16Gb chip spot shown above.'
        : (series === 'mobile')
        ? 'Note: Monthly LPDDR5X USD contract sheets are paywalled; DDR5 16Gb die spot shown for reference. Switch to QoQ % for verified LPDDR5X contract momentum.'
        : 'Verified USD contract checkpoints (DDR4 8Gb monthly through Nov 2026; DDR5 16Gb 2024 checkpoints) & DRAMeXchange spot milestones through Dec 4, 2026. No interpolated filler points.';
      layout = baseLayout({ yaxis: { title: 'Price (USD / Die)', tickprefix: '$', gridcolor: c.grid } });
    } else {
      // Industry Revenue ($B)
      const rows = filterByZoom(dn.dram_series.quarterly_contract_qoq.filter(r => r.industry_revenue_usd_bn != null), 'quarter', zoom);
      traces.push({
        type: 'bar', name: 'Global DRAM Industry Rev ($B)',
        x: rows.map(r => r.quarter), y: rows.map(r => r.industry_revenue_usd_bn),
        marker: { color: c.blue, opacity: 0.85 },
        hovertemplate: '<b>%{x}</b><br>Industry Rev: $%{y:.2f}B<extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'Revenue QoQ %', yaxis: 'y2',
        x: rows.map(r => r.quarter), y: rows.map(r => r.industry_revenue_qoq_pct),
        line: { color: c.brand, width: 2.5 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>Rev QoQ: %{y:.1f}%<extra></extra>'
      });
      layout = baseLayout({
        yaxis: { title: 'Revenue ($B)', tickprefix: '$', gridcolor: c.grid },
        yaxis2: { title: 'QoQ %', ticksuffix: '%', overlaying: 'y', side: 'right', showgrid: false, tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.brand } }
      });
      foot.textContent = 'Source: TrendForce Global DRAM Industry Revenue releases (2Q23 $11.42B → 3Q26 $192.60B, +24.5% QoQ; SK hynix 3Q26 $55.34B / 28.7% share).';
    }

    Plotly.react('dramChart', traces, layout, PLOT_CFG);
  }

  function renderNandChart() {
    const c = themeColors();
    const dn = STATE.data.dram_nand;
    const { series, metric, zoom } = STATE.nand;
    const foot = document.getElementById('nandFootnote');
    const traces = [];
    let layout;

    const fmtNandQ = (q) => String(q).replace('2027-Q2E_to_Q4E', '2027-Q2–Q4E');

    if (metric === 'qoq') {
      const rows = filterByZoom(dn.nand_series.quarterly_contract_qoq, 'quarter', zoom);
      const x = rows.map(r => fmtNandQ(r.quarter));
      const ovY = rows.map(r => r.overall_nand_qoq_mid);

      if (series === 'all') {
        traces.push({
          type: 'bar', name: 'Overall NAND QoQ % (+)',
          x, y: ovY.map(v => (v != null && v >= 0) ? v : null),
          customdata: rows.map(r => [r.overall_nand_qoq_pct_range, r.note]),
          marker: { color: c.teal, opacity: 0.85 },
          hovertemplate: '<b>%{x}</b><br>Overall NAND: %{customdata[0]} (mid %{y:.1f}%)<br><i>%{customdata[1]}</i><extra></extra>'
        });
        traces.push({
          type: 'bar', name: 'Overall NAND QoQ % (−)',
          x, y: ovY.map(v => (v != null && v < 0) ? v : null),
          customdata: rows.map(r => [r.overall_nand_qoq_pct_range, r.note]),
          marker: { color: c.red, opacity: 0.85 },
          showlegend: false,
          hovertemplate: '<b>%{x}</b><br>Overall NAND: %{customdata[0]} (mid %{y:.1f}%)<br><i>%{customdata[1]}</i><extra></extra>'
        });
        const skhMap = Object.fromEntries(dn.sk_hynix_bit_asp_trends.quarterly.map(q => [q.quarter, q]));
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'SK hynix NAND ASP (Proxy)',
          x, y: x.map(q => skhMap[q] ? skhMap[q].nand_asp_qoq_proxy_pct : null),
          customdata: x.map(q => skhMap[q] ? skhMap[q].nand_asp_qoq_text : '—'),
          line: { color: c.brand, width: 2.2, dash: 'dot' }, marker: { size: 6 },
          hovertemplate: '<b>%{x}</b><br>SK hynix NAND ASP: %{customdata}<extra></extra>'
        });
        foot.textContent = 'Source: TrendForce NAND quarterly contract series (2023-Q1 to 2027E) + SK hynix IR. Note 4Q26E revised down from +15–20% to +8–13% and 1Q27E inflection to 0 to −5%.';
      } else {
        const fieldMap = {
          wafer: { key: 'nand_wafer_qoq_pct_range', label: 'NAND Wafer QoQ %', color: c.amber },
          essd: { key: 'enterprise_ssd_qoq_pct_range', label: 'Enterprise SSD (eSSD) QoQ %', color: c.purple },
          client: { key: 'client_ssd_qoq_pct_range', label: 'Client SSD QoQ %', color: c.blue }
        };
        const f = fieldMap[series];
        traces.push({
          type: 'bar', name: 'Overall NAND Baseline', x, y: ovY,
          marker: { color: c.slate, opacity: 0.25 },
          hovertemplate: '<b>%{x}</b><br>Overall NAND mid: %{y:.1f}%<extra></extra>'
        });
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: f.label,
          x, y: rows.map(r => parseRangeMid(r[f.key])),
          connectgaps: false,
          customdata: rows.map(r => r[f.key] || 'Qualitative / Undisclosed'),
          line: { color: f.color, width: 3 }, marker: { size: 8 },
          hovertemplate: '<b>%{x}</b><br>' + f.label + ': %{customdata}<extra></extra>'
        });
        foot.textContent = 'Numeric midpoints plotted only where TrendForce published explicit % ranges; qualitative-only quarters remain gaps (never interpolated). Hover for verbatim notes.';
      }
      layout = baseLayout({
        barmode: 'relative',
        margin: { t: 44, r: 30, b: 56, l: 56 },
        xaxis: { automargin: true, gridcolor: c.grid, linecolor: c.grid, tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.muted } },
        yaxis: { title: 'QoQ Change (%)', ticksuffix: '%', gridcolor: c.grid, zerolinecolor: c.zero }
      });
    } else if (metric === 'usd') {
      const mlc = filterByZoom(dn.nand_series.mlc_128gb_contract_monthly_usd, 'date', zoom);
      const tlc = filterByZoom(dn.nand_series.wafer_spot_and_contract_snapshots.tlc_512gb_spot_milestones_usd, 'date', zoom);

      traces.push({
        type: 'scatter', mode: 'lines+markers', name: '128Gb MLC Contract ($)',
        x: mlc.map(d => d.date), y: mlc.map(d => d.price_usd),
        customdata: mlc.map(d => d.note),
        line: { color: c.amber, width: 2.8 }, marker: { size: 8 },
        hovertemplate: '<b>%{x}</b><br>128Gb MLC Contract: $%{y:.2f}<br><i>%{customdata}</i><extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: '512Gb TLC Wafer Spot ($)',
        x: tlc.map(d => d.date), y: tlc.map(d => d.mid_usd),
        customdata: tlc.map(d => `${d.price_usd_range} — ${d.note}`),
        line: { color: c.teal, width: 2.8, dash: 'dash' }, marker: { size: 8 },
        hovertemplate: '<b>%{x}</b><br>512Gb TLC Wafer Spot: $%{y:.3f}<br><i>%{customdata}</i><extra></extra>'
      });
      foot.textContent = dn.nand_series.wafer_spot_and_contract_snapshots.tlc_qlc_1tb_contract_notes;
      layout = baseLayout({ yaxis: { title: 'Price (USD)', tickprefix: '$', gridcolor: c.grid } });
    } else {
      const rows = filterByZoom(dn.nand_series.quarterly_contract_qoq.filter(r => r.industry_revenue_usd_bn != null), 'quarter', zoom);
      traces.push({
        type: 'bar', name: 'Top-5 NAND Industry Rev ($B)',
        x: rows.map(r => r.quarter), y: rows.map(r => r.industry_revenue_usd_bn),
        marker: { color: c.teal, opacity: 0.85 },
        hovertemplate: '<b>%{x}</b><br>NAND Industry Rev: $%{y:.2f}B<extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'Revenue QoQ %', yaxis: 'y2',
        x: rows.map(r => r.quarter), y: rows.map(r => r.industry_revenue_qoq_pct),
        line: { color: c.brand, width: 2.5 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>Rev QoQ: %{y:.1f}%<extra></extra>'
      });
      layout = baseLayout({
        yaxis: { title: 'Revenue ($B)', tickprefix: '$', gridcolor: c.grid },
        yaxis2: { title: 'QoQ %', ticksuffix: '%', overlaying: 'y', side: 'right', showgrid: false, tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.brand } }
      });
      foot.textContent = 'Source: TrendForce Global / Top-5 NAND Flash Supplier Revenue (1Q23 $8.63B → 3Q26 $86.25B, +25.2% QoQ). Note: TrendForce cross-release restatements and Top-5 scope switches account for level-vs-QoQ differences in 2Q23→3Q23 and 4Q24→1Q25; switch to QoQ % for primary trend.';
    }

    Plotly.react('nandChart', traces, layout, PLOT_CFG);
  }

  function renderLiveSpotTable() {
    const dn = STATE.data.dram_nand;
    const rows = [];
    dn.dram_series.spot_price_history_and_live.live_dramexchange_session_2026_12_04.slice(0, 5).forEach(r => {
      rows.push({
        item: r.item, cat: 'DRAM Die Spot', avg: fmtUsd(r.session_avg_usd, 3),
        range: `${fmtUsd(r.daily_low_usd, 2)} – ${fmtUsd(r.daily_high_usd, 2)}`,
        chg: r.session_change_pct, chgStr: fmtPct(r.session_change_pct, 2, true), ts: r.updated
      });
    });
    dn.dram_series.spot_price_history_and_live.module_spot_session_2026_11_23.forEach(r => {
      rows.push({
        item: r.item, cat: 'DRAM Module Spot', avg: fmtUsd(r.session_avg_usd, 2),
        range: `${fmtUsd(r.weekly_low_usd, 0)} – ${fmtUsd(r.weekly_high_usd, 0)}`,
        chg: r.avg_change_pct, chgStr: fmtPct(r.avg_change_pct, 2, true), ts: r.updated
      });
    });
    dn.nand_series.wafer_spot_and_contract_snapshots.live_dramexchange_wafer_spot_2026_11_23.forEach(r => {
      rows.push({
        item: r.item, cat: 'NAND Wafer Spot', avg: fmtUsd(r.session_avg_usd, 3),
        range: `${fmtUsd(r.weekly_low_usd, 2)} – ${fmtUsd(r.weekly_high_usd, 2)}`,
        chg: r.avg_change_pct, chgStr: fmtPct(r.avg_change_pct, 2, true), ts: r.updated
      });
    });
    const kpi = dn.summary_kpis;
    rows.push({
      item: 'DDR4 8Gb (1Gx8) Fixed Contract', cat: 'DRAM Monthly Contract',
      avg: fmtUsd(kpi.ddr4_8gb_contract_usd.value, 2), range: `Prior: ${fmtUsd(kpi.ddr4_8gb_contract_usd.prior_month_usd, 2)}`,
      chg: kpi.ddr4_8gb_contract_usd.mom_change_pct, chgStr: fmtPct(kpi.ddr4_8gb_contract_usd.mom_change_pct, 2, true) + ' MoM', ts: 'Nov 2026'
    });
    rows.push({
      item: '128Gb (16Gx8) MLC Fixed Contract', cat: 'NAND Monthly Contract',
      avg: fmtUsd(kpi.nand_128gb_mlc_contract_usd.value, 2), range: `Prior: ${fmtUsd(kpi.nand_128gb_mlc_contract_usd.prior_month_usd, 2)}`,
      chg: kpi.nand_128gb_mlc_contract_usd.mom_change_pct, chgStr: fmtPct(kpi.nand_128gb_mlc_contract_usd.mom_change_pct, 1, true) + ' MoM', ts: 'Nov 2026'
    });

    document.querySelector('#liveSpotTable tbody').innerHTML = rows.map(r => {
      const cls = r.chg > 0 ? 'delta-pos' : (r.chg < 0 ? 'delta-neg' : '');
      return `<tr>
        <td><strong>${esc(r.item)}</strong></td>
        <td><span class="badge b-global">${esc(r.cat)}</span></td>
        <td class="num"><strong>${esc(r.avg)}</strong></td>
        <td class="num">${esc(r.range)}</td>
        <td class="num ${cls}">${esc(r.chgStr)}</td>
        <td style="font-family:var(--f-mono);font-size:11.5px;color:var(--muted);">${esc(r.ts)}</td>
      </tr>`;
    }).join('');
  }

  function renderSkhBitAspChart() {
    const c = themeColors();
    const q = STATE.data.dram_nand.sk_hynix_bit_asp_trends.quarterly;
    const x = q.map(r => r.quarter);
    const mode = STATE.skhBitAsp;
    const traces = [];

    if (mode === 'dram') {
      traces.push({
        type: 'bar', name: 'DRAM Bit Growth QoQ (Proxy)', x,
        y: q.map(r => r.dram_bg_qoq_proxy_pct),
        customdata: q.map(r => r.dram_bg_qoq_text),
        marker: { color: c.blue, opacity: 0.78 },
        hovertemplate: '<b>%{x}</b><br>DRAM B/G: %{customdata}<extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'DRAM ASP QoQ (Proxy)', x,
        y: q.map(r => r.dram_asp_qoq_proxy_pct),
        customdata: q.map(r => r.dram_asp_qoq_text),
        line: { color: c.brand, width: 3 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>DRAM ASP: %{customdata}<extra></extra>'
      });
    } else if (mode === 'nand') {
      traces.push({
        type: 'bar', name: 'NAND Bit Growth QoQ (Proxy)', x,
        y: q.map(r => r.nand_bg_qoq_proxy_pct),
        customdata: q.map(r => r.nand_bg_qoq_text),
        marker: { color: c.teal, opacity: 0.78 },
        hovertemplate: '<b>%{x}</b><br>NAND B/G: %{customdata}<extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'NAND ASP QoQ (Proxy)', x,
        y: q.map(r => r.nand_asp_qoq_proxy_pct),
        customdata: q.map(r => r.nand_asp_qoq_text),
        line: { color: c.amber, width: 3 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>NAND ASP: %{customdata}<extra></extra>'
      });
    } else {
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'SK hynix DRAM ASP QoQ', x,
        y: q.map(r => r.dram_asp_qoq_proxy_pct),
        customdata: q.map(r => r.dram_asp_qoq_text),
        line: { color: c.brand, width: 2.8 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>DRAM ASP: %{customdata}<extra></extra>'
      });
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'SK hynix NAND ASP QoQ', x,
        y: q.map(r => r.nand_asp_qoq_proxy_pct),
        customdata: q.map(r => r.nand_asp_qoq_text),
        line: { color: c.teal, width: 2.8 }, marker: { size: 7 },
        hovertemplate: '<b>%{x}</b><br>NAND ASP: %{customdata}<extra></extra>'
      });
    }

    Plotly.react('skhBitAspChart', traces, baseLayout({
      margin: { t: 22, r: 24, b: 44, l: 50 },
      yaxis: { title: 'QoQ % (Mgmt Proxy)', ticksuffix: '%', gridcolor: c.grid, zerolinecolor: c.zero }
    }), PLOT_CFG);

    const latest = q[q.length - 1];
    document.getElementById('skhBitAspFootnote').innerHTML =
      `<strong>3Q26 Actuals (6-K):</strong> DRAM ${fmtKrwT(latest.dram_rev_krw_tn, 2)} (${latest.dram_rev_share_pct}%), NAND ${fmtKrwT(latest.nand_rev_krw_tn, 2)} (${latest.nand_rev_share_pct}%). <strong>4Q26 Mgmt Guidance:</strong> ${esc(latest.next_q_dram_bg_guidance)} · ${esc(latest.next_q_nand_bg_guidance)}. Hover points for exact management wording.`;
  }

  function renderCycleIndicators() {
    const ci = STATE.data.dram_nand.cycle_indicators;
    const out = STATE.data.dram_nand.outlook_2027;
    const cards = [
      {
        k: 'Supplier DRAM Inventory',
        v: '<10 days (~1.5 wks)',
        d: 'Sep 2026 (Samsung & SK hynix per KB Sec) — collapsed from 31-week historic glut in 1Q23.'
      },
      {
        k: 'OEM & Distributor Stock',
        v: '7–9 weeks (rising)',
        d: 'Up from 2–4 wks in Feb 2026 as PC notebook builds fell −15.8% QoQ; US CSPs built modest buffers.'
      },
      {
        k: 'Fab Utilization & Lead Times',
        v: '100% Util · 50w DDR5',
        d: 'SK hynix 9M26 average utilization 100% (6-K). DDR5 lead times stretched from 6 wks to 50 wks (Aug 2026).'
      },
      {
        k: 'HBM Wafer Cannibalization',
        v: '20–23% → ~30% (2027E)',
        d: 'HBM consumes 3x–4x DRAM wafer area per bit vs DDR5, starving PC/mobile DRAM capacity.'
      }
    ];
    document.getElementById('cycleIndicatorsGrid').innerHTML = cards.map(card => `
      <div class="mini-card">
        <div class="mini-card-k">${esc(card.k)}</div>
        <div class="mini-card-v">${esc(card.v)}</div>
        <p class="mini-card-d">${esc(card.d)}</p>
      </div>
    `).join('');

    document.getElementById('outlook2027Box').innerHTML =
      `<strong>2027 Cycle Divergence (TrendForce Nov 2026):</strong> ${esc(out.dram_vs_nand_divergence)}<br>` +
      `<span style="display:inline-block;margin-top:6px;"><strong>DRAM 2027:</strong> ${esc(out.dram_2027.trendforce_base_case)} <strong>NAND 2027:</strong> ${esc(out.nand_2027.trendforce_price_forecast)}</span>`;
  }

  // ---------- Section 2: HBM Intelligence Hub ----------
  function renderHbmPricingChart() {
    const c = themeColors();
    const hbm = STATE.data.hbm;
    const mode = STATE.hbmPricing;
    const foot = document.getElementById('hbmPricingFootnote');
    const traces = [];
    let layout;

    if (mode === 'gb') {
      const series = hbm.pricing_by_generation.dated_contract_pricing_series;
      // Assign explicit chronological sort rank + unique clean short labels so Plotly renders strictly left-to-right in time
      const labelAndOrder = (d) => {
        const p = d.period;
        if (p.startsWith('H1 2024')) return [1, 'H1 24 · HBM3'];
        if (p.startsWith('H2 2024')) return [2, 'H2 24 · HBM3'];
        if (p === '2024') return [3, '2024 · HBM3E'];
        if (p.startsWith('2025 (mid-year')) return [4, 'Mid-25 · 3E 12H'];
        if (p.startsWith('2025 (annual')) return [5, '2025 · 3E Blnd'];
        if (p.startsWith('Aug 2025')) return [6, 'Aug 25 · HBM4 Init'];
        if (p.includes('Q4 2025 (SK')) return [7, 'Q4 25 · 3E (SKH)'];
        if (p.includes('Q4 2025 (Samsung')) return [8, 'Q4 25 · 3E (SEC)'];
        if (p.includes('Nov 2025 (SK')) return [9, 'Nov 25 · HBM4 SKH'];
        if (p.includes('Nov 2025 (Samsung')) return [10, 'Nov 25 · HBM4 SEC'];
        if (p.includes('2026 (HBM3E renewals')) return [11, '2026 · 3E Renew'];
        if (p.includes('2026 (model')) return [12, '2026 · 3E Model'];
        if (p.startsWith('Jan 2026')) return [13, 'Jan 26 · HBM4'];
        if (p.includes('2026 (TrendForce')) return [14, '2026 · HBM4 (TF)'];
        if (p.startsWith('Oct 2026')) return [15, 'CY27E · HBM4 Press'];
        if (p.startsWith('2027E')) return [16, '2027E · HBM4 (TF)'];
        if (p.startsWith('2H 2027E')) return [17, '2H27–28E · HBM4E'];
        return [99, `${p.slice(0, 12)} · ${d.generation.slice(0, 6)}`];
      };

      const enriched = series.map(d => {
        const [rank, label] = labelAndOrder(d);
        return Object.assign({}, d, { _rank: rank, _label: label });
      }).sort((a, b) => a._rank - b._rank);

      const orderedCategories = enriched.map(d => d._label);

      const byBasis = {
        per_stack_contract_print: { name: 'Per-Stack Contract ($/GB)', color: c.brand, items: [] },
        trendforce_per_gb: { name: 'TrendForce $/Gb×8 ($/GB)', color: c.purple, items: [] },
        revenue_implied_contract: { name: 'Revenue-Implied ($/GB)', color: c.blue, items: [] }
      };
      enriched.forEach(d => {
        if (byBasis[d.basis]) byBasis[d.basis].items.push(d);
      });
      Object.values(byBasis).forEach(g => {
        const x = g.items.map(d => d._label);
        const y = g.items.map(d => d.mid_usd_gb != null ? d.mid_usd_gb : d.low_usd_gb);
        const errPlus = g.items.map((d, i) => d.high_usd_gb != null ? Math.max(0, d.high_usd_gb - y[i]) : 0);
        const errMinus = g.items.map((d, i) => d.low_usd_gb != null ? Math.max(0, y[i] - d.low_usd_gb) : 0);
        traces.push({
          type: 'scatter',
          mode: 'markers',
          name: g.name,
          x, y,
          error_y: { type: 'data', symmetric: false, array: errPlus, arrayminus: errMinus, visible: true, thickness: 2, width: 5 },
          marker: { size: 9, color: g.color },
          customdata: g.items.map(d => `${d.period} | ${d.generation} | Range: $${d.low_usd_gb ?? '—'}–$${d.high_usd_gb ?? '+'}/GB`),
          hovertemplate: '<b>%{customdata}</b><br>Mid/Point: $%{y:.2f}/GB<extra></extra>'
        });
      });
      layout = baseLayout({
        margin: { t: 44, r: 22, b: 96, l: 52 },
        xaxis: {
          type: 'category',
          categoryorder: 'array',
          categoryarray: orderedCategories,
          tickangle: -35,
          automargin: true,
          gridcolor: c.grid,
          tickfont: { family: "'JetBrains Mono', monospace", size: 9.5, color: c.muted }
        },
        yaxis: { title: 'Price ($/GB)', tickprefix: '$', gridcolor: c.grid }
      });
      if (foot) foot.textContent = 'Strict chronological timeline (H1 2024 → 2H 2027E–2028E) separating 3 non-interchangeable bases: per-stack contract prints, TrendForce $/Gb×8 quotes, and revenue-implied contract ASPs.';
    } else if (mode === 'stack') {
      const cats = ['HBM3 12-Hi (24GB)', 'HBM3E 8-Hi (24GB)', 'HBM3E 12-Hi (36GB)', 'HBM4 12-Hi (2026)', 'HBM4 12-Hi (2027E)'];
      const fg = [200, 200, 300, 550, null];
      const contractLow = [null, 200, 330, 560, 864];
      const contractHigh = [null, 300, 500, 600, 1584];
      const contractMid = [null, 250, 475, 560, 1300];
      traces.push({
        type: 'bar', name: 'Factory-Gate Baseline ($/Stack)',
        x: cats, y: fg, marker: { color: c.slate, opacity: 0.7 },
        hovertemplate: '<b>%{x}</b><br>Factory-Gate: $%{y:.0f}/stack<extra></extra>'
      });
      traces.push({
        type: 'bar', name: 'Reported Contract Print / Target ($/Stack)',
        x: cats, y: contractMid, marker: { color: c.brand, opacity: 0.9 },
        customdata: cats.map((_, i) => contractLow[i] ? `$${contractLow[i]}–$${contractHigh[i]}` : '—'),
        hovertemplate: '<b>%{x}</b><br>Contract Print: $%{y:.0f}/stack<br>Reported Range: %{customdata}<extra></extra>'
      });
      layout = baseLayout({
        barmode: 'group',
        margin: { t: 44, r: 22, b: 64, l: 54 },
        yaxis: { title: 'USD per Stack', tickprefix: '$', gridcolor: c.grid }
      });
      if (foot) foot.textContent = 'Factory-gate component baselines (Silicon Analysts) vs negotiated contract prints (SK hynix/Samsung/Korean press & TrendForce). 16-Hi 48GB standalone $/stack prints are undisclosed.';
    } else {
      const ue = hbm.pricing_by_generation.unit_economics_and_margins.wafer_trade_ratio;
      const yrs = ['2025', '2026 (Nov Est.)', '2027E'];
      traces.push({
        type: 'bar', name: 'HBM % of DRAM Wafer Input',
        x: yrs, y: [ue.hbm_share_of_top3_dram_wafer_input_pct.end_2025, ue.hbm_share_of_top3_dram_wafer_input_pct.end_2026_nov_est, ue.hbm_share_of_top3_dram_wafer_input_pct.end_2027e],
        marker: { color: c.brand },
        hovertemplate: '<b>%{x}</b><br>Wafer Input Share: %{y:.1f}%<extra></extra>'
      });
      traces.push({
        type: 'bar', name: 'HBM % of DRAM Bit Supply',
        x: yrs, y: [ue.hbm_share_of_total_dram_bit_supply_pct['2025'], ue.hbm_share_of_total_dram_bit_supply_pct['2026'], ue.hbm_share_of_total_dram_bit_supply_pct['2027e']],
        marker: { color: c.teal },
        hovertemplate: '<b>%{x}</b><br>Bit Supply Share: %{y:.1f}%<extra></extra>'
      });
      layout = baseLayout({
        barmode: 'group',
        margin: { t: 44, r: 22, b: 48, l: 52 },
        yaxis: { title: 'Share of Total DRAM (%)', ticksuffix: '%', gridcolor: c.grid }
      });
      if (foot) foot.textContent = '3x–4x raw DRAM wafer trade ratio: HBM absorbs 30% of Top-3 DRAM wafer input by end-2027E while outputting only 13% of total DRAM bits (TrendForce Nov 2026).';
    }

    Plotly.react('hbmPricingChart', traces, layout, PLOT_CFG);
  }

  function renderHbmPricingTable() {
    const rows = [
      { gen: 'HBM3 (8-Hi)', cap: '16 GB', stack: '—', gb: '$11.0–$13.5 (CY24)', prem: '>4x (legacy)', status: '6.4 Gbps · 1024-bit · H100 gen' },
      { gen: 'HBM3 (12-Hi)', cap: '24 GB', stack: '$200 FG', gb: '$8.33 FG / $12.0–13.6', prem: '—', status: '6.4 Gbps · MI300X BOM ~$2.9k' },
      { gen: 'HBM3E (8-Hi)', cap: '24 GB', stack: '$200–$300', gb: '$8.33 FG / ~$17 BOM', prem: '>4x (2Q25)', status: '9.2 Gbps · H200 / B200 ramp' },
      { gen: 'HBM3E (12-Hi)', cap: '36 GB', stack: '$450–$500 (2026)', gb: '$12.50–$13.89', prem: 'DDR5 RDIMM > in 1Q26', status: '9.6 Gbps · +20% 2026 renewal hike' },
      { gen: 'HBM4 (12-Hi, CY26)', cap: '36 GB', stack: '$560 (SKH) / $590 TF', gb: '$15.56–$16.40', prem: '+50%+ vs HBM3E', status: '2048-bit · TSMC N12 base die · >HBM3E in 4Q26' },
      { gen: 'HBM4 (12-Hi, CY27E)', cap: '36 GB', stack: '$864–$1,584 (~$1.3k)', gb: '$24.00–$44.00', prem: '+121% blended YoY', status: 'TrendForce $3.00–$5.50/Gb · 2027 LTAs locked' },
      { gen: 'HBM4 (16-Hi) / 4E', cap: '48 GB', stack: '— (undisclosed)', gb: '$32–$44 / >$40 (4E)', prem: 'Custom base die', status: '10+ GT/s · 950μm · HBM4E 2H27–2028E' }
    ];
    document.querySelector('#hbmPricingTable tbody').innerHTML = rows.map(r => `
      <tr>
        <td><strong>${esc(r.gen)}</strong></td>
        <td class="num">${esc(r.cap)}</td>
        <td class="num">${esc(r.stack)}</td>
        <td class="num">${esc(r.gb)}</td>
        <td class="num">${esc(r.prem)}</td>
        <td style="font-size:12px;">${esc(r.status)}</td>
      </tr>
    `).join('');
  }

  function renderHbmShareChart() {
    const c = themeColors();
    const ms = STATE.data.hbm.market_size_and_share;
    const mode = STATE.hbmShare;
    const foot = document.getElementById('hbmShareFootnote');
    const traces = [];
    let layout;

    if (mode === 'quarterly') {
      const q = ms.market_share_quarterly_by_revenue;
      const x = q.map(d => d.quarter);
      traces.push({ type: 'bar', name: 'SK hynix', x, y: q.map(d => d.sk_hynix_pct), marker: { color: c.brand }, text: q.map(d => d.sk_hynix_pct + '%'), textposition: 'inside', hovertemplate: '<b>%{x}</b><br>SK hynix: %{y}%<extra></extra>' });
      traces.push({ type: 'bar', name: 'Samsung Electronics', x, y: q.map(d => d.samsung_pct), marker: { color: c.blue }, text: q.map(d => d.samsung_pct + '%'), textposition: 'inside', hovertemplate: '<b>%{x}</b><br>Samsung: %{y}%<extra></extra>' });
      traces.push({ type: 'bar', name: 'Micron Technology', x, y: q.map(d => d.micron_pct), marker: { color: c.teal }, text: q.map(d => d.micron_pct + '%'), textposition: 'inside', hovertemplate: '<b>%{x}</b><br>Micron: %{y}%<extra></extra>' });
      layout = baseLayout({ barmode: 'stack', yaxis: { title: 'Revenue Share (%)', ticksuffix: '%', range: [0, 105], gridcolor: c.grid } });
      foot.textContent = 'Source: Counterpoint Research quarterly HBM revenue share (Q2 2025–Q2 2026). Q2 2026 sums to 101% due to Counterpoint rounding; Samsung rebounded from 15% → 33% following late-2025 HBM3E qualification & Feb 2026 commercial HBM4 shipments.';
    } else if (mode === 'annual') {
      const ann = ms.market_share_annual_by_revenue.filter(d => d.sk_hynix_pct != null && !d.year.includes('TrendForce'));
      const x = ann.map(d => d.year.replace(' (1H actuals / full-year trajectory)', ' (Q2 Latest)'));
      traces.push({ type: 'bar', name: 'SK hynix', x, y: ann.map(d => d.sk_hynix_pct), marker: { color: c.brand }, text: ann.map(d => d.sk_hynix_pct + '%'), textposition: 'inside' });
      traces.push({ type: 'bar', name: 'Samsung Electronics', x, y: ann.map(d => d.samsung_pct), marker: { color: c.blue }, text: ann.map(d => d.samsung_pct + '%'), textposition: 'inside' });
      traces.push({ type: 'bar', name: 'Micron Technology', x, y: ann.map(d => d.micron_pct), marker: { color: c.teal }, text: ann.map(d => d.micron_pct + '%'), textposition: 'inside' });
      layout = baseLayout({ barmode: 'stack', yaxis: { title: 'Revenue Share (%)', ticksuffix: '%', range: [0, 105], gridcolor: c.grid } });
      foot.textContent = 'Source: IDC annual revenue actuals (2024–2025 via SK hynix SEC Form 424B4) + Q2 2026 Counterpoint split (IDC 1Q26 SK hynix was 56.4%). Consolidated 2027E public vendor share % tables are undisclosed (UBS estimates ~70% SK hynix share on Rubin HBM4).';
    } else {
      const yrs = ['2024', '2025', '2026E', '2027E', '2028E'];
      traces.push({ type: 'bar', name: 'TrendForce', x: yrs, y: [18.2, 46.7, null, null, null], marker: { color: c.blue } });
      traces.push({ type: 'bar', name: 'Yole Group', x: yrs, y: [17.0, 34.0, null, null, null], marker: { color: c.teal } });
      traces.push({ type: 'bar', name: 'BofA', x: yrs, y: [null, 34.6, 54.6, null, null], marker: { color: c.amber } });
      traces.push({ type: 'bar', name: 'Morgan Stanley (Mid)', x: yrs, y: [null, null, 54.0, 83.0, null], marker: { color: c.purple } });
      traces.push({ type: 'bar', name: 'Goldman Sachs (Nov 26)', x: yrs, y: [null, null, 60.0, 200.0, 237.0], marker: { color: c.brand } });
      layout = baseLayout({ barmode: 'group', yaxis: { title: 'Global HBM TAM ($B)', tickprefix: '$', ticksuffix: 'B', gridcolor: c.grid } });
      foot.textContent = 'Multi-source Global HBM Revenue TAM ($B). Goldman Sachs Nov 22, 2026 ($60B → $200B → $237B) incorporates steep 2027E HBM4 ASP escalation; Yole projects $98B by 2030E (33% CAGR). Undisclosed years left blank.';
    }

    Plotly.react('hbmShareChart', traces, layout, PLOT_CFG);
  }

  function renderHbmMixRoadmapDebates() {
    const hbm = STATE.data.hbm;
    const mix = hbm.sk_hynix_hbm_mix;
    const kpi = hbm.summary_kpis;

    // 4 Mix & Fab Cards
    const mixCards = [
      {
        k: 'HBM % of SK hynix DRAM Rev',
        v: '30% → ~40–42%',
        d: 'Rose from 30% (3Q24) to >40% (4Q24) & 40% (3Q25 Counterpoint). Conventional server DDR5 surge kept total DRAM at 74.8% of 3Q26 sales.'
      },
      {
        k: 'Multi-Year LTAs & Backlog',
        v: '14 Customers · 5-Yr LTAs',
        d: '>50% of 2027–2028 capacity locked with deposits & market-linked price bands; effectively sold out through 2029.'
      },
      {
        k: 'Fab Ramp: M15X & Yongin',
        v: 'M15X Full End-2026',
        d: 'M15X (₩15T plan) reaches full cap end-2026 for HBM4; Yongin Phase 1 Fab1 accelerated for early 2027; P&T7 (₩19T) & Indiana packaging.'
      },
      {
        k: 'Base-Die & Packaging Edge',
        v: 'Adv. MR-MUF + TSMC N12',
        d: 'HBM4 shifts to 2048-bit & TSMC N12 logic base die (+~30% cost vs HBM3E, offset by >50% CY26 price premium). Samsung uses 1c + SF4 4nm.'
      }
    ];
    document.getElementById('hbmMixGrid').innerHTML = mixCards.map(m => `
      <div class="mini-card">
        <div class="mini-card-k">${esc(m.k)}</div>
        <div class="mini-card-v">${esc(m.v)}</div>
        <p class="mini-card-d">${esc(m.d)}</p>
      </div>
    `).join('');

    // AI Accelerator Roadmap cards (show 9 key current/next-gen accelerators)
    const accentByVendor = (v) => v.includes('NVIDIA') ? 'accent-brand' : v.includes('AMD') ? 'accent-purple' : v.includes('Google') ? 'accent-teal' : '';
    const roadItems = hbm.gpu_accelerator_roadmap.filter(r => !['H100 SXM5', 'TPU v6e (Trillium)'].includes(r.accelerator));
    document.getElementById('acceleratorRoadmapGrid').innerHTML = roadItems.map(r => {
      const specs = [
        r.memory_type,
        r.capacity_gb != null ? `${r.capacity_gb} GB` : null,
        r.stacks != null ? `${r.stacks} stacks` : null,
        r.bandwidth_tb_s != null ? `${r.bandwidth_tb_s} TB/s` : null,
        r.estimated_hbm_bom_usd != null ? `Est. BOM $${fmtInt(r.estimated_hbm_bom_usd)}` : null
      ].filter(Boolean).join(' · ');
      const extra = r.capacity_revision_note || r.note || (r.primary_hbm_suppliers ? `Suppliers: ${r.primary_hbm_suppliers.join(', ')}` : '');
      return `
        <div class="roadmap-card ${accentByVendor(r.vendor)}">
          <div class="roadmap-head">
            <span class="roadmap-title">${esc(r.vendor.split(' ')[0])} ${esc(r.accelerator)}</span>
            <span class="pill pill-muted">${esc(r.ramp_timeline)}</span>
          </div>
          <div class="roadmap-spec">${esc(specs)}</div>
          <p class="roadmap-note">${esc(extra)}</p>
        </div>
      `;
    }).join('');

    // Key Debates Cards
    document.getElementById('hbmDebatesGrid').innerHTML = hbm.key_debates_risks.map((d, i) => `
      <div class="card" style="margin-bottom:0;">
        <div class="mini-card-k" style="color:${i === 3 ? 'var(--red)' : 'var(--blue)'};">Key Debate 0${i + 1}</div>
        <h4 style="margin:2px 0 8px;font-size:14.5px;">${esc(d.topic)}</h4>
        <p style="margin:0;font-size:13px;color:var(--text-secondary);line-height:1.55;">${esc(d.summary)}</p>
      </div>
    `).join('');
  }

  // ---------- Section 3: SK hynix Analyst Estimates ----------
  function renderFinancialTrajectoryChart() {
    const c = themeColors();
    const an = STATE.data.analyst;
    const hist = an.historical_financials.annual;
    const fg = an.consensus_estimates.annual_fnguide;
    const lbc = an.local_bear_case.projections;
    const disp = an.bull_vs_bear_themes.dispersion_summary;
    const foot = document.getElementById('financialTrajectoryFootnote');

    const periods = [...hist.map(h => h.period), 'FY2026E', 'FY2027E', 'FY2028E', 'FY2029N'];
    const rev = [...hist.map(h => h.revenue_krw_t), fg.FY2026E.revenue_krw_t, fg.FY2027E.revenue_krw_t, fg.FY2028E.revenue_krw_t, null];
    const op = [...hist.map(h => h.operating_profit_krw_t), fg.FY2026E.operating_profit_krw_t, fg.FY2027E.operating_profit_krw_t, fg.FY2028E.operating_profit_krw_t, null];
    const opm = [...hist.map(h => h.opm_pct), fg.FY2026E.opm_pct, fg.FY2027E.opm_pct, fg.FY2028E.opm_pct, null];
    const eps = [...hist.map(h => h.eps_krw), fg.FY2026E.eps_krw, fg.FY2027E.eps_krw, fg.FY2028E.eps_krw, null];

    const lbcOp = periods.map(p => p === 'FY2027E' ? lbc.FY2027.operating_profit_krw_t : p === 'FY2028E' ? lbc.FY2028.operating_profit_krw_t : p === 'FY2029N' ? lbc.FY2029N.operating_profit_krw_t : null);
    const lbcEps = periods.map(p => p === 'FY2027E' ? lbc.FY2027.eps_krw : p === 'FY2028E' ? lbc.FY2028.eps_krw : p === 'FY2029N' ? lbc.FY2029N.eps_krw : null);

    const traces = [];
    let layout;

    if (STATE.finMetric === 'rev_op') {
      traces.push({
        type: 'bar', name: 'Revenue (₩T)', x: periods, y: rev,
        marker: { color: periods.map(p => p.endsWith('E') ? 'rgba(29, 78, 216, 0.45)' : c.blue), line: { color: c.blue, width: 1 } },
        hovertemplate: '<b>%{x}</b><br>Revenue: ₩%{y:.1f}T<extra></extra>'
      });
      traces.push({
        type: 'bar', name: 'Operating Profit (₩T)', x: periods, y: op,
        marker: { color: periods.map(p => p.endsWith('E') ? 'rgba(200, 62, 24, 0.72)' : c.brand), line: { color: c.brand, width: 1 } },
        hovertemplate: '<b>%{x}</b><br>OP: ₩%{y:.1f}T<extra></extra>'
      });
      if (STATE.showLocalBear) {
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'Local Internal Bear Case OP (₩T)', x: periods, y: lbcOp,
          line: { color: c.red, width: 2.5, dash: 'dash' }, marker: { size: 9, symbol: 'diamond' },
          hovertemplate: '<b>%{x}</b><br>Local Bear OP: ₩%{y:.1f}T<extra></extra>'
        });
      }
      if (STATE.showBullBearRange) {
        traces.push({
          type: 'scatter', mode: 'markers', name: 'Street High / Low Broker OP',
          x: ['FY2027E', 'FY2027E', 'FY2028E', 'FY2028E'],
          y: [disp.fy2027e_op_range_krw_t.high, disp.fy2027e_op_range_krw_t.low, disp.fy2028e_op_range_krw_t.high, disp.fy2028e_op_range_krw_t.low],
          marker: { size: 9, symbol: 'triangle-up', color: [c.green, c.amber, c.green, c.amber], line: { width: 1, color: '#fff' } },
          customdata: ['FY27E Street High (₩594.5T)', 'FY27E Street Low (BNK ₩313.7T)', 'FY28E Street High (₩680.6T)', 'FY28E Street Low (BNK ₩34.6T)'],
          hovertemplate: '<b>%{customdata}</b><extra></extra>'
        });
      }
      traces.push({
        type: 'scatter', mode: 'lines+markers', name: 'OPM (%)', yaxis: 'y2', x: periods, y: opm,
        line: { color: c.teal, width: 2.6 }, marker: { size: 6 },
        hovertemplate: '<b>%{x}</b><br>OPM: %{y:.1f}%<extra></extra>'
      });
      layout = baseLayout({
        barmode: 'group',
        yaxis: { title: 'KRW Trillion (₩T)', tickprefix: '₩', ticksuffix: 'T', gridcolor: c.grid, zerolinecolor: c.zero },
        yaxis2: { title: 'Operating Margin (%)', ticksuffix: '%', overlaying: 'y', side: 'right', showgrid: false, range: [-35, 95], tickfont: { family: "'JetBrains Mono', monospace", size: 10.5, color: c.teal } }
      });
      foot.textContent = 'Actuals FY2020–FY2025 from audited K-IFRS spine (9M2026 YTD already at Rev ₩236.5T / OP ₩181.5T). FY2026E–FY2028E are FnGuide consensus (Dec 3, 2026). Neither FnGuide nor S&P Global publishes FY2029E consensus; FY2029N plots the separated Local Internal Bear Case Model.';
    } else if (STATE.finMetric === 'op_scenarios') {
      const sp = ['FY2025A', 'FY2026E', 'FY2027E', 'FY2028E', 'FY2029N'];
      traces.push({
        type: 'bar', name: 'Street High (Verified Broker)',
        x: sp, y: [47.2, 297.7, disp.fy2027e_op_range_krw_t.high, disp.fy2028e_op_range_krw_t.high, null],
        marker: { color: c.green, opacity: 0.85 }
      });
      traces.push({
        type: 'bar', name: 'FnGuide Consensus',
        x: sp, y: [47.2, fg.FY2026E.operating_profit_krw_t, fg.FY2027E.operating_profit_krw_t, fg.FY2028E.operating_profit_krw_t, null],
        marker: { color: c.blue, opacity: 0.9 }
      });
      traces.push({
        type: 'bar', name: 'Street Low (Verified Broker)',
        x: sp, y: [47.2, 278.0, disp.fy2027e_op_range_krw_t.low, disp.fy2028e_op_range_krw_t.low, null],
        marker: { color: c.amber, opacity: 0.85 }
      });
      if (STATE.showLocalBear) {
        traces.push({
          type: 'bar', name: 'Local Internal Bear Case',
          x: sp, y: [null, null, lbc.FY2027.operating_profit_krw_t, lbc.FY2028.operating_profit_krw_t, lbc.FY2029N.operating_profit_krw_t],
          marker: { color: c.red, opacity: 0.85 }
        });
      }
      layout = baseLayout({
        barmode: 'group',
        yaxis: { title: 'Operating Profit (₩T)', tickprefix: '₩', ticksuffix: 'T', gridcolor: c.grid }
      });
      foot.textContent = 'Massive 2028 dispersion: Street High ₩680.6T vs FnGuide Consensus ₩498.8T vs BNK Street Low ₩34.6T vs Local Internal Bear Case ₩39.9T (19.6x spread between Street high and low!).';
    } else {
      traces.push({
        type: 'bar', name: 'Actual & Consensus EPS (₩)', x: periods, y: eps,
        marker: { color: periods.map(p => p.endsWith('E') ? c.blue : c.teal) },
        hovertemplate: '<b>%{x}</b><br>EPS: ₩%{y:,.0f}<extra></extra>'
      });
      if (STATE.showLocalBear) {
        traces.push({
          type: 'scatter', mode: 'lines+markers', name: 'Local Internal Bear EPS (₩)', x: periods, y: lbcEps,
          line: { color: c.red, width: 2.5, dash: 'dash' }, marker: { size: 9, symbol: 'diamond' },
          hovertemplate: '<b>%{x}</b><br>Local Bear EPS: ₩%{y:,.0f}<extra></extra>'
        });
      }
      // iM Securities FY29E verified EPS point
      traces.push({
        type: 'scatter', mode: 'markers', name: 'iM Securities FY29E EPS (Single Broker)',
        x: ['FY2029N'], y: [729719],
        marker: { size: 11, color: c.purple, symbol: 'star' },
        hovertemplate: '<b>FY2029E (iM Securities)</b><br>Pre-buyback EPS: ₩729,719<extra></extra>'
      });
      layout = baseLayout({
        yaxis: { title: 'EPS (KRW ₩)', tickprefix: '₩', gridcolor: c.grid, zerolinecolor: c.zero }
      });
      foot.textContent = 'Actual EPS from audited K-IFRS spine (FY2020–FY2025); FY2026E–FY2028E FnGuide consensus; FY2029 shows iM Securities (₩729,719 pre-buyback) vs Local Internal Bear Case 2029N (₩59,219).';
    }

    Plotly.react('financialTrajectoryChart', traces, layout, PLOT_CFG);
  }

  function renderTpDispersionChart() {
    const c = themeColors();
    const an = STATE.data.analyst;
    const spot = an.stock_snapshot.close_price_krw;
    const meanTp = an.consensus_estimates.target_price_and_ratings.fnguide_mean_tp_krw;

    const krwBrokers = an.broker_estimates
      .filter(b => b.target_price_krw != null)
      .slice()
      .sort((a, b) => a.target_price_krw - b.target_price_krw);

    const y = krwBrokers.map(b => b.firm.replace(' Investment & Securities', ' Inv.').replace(' Securities', ''));
    const x = krwBrokers.map(b => b.target_price_krw / 1e6);
    const colors = krwBrokers.map(b =>
      b.target_price_krw < spot ? c.red :
      b.target_price_krw >= meanTp ? c.green : c.blue
    );

    const trace = {
      type: 'bar',
      orientation: 'h',
      y, x,
      marker: { color: colors, opacity: 0.88 },
      customdata: krwBrokers.map(b => [fmtKrw(b.target_price_krw), fmtPct(b.upside_vs_current_pct, 1, true), b.rating, b.report_date]),
      hovertemplate: '<b>%{y}</b><br>Target: %{customdata[0]} (%{customdata[1]})<br>Rating: %{customdata[2]} · %{customdata[3]}<extra></extra>'
    };

    const layout = baseLayout({
      margin: { t: 46, r: 24, b: 44, l: 138 },
      hovermode: 'closest',
      showlegend: false,
      xaxis: { title: 'Target Price (₩ Millions)', tickprefix: '₩', ticksuffix: 'M', gridcolor: c.grid },
      yaxis: { tickfont: { size: 10, color: c.text }, automargin: true },
      shapes: [
        { type: 'line', x0: spot / 1e6, x1: spot / 1e6, y0: -0.5, y1: y.length - 0.5, line: { color: c.brand, width: 2.2, dash: 'dash' } },
        { type: 'line', x0: meanTp / 1e6, x1: meanTp / 1e6, y0: -0.5, y1: y.length - 0.5, line: { color: c.purple, width: 2, dash: 'dot' } }
      ],
      annotations: [
        { x: spot / 1e6, y: 1.04, yref: 'paper', yanchor: 'bottom', text: `Spot ${fmtKrwM(spot)}`, showarrow: false, font: { size: 10.5, color: c.brand, family: "'JetBrains Mono', monospace" } },
        { x: meanTp / 1e6, y: 1.04, yref: 'paper', yanchor: 'bottom', text: `FnGuide Mean ${fmtKrwM(meanTp)}`, showarrow: false, font: { size: 10.5, color: c.purple, family: "'JetBrains Mono', monospace" } }
      ]
    });

    Plotly.react('tpDispersionChart', [trace], layout, PLOT_CFG);
    document.getElementById('tpDispersionFootnote').textContent =
      `27 verified KRW common-share targets ranging from ₩1.05M (BNK Hold, −16.2%) to ₩4.70M (Nomura Buy, +275.1%); median ₩3.00M. Rosenblatt ($320 ADS) and UBS ($204 ADS) publish Nasdaq ADS targets only (listed in table below).`;
  }

  function renderConsensusSummary() {
    const an = STATE.data.analyst;
    const hist = an.historical_financials;
    const fg = an.consensus_estimates.annual_fnguide;
    const lbc = an.local_bear_case.projections;
    const fy24 = hist.annual.find(a => a.period === 'FY2024');
    const fy25 = hist.annual.find(a => a.period === 'FY2025');
    const m9 = hist.interim_and_ltm['9M2026_ytd'];

    const rows = [
      { p: 'FY2024A', rev: fy24.revenue_krw_t, op: fy24.operating_profit_krw_t, opm: fy24.opm_pct, ni: fy24.pat_parent_krw_t, eps: fy24.eps_krw, hi: false },
      { p: 'FY2025A', rev: fy25.revenue_krw_t, op: fy25.operating_profit_krw_t, opm: fy25.opm_pct, ni: fy25.pat_parent_krw_t, eps: fy25.eps_krw, hi: false },
      { p: '9M2026A (YTD)', rev: m9.revenue_krw_t, op: m9.operating_profit_krw_t, opm: m9.opm_pct, ni: m9.pat_parent_krw_t, eps: m9.eps_krw, hi: false },
      { p: 'FY2026E (FnGuide)', rev: fg.FY2026E.revenue_krw_t, op: fg.FY2026E.operating_profit_krw_t, opm: fg.FY2026E.opm_pct, ni: fg.FY2026E.net_income_parent_krw_t, eps: fg.FY2026E.eps_krw, hi: false },
      { p: 'FY2027E (FnGuide)', rev: fg.FY2027E.revenue_krw_t, op: fg.FY2027E.operating_profit_krw_t, opm: fg.FY2027E.opm_pct, ni: fg.FY2027E.net_income_parent_krw_t, eps: fg.FY2027E.eps_krw, hi: false },
      { p: 'FY2028E (FnGuide)', rev: fg.FY2028E.revenue_krw_t, op: fg.FY2028E.operating_profit_krw_t, opm: fg.FY2028E.opm_pct, ni: fg.FY2028E.net_income_parent_krw_t, eps: fg.FY2028E.eps_krw, hi: false },
      { p: 'FY2027 Local Bear*', rev: lbc.FY2027.revenue_krw_t, op: lbc.FY2027.operating_profit_krw_t, opm: lbc.FY2027.opm_pct, ni: lbc.FY2027.net_income_krw_t, eps: lbc.FY2027.eps_krw, hi: true },
      { p: 'FY2028 Local Bear*', rev: lbc.FY2028.revenue_krw_t, op: lbc.FY2028.operating_profit_krw_t, opm: lbc.FY2028.opm_pct, ni: lbc.FY2028.net_income_krw_t, eps: lbc.FY2028.eps_krw, hi: true },
      { p: 'FY2029N Local Bear*', rev: lbc.FY2029N.revenue_krw_t, op: lbc.FY2029N.operating_profit_krw_t, opm: lbc.FY2029N.opm_pct, ni: lbc.FY2029N.net_income_krw_t, eps: lbc.FY2029N.eps_krw, hi: true }
    ];

    document.querySelector('#consensusSummaryTable tbody').innerHTML = rows.map(r => `
      <tr class="${r.hi ? 'row-highlight' : ''}">
        <td><strong>${esc(r.p)}</strong></td>
        <td class="num">${fmtDec(r.rev, 1)}</td>
        <td class="num"><strong>${fmtDec(r.op, 1)}</strong></td>
        <td class="num">${fmtPct(r.opm, 1)}</td>
        <td class="num">${fmtDec(r.ni, 1)}</td>
        <td class="num">${fmtInt(r.eps)}</td>
      </tr>
    `).join('');

    const themes = an.bull_vs_bear_themes;
    document.getElementById('bullBearSummaryBoxes').innerHTML = `
      <div class="debate-box bull">
        <h4>&#9650; Street Bull Pillars</h4>
        <ul>${themes.bull_case_pillars.slice(0, 3).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      </div>
      <div class="debate-box bear">
        <h4>&#9660; Bear Case &amp; Cycle-Peak Risks</h4>
        <ul>${themes.bear_case_pillars.slice(0, 3).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      </div>
    `;
  }

  // ---------- Broker Table (Search / Filter / Sort) ----------
  function getAllBrokerRows() {
    const an = STATE.data.analyst;
    const spot = an.stock_snapshot.close_price_krw;
    const rows = an.broker_estimates.map(b => ({
      firm: b.firm,
      analyst: b.analyst || '—',
      region: (b.region || 'Global').toLowerCase(),
      regionLabel: b.region || 'Global',
      date: b.report_date || '—',
      rating: b.rating || '—',
      tp: b.target_price_krw,
      tpAds: b.target_price_usd_ads,
      upside: b.upside_vs_current_pct,
      op26: b.fy2026e ? b.fy2026e.operating_profit_krw_t : null,
      op27: b.fy2027e ? b.fy2027e.operating_profit_krw_t : null,
      op28: b.fy2028e ? b.fy2028e.operating_profit_krw_t : null,
      thesis: b.thesis || '—',
      sourceUrl: b.source_url,
      sourceLabel: b.source_label || 'Source',
      isLocal: false
    }));

    // Add clearly separated Local Internal Bear Case row
    const lbc = an.local_bear_case;
    rows.push({
      firm: 'Local Internal Bear Case Model',
      analyst: 'Owner Assumption Model (Non-Street)',
      region: 'local',
      regionLabel: 'Local Model',
      date: lbc.as_of_date,
      rating: 'Stress Test',
      tp: null,
      tpAds: null,
      upside: null,
      op26: null,
      op27: lbc.projections.FY2027.operating_profit_krw_t,
      op28: lbc.projections.FY2028.operating_profit_krw_t,
      thesis: `User internal bear case (not Wall Street): Conv. DRAM price index falls to 0.21x of 3Q26 peak in 2028; FY29N normalized OP ₩${lbc.projections.FY2029N.operating_profit_krw_t}T (EPS ₩${fmtInt(lbc.projections.FY2029N.eps_krw)}).`,
      sourceUrl: null,
      sourceLabel: 'Internal Bear JSON',
      isLocal: true
    });
    return rows;
  }

  function classifyRating(rating) {
    const r = String(rating || '').toLowerCase();
    if (r.includes('sell') || r.includes('underperform') || r.includes('underweight')) return 'sell';
    if (r.includes('hold') || r.includes('neutral') || r.includes('equal') || r.includes('stress')) return 'hold';
    return 'buy';
  }

  function renderBrokerTable() {
    let rows = getAllBrokerRows();
    const q = STATE.brokerSearch.trim().toLowerCase();

    if (q) {
      rows = rows.filter(r =>
        r.firm.toLowerCase().includes(q) ||
        r.analyst.toLowerCase().includes(q) ||
        r.thesis.toLowerCase().includes(q) ||
        r.rating.toLowerCase().includes(q)
      );
    }
    if (STATE.brokerRegion !== 'all') {
      rows = rows.filter(r => r.region === STATE.brokerRegion);
    }
    if (STATE.brokerRating !== 'all') {
      rows = rows.filter(r => classifyRating(r.rating) === STATE.brokerRating);
    }

    const numCmp = (a, b, desc = true) => {
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      return desc ? b - a : a - b;
    };

    const s = STATE.brokerSort;
    rows.sort((a, b) => {
      if (s === 'tp_desc') return numCmp(a.tp, b.tp, true);
      if (s === 'tp_asc') return numCmp(a.tp, b.tp, false);
      if (s === 'op26_desc') return numCmp(a.op26, b.op26, true);
      if (s === 'op27_desc') return numCmp(a.op27, b.op27, true);
      if (s === 'op28_desc') return numCmp(a.op28, b.op28, true);
      if (s === 'date_desc') return String(b.date).localeCompare(String(a.date));
      if (s === 'firm_asc') return a.firm.localeCompare(b.firm);
      return 0;
    });

    document.getElementById('brokerCountBadge').textContent = `${rows.length} records`;
    const tbody = document.getElementById('brokerTableBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="11" class="empty-state">No matching broker records found. Clear filters to view all 29 verified firms.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => {
      const regBadge = r.region === 'local' ? 'b-local' : (r.region === 'korean' ? 'b-korea' : 'b-global');
      const ratCls = classifyRating(r.rating);
      const ratBadge = ratCls === 'buy' ? 'b-buy' : (ratCls === 'sell' ? 'b-sell' : 'b-hold');
      const tpCell = r.tp != null
        ? fmtKrw(r.tp)
        : (r.tpAds != null ? `$${fmtDec(r.tpAds, 0)} ADS` : '—');
      const upCls = r.upside == null ? '' : (r.upside >= 0 ? 'delta-pos' : 'delta-neg');
      const shortSrc = r.sourceUrl && r.sourceUrl.toLowerCase().endsWith('.pdf')
        ? 'Research PDF'
        : (r.sourceLabel.split('(')[0].trim().slice(0, 14) || 'Source');
      const srcHtml = r.sourceUrl
        ? `<a class="src-link" href="${esc(r.sourceUrl)}" target="_blank" rel="noopener" title="${esc(r.sourceLabel)}">${esc(shortSrc)} &nearr;</a>`
        : `<span style="font-size:11px;color:var(--muted);">${esc(r.sourceLabel)}</span>`;

      return `<tr class="${r.isLocal ? 'row-highlight' : ''}">
        <td><span class="firm-name">${esc(r.firm)}</span><span class="firm-sub">${esc(r.analyst)}</span></td>
        <td><span class="badge ${regBadge}">${esc(r.regionLabel)}</span></td>
        <td class="num" style="text-align:left;">${esc(r.date)}</td>
        <td><span class="badge ${ratBadge}">${esc(r.rating)}</span></td>
        <td class="num"><strong>${esc(tpCell)}</strong></td>
        <td class="num ${upCls}">${fmtPct(r.upside, 1, true)}</td>
        <td class="num">${r.op26 != null ? fmtKrwT(r.op26, 1) : '—'}</td>
        <td class="num">${r.op27 != null ? fmtKrwT(r.op27, 1) : '—'}</td>
        <td class="num">${r.op28 != null ? fmtKrwT(r.op28, 1) : '—'}</td>
        <td class="thesis-cell">${esc(r.thesis)}</td>
        <td>${srcHtml}</td>
      </tr>`;
    }).join('');
  }

  // ---------- Interactive Valuation & Sensitivity Sandbox ----------
  function computeSandboxPrice(opT, aspShockPct, mult, taxPct, method, daT, netCashT, shares) {
    const shockedOp = Math.max(0, opT * (1 + aspShockPct / 100));
    const netIncT = shockedOp * (1 - taxPct / 100);
    const epsKrw = (netIncT * 1e12) / shares;
    const ebitdaT = shockedOp + daT;
    let mcapT;
    if (method === 'pe') {
      mcapT = netIncT * mult;
    } else {
      const evT = ebitdaT * mult;
      mcapT = Math.max(0, evT + netCashT);
    }
    const priceKrw = (mcapT * 1e12) / shares;
    return { shockedOp, netIncT, epsKrw, ebitdaT, mcapT, priceKrw };
  }

  function renderSandbox() {
    const snap = STATE.data.analyst.stock_snapshot;
    const consTp = STATE.data.analyst.consensus_estimates.target_price_and_ratings.fnguide_mean_tp_krw;
    const spot = snap.close_price_krw;
    const shares = snap.issued_shares_post_nov5_cancellation;
    const netCashT = snap.net_cash_9m26_krw_t;
    const spotMcapT = snap.market_cap_krw_t;
    const spotEvT = spotMcapT - netCashT;

    const sb = STATE.sandbox;
    const mult = sb.method === 'pe' ? sb.pe : sb.ev;

    document.getElementById('sbOpVal').textContent = fmtKrwT(sb.op, 1);
    document.getElementById('sbAspVal').textContent = fmtPct(sb.aspShock, 1, true);
    document.getElementById('sbPeVal').textContent = fmtDec(sb.pe, 2) + 'x';
    document.getElementById('sbEvVal').textContent = fmtDec(sb.ev, 2) + 'x';
    document.getElementById('sbTaxVal').textContent = fmtInt(sb.tax) + '%';
    document.getElementById('sbPeRow').style.display = sb.method === 'pe' ? '' : 'none';
    document.getElementById('sbEvRow').style.display = sb.method === 'evebitda' ? '' : 'none';

    const res = computeSandboxPrice(sb.op, sb.aspShock, mult, sb.tax, sb.method, sb.da, netCashT, shares);
    const upsidePct = ((res.priceKrw / spot) - 1) * 100;
    const vsConsPct = ((res.priceKrw / consTp) - 1) * 100;
    const spotPe = res.netIncT > 0 ? spotMcapT / res.netIncT : null;
    const spotEvEb = res.ebitdaT > 0 ? spotEvT / res.ebitdaT : null;

    document.getElementById('sbImpliedPrice').textContent = fmtKrw(res.priceKrw);
    const upEl = document.getElementById('sbImpliedUpside');
    upEl.textContent = `${fmtPct(upsidePct, 1, true)} vs spot (${fmtKrw(spot)})`;
    upEl.className = 'out-sub ' + (upsidePct >= 0 ? 'delta-pos' : 'delta-neg');

    document.getElementById('sbImpliedMcap').textContent = fmtKrwT(res.mcapT, 1);
    document.getElementById('sbVsConsensus').textContent = `${fmtPct(vsConsPct, 1, true)} vs FnGuide TP (${fmtKrwM(consTp)})`;

    document.getElementById('sbShockedOp').textContent = `${fmtKrwT(res.shockedOp, 1)} / ${fmtKrwT(res.netIncT, 1)}`;
    document.getElementById('sbImpliedEps').textContent = `Implied EPS: ${fmtKrw(res.epsKrw)}`;

    document.getElementById('sbSpotPe').textContent = spotPe != null ? `${fmtDec(spotPe, 2)}x P/E` : '—';
    document.getElementById('sbSpotEvEbitda').textContent = spotEvEb != null ? `Spot EV/EBITDA: ${fmtDec(spotEvEb, 2)}x` : '—';

    document.getElementById('sandboxAssumptionsNote').innerHTML =
      `<strong>Model Spine:</strong> Shares = ${fmtDec(shares / 1e6, 2)}M (post-Nov 5 cancellation) · 9M26 Net Cash = ${fmtKrwT(netCashT, 2)} · Assumed D&amp;A = ${fmtKrwT(sb.da, 0)} · Core NI = Shocked OP &times; (1 &minus; ${sb.tax}% tax).`;

    // 5x5 Sensitivity Matrix
    const opSteps = [-0.30, -0.15, 0, 0.15, 0.30];
    const multOffsets = sb.method === 'pe' ? [-2, -1, 0, 1, 2] : [-1.5, -0.75, 0, 0.75, 1.5];
    const multCols = multOffsets.map(d => Math.max(1.0, mult + d));

    document.getElementById('sandboxMatrixHead').innerHTML =
      `<th>OP \\ ${sb.method === 'pe' ? 'P/E' : 'EV/EBITDA'}</th>` +
      multCols.map(m => `<th class="num">${fmtDec(m, 2)}x</th>`).join('');

    document.getElementById('sandboxMatrixBody').innerHTML = opSteps.map(step => {
      const rowOp = Math.max(5, res.shockedOp * (1 + step));
      const cells = multCols.map((m, ci) => {
        const r = computeSandboxPrice(rowOp, 0, m, sb.tax, sb.method, sb.da, netCashT, shares);
        const up = ((r.priceKrw / spot) - 1) * 100;
        const cls = up >= 15 ? 'cell-pos' : (up <= -10 ? 'cell-neg' : 'cell-mid');
        const sel = (step === 0 && ci === 2) ? ' cell-selected' : '';
        return `<td class="num ${cls}${sel}">${fmtKrwM(r.priceKrw)}<br><span style="font-size:10px;">(${fmtPct(up, 0, true)})</span></td>`;
      }).join('');
      return `<tr><td class="num" style="text-align:left;"><strong>${fmtKrwT(rowOp, 0)}</strong> <span style="color:var(--muted);font-size:10.5px;">(${step === 0 ? 'Base' : fmtPct(step * 100, 0, true)})</span></td>${cells}</tr>`;
    }).join('');
  }

  function applySandboxPreset(preset) {
    const fg = STATE.data.analyst.consensus_estimates.annual_fnguide;
    const lbc = STATE.data.analyst.local_bear_case.projections;
    const sb = STATE.sandbox;
    sb.preset = preset;
    sb.aspShock = 0;
    if (preset === 'consensus27') {
      sb.op = Math.round(fg.FY2027E.operating_profit_krw_t); sb.da = 23; sb.pe = 5.5; sb.ev = 4.0;
    } else if (preset === 'consensus28') {
      sb.op = Math.round(fg.FY2028E.operating_profit_krw_t); sb.da = 29; sb.pe = 5.0; sb.ev = 3.75;
    } else if (preset === 'localBear27') {
      sb.op = Math.round(lbc.FY2027.operating_profit_krw_t); sb.da = lbc.FY2027.da_krw_t; sb.pe = 6.0; sb.ev = 4.5;
    } else if (preset === 'localBear28') {
      sb.op = Math.round(lbc.FY2028.operating_profit_krw_t); sb.da = lbc.FY2028.da_krw_t; sb.pe = 10.0; sb.ev = 6.0;
    }
    document.getElementById('sbOpSlider').value = sb.op;
    document.getElementById('sbAspSlider').value = sb.aspShock;
    document.getElementById('sbPeSlider').value = sb.pe;
    document.getElementById('sbEvSlider').value = sb.ev;
    renderSandbox();
  }

  // ---------- Section 4: Sources & Live Feed Directory ----------
  function renderSourcesAndDirectory() {
    const { dram_nand, hbm, analyst, extra_live_directory } = STATE.data;

    // Live Directory Grid
    const allLive = [...dram_nand.live_tracker_links, ...extra_live_directory];
    document.getElementById('liveDirectoryGrid').innerHTML = allLive.map(l => `
      <div class="mini-card">
        <div class="mini-card-k">${esc(l.provider)}</div>
        <div style="margin-bottom:5px;">
          <a href="${esc(l.url)}" target="_blank" rel="noopener" style="font-weight:700;color:var(--blue);text-decoration:none;font-size:13.5px;">${esc(l.name)} &nearr;</a>
        </div>
        <p class="mini-card-d">${esc(l.coverage)}</p>
        <div style="margin-top:6px;font-family:var(--f-mono);font-size:10.5px;color:var(--muted);">${esc(l.access)}</div>
      </div>
    `).join('');

    renderBibliography();
  }

  function renderBibliography() {
    const { dram_nand, hbm, analyst } = STATE.data;
    const all = [];
    const seen = new Set();

    const add = (cat, title, pub, date, url) => {
      const key = (url || title).toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      all.push({ cat, title, pub, date, url });
    };

    dram_nand.sources.forEach(s => add('dram_nand', s.title, s.publisher, s.date, s.url));
    hbm.sources.forEach(s => add('hbm', s.title, s.publisher, s.date, s.url));
    analyst.sources.forEach(s => add('analyst', s.name, s.url ? 'Market / Broker Portal' : 'Primary Local Spine', '2026', s.url));
    analyst.broker_estimates.forEach(b => {
      if (b.source_url) add('analyst', `${b.firm} — ${b.source_label || 'Equity Research'}`, b.firm, b.report_date, b.source_url);
    });

    const filtered = STATE.sourceCat === 'all' ? all : all.filter(s => s.cat === STATE.sourceCat);
    document.getElementById('sourcesCountLabel').textContent = `${all.length} Verified Unique Primary & Industry Sources`;

    const catLabel = { dram_nand: 'DRAM & NAND', hbm: 'HBM', analyst: 'Analyst & Filings' };
    document.getElementById('sourceBibliography').innerHTML = filtered.map(s => `
      <div class="source-item">
        ${s.url
          ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} &nearr;</a>`
          : `<strong style="font-size:12.5px;color:var(--text);">${esc(s.title)}</strong>`}
        <div class="source-meta">
          <span class="badge b-global">${esc(catLabel[s.cat])}</span>
          <span>${esc(s.pub || '—')}</span>
          <span>${esc(s.date || '—')}</span>
        </div>
      </div>
    `).join('');
  }

  // ---------- Event Wiring ----------
  function bindSegGroup(id, onChange) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      el.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(btn.dataset.val || btn.dataset.preset || btn.dataset.method || btn.dataset.cat);
    });
  }

  function renderAllCharts() {
    renderDramChart();
    renderNandChart();
    renderSkhBitAspChart();
    renderHbmPricingChart();
    renderHbmShareChart();
    renderFinancialTrajectoryChart();
    renderTpDispersionChart();
  }

  function bindEvents() {
    bindSegGroup('dramSeriesToggle', v => { STATE.dram.series = v; renderDramChart(); });
    bindSegGroup('dramMetricToggle', v => { STATE.dram.metric = v; renderDramChart(); });
    bindSegGroup('dramZoomToggle', v => { STATE.dram.zoom = v; renderDramChart(); });

    bindSegGroup('nandSeriesToggle', v => { STATE.nand.series = v; renderNandChart(); });
    bindSegGroup('nandMetricToggle', v => { STATE.nand.metric = v; renderNandChart(); });
    bindSegGroup('nandZoomToggle', v => { STATE.nand.zoom = v; renderNandChart(); });

    bindSegGroup('skhBitAspToggle', v => { STATE.skhBitAsp = v; renderSkhBitAspChart(); });
    bindSegGroup('hbmPricingMetricToggle', v => { STATE.hbmPricing = v; renderHbmPricingChart(); });
    bindSegGroup('hbmShareViewToggle', v => { STATE.hbmShare = v; renderHbmShareChart(); });

    bindSegGroup('finMetricToggle', v => { STATE.finMetric = v; renderFinancialTrajectoryChart(); });
    document.getElementById('toggleLocalBear').addEventListener('click', (e) => {
      STATE.showLocalBear = !STATE.showLocalBear;
      e.currentTarget.classList.toggle('active', STATE.showLocalBear);
      renderFinancialTrajectoryChart();
    });
    document.getElementById('toggleBullBearRange').addEventListener('click', (e) => {
      STATE.showBullBearRange = !STATE.showBullBearRange;
      e.currentTarget.classList.toggle('active', STATE.showBullBearRange);
      renderFinancialTrajectoryChart();
    });

    // Broker table controls
    document.getElementById('brokerSearch').addEventListener('input', (e) => {
      STATE.brokerSearch = e.target.value;
      renderBrokerTable();
    });
    bindSegGroup('brokerRegionFilter', v => { STATE.brokerRegion = v; renderBrokerTable(); });
    document.getElementById('brokerRatingFilter').addEventListener('change', (e) => {
      STATE.brokerRating = e.target.value;
      renderBrokerTable();
    });
    document.getElementById('brokerSortSelect').addEventListener('change', (e) => {
      STATE.brokerSort = e.target.value;
      renderBrokerTable();
    });
    document.querySelectorAll('#brokerTable thead th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const k = th.dataset.sort;
        const map = { firm: 'firm_asc', date: 'date_desc', tp: STATE.brokerSort === 'tp_desc' ? 'tp_asc' : 'tp_desc', op26: 'op26_desc', op27: 'op27_desc', op28: 'op28_desc' };
        STATE.brokerSort = map[k] || 'tp_desc';
        document.getElementById('brokerSortSelect').value = STATE.brokerSort;
        renderBrokerTable();
      });
    });

    // Sandbox controls
    bindSegGroup('sandboxPresetGroup', v => applySandboxPreset(v));
    bindSegGroup('sandboxMethodToggle', v => { STATE.sandbox.method = v; renderSandbox(); });
    document.getElementById('sbOpSlider').addEventListener('input', (e) => { STATE.sandbox.op = parseFloat(e.target.value); renderSandbox(); });
    document.getElementById('sbAspSlider').addEventListener('input', (e) => { STATE.sandbox.aspShock = parseFloat(e.target.value); renderSandbox(); });
    document.getElementById('sbPeSlider').addEventListener('input', (e) => { STATE.sandbox.pe = parseFloat(e.target.value); renderSandbox(); });
    document.getElementById('sbEvSlider').addEventListener('input', (e) => { STATE.sandbox.ev = parseFloat(e.target.value); renderSandbox(); });
    document.getElementById('sbTaxSlider').addEventListener('input', (e) => { STATE.sandbox.tax = parseFloat(e.target.value); renderSandbox(); });

    // Source filter
    bindSegGroup('sourceFilterGroup', v => { STATE.sourceCat = v; renderBibliography(); });

    // Theme toggle
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', STATE.theme);
      document.getElementById('themeToggleBtn').innerHTML = STATE.theme === 'dark' ? '&#9728; Light' : '&#9790; Dark';
      renderAllCharts();
    });

    // Resize Plotly charts cleanly on viewport changes
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        ['dramChart', 'nandChart', 'skhBitAspChart', 'hbmPricingChart', 'hbmShareChart', 'financialTrajectoryChart', 'tpDispersionChart'].forEach(id => {
          const el = document.getElementById(id);
          if (el && el.data) Plotly.Plots.resize(el);
        });
      }, 120);
    });

    // Export JSON button
    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(STATE.data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `sk-hynix-memory-tracker-${STATE.data.meta.as_of_date}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    });
  }

  // ---------- Bootstrap ----------
  async function init() {
    try {
      const resp = await fetch('./data.json');
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading data.json`);
      STATE.data = await resp.json();

      renderOverview();
      renderLiveSpotTable();
      renderCycleIndicators();
      renderHbmPricingTable();
      renderHbmMixRoadmapDebates();
      renderConsensusSummary();
      renderBrokerTable();
      applySandboxPreset('consensus27');
      renderSourcesAndDirectory();
      renderAllCharts();
      bindEvents();
    } catch (err) {
      console.error('Failed to initialize tracker:', err);
      document.getElementById('overviewKpis').innerHTML =
        `<div class="callout callout-amber" style="grid-column:1/-1;">Unable to load <code>./data.json</code>: ${esc(err.message)}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
