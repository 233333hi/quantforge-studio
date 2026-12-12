/**
 * QuantForge 1000x Customer Support Concierge Widget (Zero Dependencies)
 * ----------------------------------------------------------------------
 * Works BOTH:
 *   1. Live against QuantForge Revenue Hub (`POST /api/v1/support/triage`) for
 *      sub-50ms order lookup, instant signed license recovery & fresh download tokens.
 *   2. Offline-graceful on static Cloudflare Pages / Vercel / GitHub Pages sites
 *      with deterministic EN/ZH instant troubleshooting, refund guidance & CLI doctor snippets.
 * Zero PII stored in localStorage or cookies.
 */
(function () {
  "use strict";

  function detectLang(text, selected) {
    if (selected === "en" || selected === "zh") return selected;
    return /[\u4e00-\u9fff]/.test(text || "") ? "zh" : "en";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatReplyHtml(text) {
    return escapeHtml(text)
      .replace(/```[a-z]*\n([\s\S]*?)```/g, '<pre class="qf-code">$1</pre>')
      .replace(/`([^`]+)`/g, '<code class="qf-inline">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");
  }

  function offlineConciergeFallback(message, orderRef, langPref) {
    var t0 = performance.now();
    var lang = detectLang(message, langPref);
    var lower = (message || "").toLowerCase();
    var category = "general_guidance";
    var reply = "";
    var actions = [];

    if (/(refund|money back|cancel|退款|退货|取消订单)/.test(lower)) {
      category = "refund_request";
      reply = lang === "zh"
        ? "完全理解，零扯皮——我们提供 **14 天无理由全额退款保障**。请将您的订单号" + (orderRef ? "（`" + orderRef + "`）" : "") + "发送至 **support@quantforge.studio**，或直接回复 Creem / Paddle / 爱发电 付款确认邮件，我们会在 1 个工作日内为您全额原路退回。"
        : "Zero hoops, zero friction—every product is backed by our **14-day no-questions-asked refund policy**. Send your order ID" + (orderRef ? " (`" + orderRef + "`)" : "") + " to **support@quantforge.studio** or reply to your MoR receipt email and we'll process a full reversal within 1 business day.";
      actions.push({ label: lang === "zh" ? "查看 14 天退款政策" : "View 14-Day Refund Policy", url: "refund.html" });
    } else if (/(license|key|recover|download|激活码|许可|找回|下载)/.test(lower)) {
      category = "license_recovery";
      reply = lang === "zh"
        ? "马上为您找回！如果您已连接到在线 Hub，系统会在 50ms 内按订单号秒级重发签名激活码与 24 小时下载链接。当前为纯静态模式：请核对您的订单号" + (orderRef ? "（`" + orderRef + "`）" : "") + "并发送至 **support@quantforge.studio**，或运行 `python doctor.py --repair` 自动修复本地 `.quantforge.license` 粘贴空格问题。"
        : "We'll get your key right back! When connected to the live Hub, your order ID triggers instant 50ms license & 24h download recovery. In static-site mode, email your order ref" + (orderRef ? " (`" + orderRef + "`)" : "") + " to **support@quantforge.studio**—and if your key shows an invalid format locally, run `python doctor.py --repair` to strip copy-paste whitespace automatically.";
      actions.push({ label: lang === "zh" ? "复制自检命令" : "Copy Doctor Command", command: "python doctor.py --repair" });
    } else if (/(python|node|windows|error|install|utf|报错|安装|乱码|环境)/.test(lower)) {
      category = "setup_troubleshooting";
      reply = lang === "zh"
        ? "绝大多数 Windows/macOS/Linux 环境问题都能 **1 秒自动修复**！请在产品解压目录运行：\n```powershell\npython doctor.py --repair --lang zh\n```\n它会自动排查 Windows Store `python3` 空壳、UTF-8 编码、磁盘/内存与离线签名。"
        : "Almost every local environment issue can be diagnosed and auto-fixed in under 1 second! Run inside your unpacked toolkit folder:\n```bash\npython doctor.py --repair\n```\nIt verifies Python 3.10+, catches broken Windows Store stubs, repairs UTF-8 encoding, and checks offline license signatures.";
      actions.push({ label: lang === "zh" ? "复制修复命令" : "Copy Repair Command", command: "python doctor.py --repair" });
    } else if (/(api|x402|402|openapi|mcp|webhook|接口|调用)/.test(lower)) {
      category = "api_integration";
      reply = lang === "zh"
        ? "QuantForge 微 API 中心支持 **预付 `X-API-Key`** 与 **HTTP `x402` 按次微支付** 双模式，覆盖 5 个核心端点（本地 p99 < 15ms）：`/api/v1/prompt-audit`、`/api/v1/json-extract`、`/api/v1/quant-signals`、`/api/v1/backtest-check`、`/api/v1/bounty-ev`。"
        : "The QuantForge Micro-API Hub supports both prepaid `X-API-Key` credits and pay-per-call HTTP `x402` (Base USDC) across 5 sub-15ms endpoints: `/api/v1/prompt-audit`, `/api/v1/json-extract`, `/api/v1/quant-signals`, `/api/v1/backtest-check`, and `/api/v1/bounty-ev`.";
      actions.push({ label: lang === "zh" ? "查看定价与额度" : "View API Pricing", url: "pricing.html" });
    } else {
      reply = lang === "zh"
        ? "您好！我是 QuantForge 24/7 秒级客服助手。直接告诉我您遇到的具体问题——找回激活码、1 秒环境排查、14 天退款、或是 API 接入——我们会第一时间给出可直接执行的解决方案！"
        : "Hi! I'm the QuantForge Instant Concierge. Ask about license recovery, <1s setup troubleshooting (`doctor.py`), 14-day refunds, or Micro-API integration, and I'll give you an immediate actionable fix.";
      actions.push({ label: lang === "zh" ? "打开免费量化计算器" : "Try Free Quant Calculators", url: "calculators.html" });
    }

    return {
      ok: true,
      mode: "static_fallback",
      ticket_id: "STATIC-" + Math.random().toString(16).slice(2, 8).toUpperCase(),
      lang: lang,
      category: category,
      resolved_instantly: true,
      latency_ms: Number((performance.now() - t0).toFixed(2)),
      reply: reply,
      next_actions: actions
    };
  }

  function mountConcierge(container) {
    var hubUrl = (container.getAttribute("data-hub-url") || "").replace(/\/$/, "");
    container.innerHTML =
      '<div class="concierge-shell">' +
      '  <div class="concierge-head">' +
      '    <div><strong>INSTANT SUPPORT CONCIERGE</strong> <span class="badge-teal">&lt;50ms SLA · EN / 中文</span></div>' +
      '    <select id="qfLang" aria-label="Language">' +
      '      <option value="auto">Auto (EN / 中文)</option>' +
      '      <option value="en">English</option>' +
      '      <option value="zh">简体中文</option>' +
      '    </select>' +
      '  </div>' +
      '  <div class="concierge-quick">' +
      '    <button type="button" class="qchip" data-q="I need to recover my license key and download link">Recover License</button>' +
      '    <button type="button" class="qchip" data-q="Python setup error on Windows PowerShell">Fix Setup Error</button>' +
      '    <button type="button" class="qchip" data-q="How do I call the x402 and API-Key micro-APIs?">Micro-API Docs</button>' +
      '    <button type="button" class="qchip" data-q="我想申请 14 天无理由退款或查收据">14天退款 / 查单</button>' +
      '  </div>' +
      '  <div class="concierge-feed" id="qfFeed" aria-live="polite">' +
      '    <div class="cmsg bot">' +
      '      <div class="cmeta">CONCIERGE · READY</div>' +
      '      <div>Welcome! Share your question or paste an Order ID (e.g. <code>creem:ord_...</code> or Afdian trade number) for instant license recovery, receipt lookup, or 1-command fixes. Zero friction, bilingual EN/中文.</div>' +
      '    </div>' +
      '  </div>' +
      '  <form class="concierge-form" id="qfForm">' +
      '    <div class="cform-row">' +
      '      <input id="qfOrder" type="text" placeholder="Optional Order ID / 订单号 (e.g. creem:ord_12345)" autocomplete="off" />' +
      '    </div>' +
      '    <div class="cform-row cform-send">' +
      '      <input id="qfMsg" type="text" required placeholder="Describe what you need / 请描述您的问题..." autocomplete="off" />' +
      '      <button type="submit" class="btn btn-primary">Resolve Now</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';

    var feed = container.querySelector("#qfFeed");
    var form = container.querySelector("#qfForm");
    var msgInput = container.querySelector("#qfMsg");
    var orderInput = container.querySelector("#qfOrder");
    var langSel = container.querySelector("#qfLang");

    function appendMsg(role, meta, html, actions, extraLic) {
      var el = document.createElement("div");
      el.className = "cmsg " + role;
      var actHtml = "";
      if (actions && actions.length) {
        actHtml = '<div class="cactions">' + actions.map(function (a) {
          if (a.url) {
            return '<a class="cact" href="' + escapeHtml(a.url) + '">' + escapeHtml(a.label) + "</a>";
          }
          if (a.command) {
            return '<button type="button" class="cact" data-copy="' + escapeHtml(a.command) + '">' + escapeHtml(a.label) + "</button>";
          }
          if (a.action === "copy_license" && extraLic) {
            return '<button type="button" class="cact" data-copy="' + escapeHtml(extraLic) + '">' + escapeHtml(a.label) + "</button>";
          }
          return "";
        }).join("") + "</div>";
      }
      el.innerHTML = '<div class="cmeta">' + escapeHtml(meta) + "</div><div>" + html + "</div>" + actHtml;
      feed.appendChild(el);
      feed.scrollTop = feed.scrollHeight;
    }

    container.addEventListener("click", function (ev) {
      var chip = ev.target.closest(".qchip");
      if (chip) {
        msgInput.value = chip.getAttribute("data-q") || "";
        form.dispatchEvent(new Event("submit", { cancelable: true }));
        return;
      }
      var copyBtn = ev.target.closest("[data-copy]");
      if (copyBtn) {
        var val = copyBtn.getAttribute("data-copy") || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(function () {
            var old = copyBtn.textContent;
            copyBtn.textContent = "Copied!";
            setTimeout(function () { copyBtn.textContent = old; }, 1400);
          });
        }
      }
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var message = (msgInput.value || "").trim();
      var orderRef = (orderInput.value || "").trim();
      var lang = langSel.value || "auto";
      if (!message) return;

      appendMsg("user", "YOU" + (orderRef ? " · REF " + orderRef : ""), escapeHtml(message));
      msgInput.value = "";

      var result = null;
      var endpoint = (hubUrl || "") + "/api/v1/support/triage";
      try {
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, 2500);
        var resp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: message, order_ref: orderRef, lang: lang }),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (resp.ok) {
          result = await resp.json();
        }
      } catch (_) {
        result = null;
      }

      if (!result || !result.ok) {
        result = offlineConciergeFallback(message, orderRef, lang);
      }

      var licKey = result.recovered_license ? result.recovered_license.license_key : "";
      var meta = "CONCIERGE · " + (result.ticket_id || "LIVE") + " · " + result.latency_ms + "ms · " + (result.category || "resolved");
      appendMsg("bot", meta, formatReplyHtml(result.reply), result.next_actions || [], licKey);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var nodes = document.querySelectorAll("[data-concierge-widget]");
    for (var i = 0; i < nodes.length; i++) {
      mountConcierge(nodes[i]);
    }
  });
})();
