/**
 * QuantForge Studio — Institutional Programmatic SEO Calculators (Zero Deps)
 * --------------------------------------------------------------------------
 * 1. Funding-Rate Annualized Carry & Basis Yield Calculator
 * 2. Position Size & Kelly Criterion Risk Calculator
 * 3. Strategy Sharpe, Sortino & Drawdown Recovery Calculator (with SVG Underwater Curve)
 *
 * Pure deterministic math with URL query-parameter shareability (`?calc=...`).
 */
(function () {
  "use strict";

  function num(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    var v = parseFloat(el.value);
    return Number.isFinite(v) ? v : fallback;
  }

  function fmt(v, digits) {
    return Number(v || 0).toLocaleString("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  /* ------------------------------------------------------------------------
     Calculator 1: Funding-Rate Annualized Carry & Spot-Perp Basis Yield
     ------------------------------------------------------------------------ */
  function runFundingCalc() {
    var ratePct = num("f_rate", 0.015);          // e.g. 0.015% per interval
    var intervalHours = Math.max(1, num("f_interval", 8));
    var notional = Math.max(100, num("f_notional", 25000));
    var days = Math.max(1, num("f_days", 30));
    var basisBps = num("f_basis", 12);           // spot-perp basis capture bps
    var feeBps = Math.max(0, num("f_fee", 8));   // round-trip maker/taker bps (both legs)
    var borrowApr = Math.max(0, num("f_borrow", 2.0));

    var intervalsPerDay = 24.0 / intervalHours;
    var intervalsPerYear = 365.0 * intervalsPerDay;
    var rPerInterval = ratePct / 100.0;

    var grossAprPct = rPerInterval * intervalsPerYear * 100.0;
    var grossApyPct = (Math.pow(1.0 + rPerInterval, intervalsPerYear) - 1.0) * 100.0;

    var fundingIncome = notional * rPerInterval * intervalsPerDay * days;
    var basisIncome = notional * (basisBps / 10000.0);
    var feeCost = notional * (feeBps / 10000.0) * 2.0; // entry + exit across 2 legs
    var borrowCost = notional * (borrowApr / 100.0) * (days / 365.0);
    var netProfit = fundingIncome + basisIncome - feeCost - borrowCost;
    var netAprPct = ((netProfit / notional) * (365.0 / days)) * 100.0;

    var dailyNetBeforeFees = (fundingIncome - borrowCost) / days;
    var breakevenDays = dailyNetBeforeFees > 0 ? Math.max(0, (feeCost - basisIncome) / dailyNetBeforeFees) : Infinity;

    setText("f_out_apr", fmt(grossAprPct, 2) + "%");
    setText("f_out_apy", fmt(grossApyPct, 2) + "%");
    setText("f_out_net", (netProfit >= 0 ? "+$" : "-$") + fmt(Math.abs(netProfit), 2));
    setText("f_out_netapr", fmt(netAprPct, 2) + "%");
    setText("f_out_be", Number.isFinite(breakevenDays) ? fmt(breakevenDays, 1) + " days" : "Never (neg carry)");
    setText("f_out_fees", "-$" + fmt(feeCost + borrowCost, 2));

    var svg = document.getElementById("f_svg");
    if (svg) {
      var maxAbs = Math.max(1, Math.abs(fundingIncome), Math.abs(basisIncome), Math.abs(feeCost + borrowCost), Math.abs(netProfit));
      var bars = [
        { label: "Funding Yield", val: fundingIncome, color: "#0F6E5D" },
        { label: "Basis Capture", val: basisIncome, color: "#2D7D6E" },
        { label: "Fees + Borrow", val: -(feeCost + borrowCost), color: "#C8431A" },
        { label: "Net Horizon P&L", val: netProfit, color: netProfit >= 0 ? "#141413" : "#A53411" }
      ];
      var html = '<svg viewBox="0 0 520 156" width="100%" height="156" role="img" aria-label="Funding Carry Breakdown">';
      bars.forEach(function (b, idx) {
        var y = 14 + idx * 35;
        var w = Math.max(4, Math.round((Math.abs(b.val) / maxAbs) * 260));
        var sign = b.val >= 0 ? "+$" : "-$";
        html += '<text x="4" y="' + (y + 15) + '" font-family="monospace" font-size="11" fill="#141413">' + b.label + "</text>";
        html += '<rect x="132" y="' + y + '" width="' + w + '" height="20" fill="' + b.color + '"/>';
        html += '<text x="' + (140 + w) + '" y="' + (y + 15) + '" font-family="monospace" font-size="11" font-weight="700" fill="#141413">' + sign + fmt(Math.abs(b.val), 2) + "</text>";
      });
      html += "</svg>";
      svg.innerHTML = html;
    }
  }

  /* ------------------------------------------------------------------------
     Calculator 2: Position Size & Kelly Criterion Risk Calculator
     ------------------------------------------------------------------------ */
  function runKellyCalc() {
    var equity = Math.max(100, num("k_equity", 25000));
    var winPct = Math.min(99, Math.max(1, num("k_winrate", 54))) / 100.0;
    var rr = Math.max(0.1, num("k_rr", 1.6));
    var stopPct = Math.max(0.1, num("k_stop", 2.0)) / 100.0;
    var kellyMult = Math.max(0.05, Math.min(1.0, num("k_mult", 0.5)));
    var maxLev = Math.max(1, num("k_maxlev", 3.0));

    var lossPct = 1.0 - winPct;
    var expectancyR = (winPct * rr) - lossPct;
    var fullKelly = winPct - (lossPct / rr);
    var adjKelly = Math.max(0, fullKelly * kellyMult);
    var riskDollars = equity * adjKelly;
    var rawPosNotional = riskDollars / stopPct;
    var cappedNotional = Math.min(rawPosNotional, equity * maxLev);
    var effLeverage = cappedNotional / equity;

    setText("k_out_full", fmt(Math.max(0, fullKelly * 100), 2) + "%");
    setText("k_out_adj", fmt(adjKelly * 100, 2) + "%");
    setText("k_out_risk", "$" + fmt(riskDollars, 2));
    setText("k_out_notional", "$" + fmt(cappedNotional, 2));
    setText("k_out_lev", fmt(effLeverage, 2) + "x");
    setText("k_out_ev", (expectancyR >= 0 ? "+" : "") + fmt(expectancyR, 3) + " R");

    var statusEl = document.getElementById("k_status");
    if (statusEl) {
      if (fullKelly <= 0) {
        statusEl.className = "callout warn";
        statusEl.innerHTML = "<strong>Negative Mathematical Expectancy:</strong> Kelly fraction is &le; 0%. Do not deploy capital until win rate or reward/risk improves.";
      } else if (rawPosNotional > equity * maxLev) {
        statusEl.className = "callout warn";
        statusEl.innerHTML = "<strong>Leverage Cap Engaged:</strong> Uncapped size ($" + fmt(rawPosNotional, 0) + ") exceeded your " + fmt(maxLev, 1) + "x ceiling and was automatically clamped to $" + fmt(cappedNotional, 0) + ".";
      } else {
        statusEl.className = "callout";
        statusEl.innerHTML = "<strong>Fractional Kelly Healthy:</strong> Using " + Math.round(kellyMult * 100) + "% Kelly reduces variance by ~" + Math.round((1 - kellyMult * kellyMult) * 100) + "% while retaining ~" + Math.round((2 * kellyMult - kellyMult * kellyMult) * 100) + "% of optimal log-growth rate.";
      }
    }
  }

  /* ------------------------------------------------------------------------
     Calculator 3: Sharpe, Sortino & Drawdown Recovery Calculator
     ------------------------------------------------------------------------ */
  var PRESETS = {
    carry: "0.42, 0.31, -0.58, 0.45, 0.28, -0.74, -0.35, 0.51, 0.39, 0.44, -0.62, 0.34, 0.48, 0.26, -0.95, 0.52, 0.41, 0.33, -0.29, 0.46, 0.37, 0.40, -0.48, 0.54",
    trend: "1.8, -0.9, -0.6, 2.4, 3.1, -1.4, -0.8, 0.4, 4.2, -1.7, -1.1, 2.9, -0.5, 1.6, -2.1, 3.8, 2.2, -1.2, -0.7, 2.6, 1.9, -0.9, 3.3, 1.4",
    volatile: "4.5, -3.8, 2.1, -6.2, -4.4, 5.1, -2.9, 3.4, -5.0, 6.2, -1.8, -4.1, 2.8, 4.0, -3.2, -2.5, 5.6, -4.8, 3.1, -1.9, 4.2, -3.5, 2.9, -2.2"
  };

  function runSharpeCalc() {
    var raw = (document.getElementById("s_returns") || {}).value || "";
    var ppy = Math.max(1, num("s_ppy", 52));
    var rf = num("s_rf", 0.0) / 100.0;

    var vals = raw.split(/[\s,;]+/)
      .map(function (x) { return parseFloat(x); })
      .filter(function (x) { return Number.isFinite(x); })
      .map(function (x) { return x / 100.0; }); // user inputs percentages like 1.2 for +1.2%

    if (vals.length < 2) return;

    var n = vals.length;
    var rfPer = rf / ppy;
    var mean = vals.reduce(function (a, b) { return a + b; }, 0) / n;
    var variance = vals.reduce(function (acc, r) { return acc + Math.pow(r - mean, 2); }, 0) / Math.max(1, n - 1);
    var std = Math.sqrt(Math.max(0, variance));
    var annVol = std * Math.sqrt(ppy);
    var sharpe = std > 1e-12 ? ((mean - rfPer) / std) * Math.sqrt(ppy) : 0;

    var downSq = vals.reduce(function (acc, r) { var d = Math.min(0, r - rfPer); return acc + d * d; }, 0);
    var downDev = Math.sqrt(downSq / n);
    var sortino = downDev > 1e-12 ? ((mean - rfPer) / downDev) * Math.sqrt(ppy) : 0;

    var eq = [100];
    var ddSeries = [0];
    var peak = 100;
    var maxDd = 0;
    for (var i = 0; i < n; i++) {
      var next = Math.max(0.01, eq[eq.length - 1] * (1 + vals[i]));
      eq.push(next);
      if (next > peak) peak = next;
      var dd = (peak - next) / peak;
      if (dd > maxDd) maxDd = dd;
      ddSeries.push(-dd * 100);
    }

    var totalRet = (eq[eq.length - 1] / eq[0]) - 1;
    var years = n / ppy;
    var cagr = Math.pow(eq[eq.length - 1] / eq[0], 1 / years) - 1;
    var recoveryNeeded = maxDd < 0.999 ? (maxDd / (1 - maxDd)) * 100 : Infinity;

    setText("s_out_sharpe", fmt(sharpe, 2));
    setText("s_out_sortino", fmt(sortino, 2));
    setText("s_out_cagr", fmt(cagr * 100, 2) + "%");
    setText("s_out_vol", fmt(annVol * 100, 2) + "%");
    setText("s_out_dd", "-" + fmt(maxDd * 100, 2) + "%");
    setText("s_out_rec", Number.isFinite(recoveryNeeded) ? "+" + fmt(recoveryNeeded, 2) + "%" : "Ruin");

    // Render SVG Equity + Underwater Drawdown Chart
    var svg = document.getElementById("s_svg");
    if (svg) {
      var W = 520, H = 185, padL = 88, padR = 12, padT = 16, padB = 20;
      var minEq = Math.min.apply(null, eq);
      var maxEq = Math.max.apply(null, eq);
      var spanEq = Math.max(1e-6, maxEq - minEq);
      var eqPts = eq.map(function (v, idx) {
        var x = padL + (idx / (eq.length - 1)) * (W - padL - padR);
        var y = padT + (1 - (v - minEq) / spanEq) * 86;
        return x.toFixed(1) + "," + y.toFixed(1);
      }).join(" ");

      var minDd = Math.min(-1, Math.min.apply(null, ddSeries));
      var ddBaseY = 120;
      var ddHeight = 48;
      var ddPts = ddSeries.map(function (d, idx) {
        var x = padL + (idx / (ddSeries.length - 1)) * (W - padL - padR);
        var y = ddBaseY + (Math.abs(d) / Math.abs(minDd)) * ddHeight;
        return x.toFixed(1) + "," + y.toFixed(1);
      });
      var poly = padL + "," + ddBaseY + " " + ddPts.join(" ") + " " + (W - padR) + "," + ddBaseY;

      svg.innerHTML =
        '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" role="img" aria-label="Equity Curve and Underwater Drawdown">' +
        '<text x="4" y="14" font-family="monospace" font-size="10" fill="#52504A">EQUITY (' + fmt(totalRet * 100, 1) + '%)</text>' +
        '<line x1="' + padL + '" y1="106" x2="' + (W - padR) + '" y2="106" stroke="#D4CFC4" stroke-dasharray="3,3"/>' +
        '<polyline fill="none" stroke="#0F6E5D" stroke-width="2.2" points="' + eqPts + '"/>' +
        '<text x="4" y="124" font-family="monospace" font-size="10" fill="#C8431A">DD (-' + fmt(maxDd * 100, 1) + '%)</text>' +
        '<line x1="' + padL + '" y1="' + ddBaseY + '" x2="' + (W - padR) + '" y2="' + ddBaseY + '" stroke="#141413" stroke-width="1"/>' +
        '<polygon fill="rgba(200,67,26,0.22)" stroke="#C8431A" stroke-width="1.3" points="' + poly + '"/>' +
        "</svg>";
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var tabs = document.querySelectorAll("[data-calc-tab]");
    var panels = document.querySelectorAll("[data-calc-panel]");

    function activateTab(key) {
      tabs.forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-calc-tab") === key); });
      panels.forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-calc-panel") === key); });
    }

    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        activateTab(t.getAttribute("data-calc-tab"));
      });
    });

    // Bind live recalculation on every input
    ["f_rate", "f_interval", "f_notional", "f_days", "f_basis", "f_fee", "f_borrow"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", runFundingCalc);
    });
    ["k_equity", "k_winrate", "k_rr", "k_stop", "k_mult", "k_maxlev"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", runKellyCalc);
    });
    ["s_returns", "s_ppy", "s_rf"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", runSharpeCalc);
    });

    document.querySelectorAll("[data-return-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-return-preset");
        var ta = document.getElementById("s_returns");
        if (ta && PRESETS[key]) {
          ta.value = PRESETS[key];
          runSharpeCalc();
        }
      });
    });

    // Respect ?calc=funding|kelly|sharpe deep links for Programmatic SEO
    var params = new URLSearchParams(window.location.search || "");
    var initial = params.get("calc");
    if (initial && ["funding", "kelly", "sharpe"].indexOf(initial) >= 0) {
      activateTab(initial);
    }

    runFundingCalc();
    runKellyCalc();
    runSharpeCalc();
  });
})();
