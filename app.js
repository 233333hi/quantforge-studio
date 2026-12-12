/**
 * QuantForge Studio — Mother-Site Shared Interactions (Zero Dependencies)
 */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    // 1. Pricing Region Switcher (Global USD vs Domestic CNY)
    var toggles = document.querySelectorAll("[data-region-btn]");
    var panels = document.querySelectorAll("[data-region-panel]");
    if (toggles.length && panels.length) {
      toggles.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var target = btn.getAttribute("data-region-btn");
          toggles.forEach(function (b) {
            b.classList.toggle("active", b === btn);
            b.setAttribute("aria-pressed", b === btn ? "true" : "false");
          });
          panels.forEach(function (p) {
            p.style.display = p.getAttribute("data-region-panel") === target ? "block" : "none";
          });
        });
      });
    }

    // 2. Copy-to-Clipboard buttons for CLI commands & snippets
    document.querySelectorAll("[data-copy-text]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy-text") || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            var orig = btn.textContent;
            btn.textContent = "Copied";
            setTimeout(function () { btn.textContent = orig; }, 1400);
          });
        }
      });
    });

    // 3. Instant License Integrity Verifier on support.html (Live Hub Crypto + Static Offline Fallback)
    var licForm = document.getElementById("offlineLicenseInspect");
    if (licForm) {
      var esc = function (s) {
        return String(s == null ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      };
      var fmtExpiry = function (expTs) {
        var n = Number(expTs || 0);
        if (!n || n <= 0) return "Perpetual";
        try { return new Date(n * 1000).toISOString().slice(0, 10); } catch (_) { return String(expTs); }
      };
      var renderOfflineInspect = function (raw, out, t0) {
        var dt = (performance.now() - t0).toFixed(2);
        if (/^YGCN-[A-Z0-9]{2,10}-20\d{4}-[A-F0-9]{6}-[A-F0-9]{12}$/i.test(raw)) {
          var s = raw.toUpperCase().split("-");
          out.innerHTML = '<div class="callout"><strong>OFFLINE FORMAT VALID (YGCN)</strong> · Tier: <code>' + esc(s[1]) + '</code> · Issued: <code>' + esc(s[2]) + '</code> · Fingerprint: <code>' + esc(s[3]) + '</code> · <code>' + dt + ' ms</code>.<br/>Run <code>python doctor.py --license "' + esc(raw) + '"</code> locally for offline HMAC-12 cryptographic check.</div>';
          return;
        }
        var parts = raw.split(".");
        if (parts.length === 3 && parts[0].indexOf("-") > 0 && /^(APRO|ASHLD|TFORGE|AGOPS|QMCP|CNPRO|QFS)-(v1|ed1)$/i.test(parts[0])) {
          try {
            var b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
            while (b64.length % 4) b64 += "=";
            var payload = JSON.parse(atob(b64));
            var seatsVal = Number(payload.seats || 1) >= 999 ? "Unlimited (Org)" : String(payload.seats || 1);
            out.innerHTML = '<div class="callout"><strong>OFFLINE STRUCTURE VERIFIED (' + esc(parts[0]) + ')</strong> · SKU: <code>' + esc(payload.sku || "-") + '</code> · Tier: <code>' + esc(payload.tier || "-") + '</code> · Seats: <code>' + esc(seatsVal) + '</code> · Expiry: <code>' + esc(fmtExpiry(payload.exp)) + '</code> · <code>' + dt + ' ms</code>.<br/>Full cryptographic signature verification runs offline inside your toolkit or via <code>python doctor.py --license</code>.</div>';
            return;
          } catch (_) {}
        }
        out.innerHTML = '<div class="callout warn"><strong>Invalid License Format:</strong> Expected <code>&lt;APRO|ASHLD|TFORGE|AGOPS|QMCP|CNPRO&gt;-&lt;v1|ed1&gt;.&lt;PAYLOAD&gt;.&lt;SIG&gt;</code> or <code>YGCN-...</code>. Run <code>python doctor.py --repair</code> or paste your Order ID into the Concierge for instant recovery.</div>';
      };

      licForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var t0 = performance.now();
        var input = document.getElementById("licInspectInput");
        var orderInput = document.getElementById("licOrderRefInput");
        var out = document.getElementById("licInspectResult");
        var raw = (input && input.value ? input.value : "").replace(/[\s\u200B-\u200D\uFEFF"']/g, "");
        var orderRef = orderInput && orderInput.value ? orderInput.value.trim() : "";
        if (!raw) {
          out.innerHTML = '<div class="callout warn">Please paste a license key to verify.</div>';
          return;
        }
        var apiBase = (licForm.getAttribute("data-api-base") || "").trim();
        var isLiveHub = window.location.pathname.indexOf("/site/") === 0 || apiBase.length > 0;
        if (!isLiveHub || typeof fetch !== "function") {
          renderOfflineInspect(raw, out, t0);
          return;
        }
        var endpoint = (apiBase ? apiBase.replace(/\/$/, "") : "") + "/api/v1/license/verify";
        var bodyObj = { license_key: raw };
        if (orderRef) bodyObj.order_ref = orderRef;
        fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyObj)
        })
          .then(function (resp) {
            if (!resp.ok) throw new Error("hub_unavailable");
            return resp.json();
          })
          .then(function (data) {
            var lat = data.latency_ms != null ? Number(data.latency_ms).toFixed(2) : (performance.now() - t0).toFixed(2);
            if (data.valid) {
              var seatsStr = Number(data.seats || 1) >= 999 ? "Unlimited (Org)" : String(data.seats || 1);
              var expStr = data.perpetual ? "Perpetual" : fmtExpiry(data.expires_at);
              out.innerHTML = '<div class="callout"><strong>CRYPTOGRAPHICALLY VERIFIED (' + esc(data.prefix || "") + ' · ' + esc(data.alg || "v1") + ')</strong> · SKU: <code>' + esc(data.sku || "-") + '</code> · Tier: <code>' + esc(data.tier || "-") + '</code> · Seats: <code>' + esc(seatsStr) + '</code> · Expiry: <code>' + esc(expStr) + '</code> · <code>' + esc(lat) + ' ms</code>.</div>';
            } else {
              out.innerHTML = '<div class="callout warn"><strong>SIGNATURE CHECK FAILED</strong> · Reason: <code>' + esc(data.reason || "invalid_license") + '</code> (' + esc(lat) + ' ms). Check for copy/paste truncation, run <code>python doctor.py --repair</code>, or recover by Order ID via Concierge.</div>';
            }
          })
          .catch(function () {
            renderOfflineInspect(raw, out, t0);
          });
      });
    }
  });
})();
