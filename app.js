/* Kilo AI Models — table logic (classic script, no dependencies). */
(function () {
  "use strict";

  var STORAGE_KEY = "kilo-models-table:v1";
  var COMPARE_KEY = "kilo-models-compare:v1";
  var DIRECT_URL = "https://ai-gateway.kilo.ai/api/v1/models";
  var PROXY_URL = "./api/v1/models";
  var KNOWN_FIELDS = ["name", "pricing", "context", "input", "output", "created", "expires"];
  var EXTRA_KEYS = ["request", "image", "web_search", "internal_reasoning", "input_cache_read", "input_cache_write", "discount"];

  // Release-age filter: id, label and the trailing window (seconds) it matches.
  // "any" disables the filter. A model is only included when its `created`
  // falls inside the window; models with unknown `created` are excluded.
  var AGE_OPTIONS = [
    { id: "any", label: "Any", seconds: null },
    { id: "1w", label: "1 Week", seconds: 7 * 24 * 3600 },
    { id: "1m", label: "1 Month", seconds: 30 * 24 * 3600 },
    { id: "3m", label: "3 Month", seconds: 90 * 24 * 3600 },
    { id: "6m", label: "6 Month", seconds: 180 * 24 * 3600 },
    { id: "1y", label: "1 Year", seconds: 365 * 24 * 3600 }
  ];

  function ageOption(id) {
    for (var i = 0; i < AGE_OPTIONS.length; i++) {
      if (AGE_OPTIONS[i].id === id) return AGE_OPTIONS[i];
    }
    return AGE_OPTIONS[0];
  }

  // Row-sort vocabulary for the compare grid (add-compare-sort-coloring,
  // design decision 1): every sortable row key with its quality direction
  // and its button action. bestIsMax — the largest value is best (Context,
  // Created, Expires); the smallest is best for prices and name. discount
  // is never a sort field (a percentage, not a price).
  var SORT_FIELDS = {
    name: { bestIsMax: false, action: "alphabetically first" },
    input: { bestIsMax: false, action: "cheapest first" },
    output: { bestIsMax: false, action: "cheapest first" },
    request: { bestIsMax: false, action: "cheapest first" },
    image: { bestIsMax: false, action: "cheapest first" },
    web_search: { bestIsMax: false, action: "cheapest first" },
    internal_reasoning: { bestIsMax: false, action: "cheapest first" },
    input_cache_read: { bestIsMax: false, action: "cheapest first" },
    input_cache_write: { bestIsMax: false, action: "cheapest first" },
    context: { bestIsMax: true, action: "biggest first" },
    created: { bestIsMax: true, action: "newest first" },
    expires: { bestIsMax: true, action: "farthest first" }
  };
  var SORT_FIELD_KEYS = Object.keys(SORT_FIELDS);

  var COPY_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="5" y="5" width="9" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 5V3a2 2 0 0 0-2-2H3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  var INFO_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2v3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="4.9" r="1.05" fill="currentColor"/></svg>';
  // Two-column glyph for the per-row compare toggle; filled while added.
  var COMPARE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><rect x="2.5" y="2.5" width="4.5" height="11" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="9" y="2.5" width="4.5" height="11" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  // Six-dot drag grip (two columns of three dots) for column reordering.
  var GRIP_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="6" cy="4" r="1.4" fill="currentColor"/><circle cx="10" cy="4" r="1.4" fill="currentColor"/><circle cx="6" cy="8" r="1.4" fill="currentColor"/><circle cx="10" cy="8" r="1.4" fill="currentColor"/><circle cx="6" cy="12" r="1.4" fill="currentColor"/><circle cx="10" cy="12" r="1.4" fill="currentColor"/></svg>';

  // ---- state --------------------------------------------------------------

  function loadState() {
    var defaults = { sortField: "name", sortDir: "asc", search: "", age: "any" };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaults;
      return {
        sortField: KNOWN_FIELDS.indexOf(parsed.sortField) !== -1 ? parsed.sortField : defaults.sortField,
        sortDir: parsed.sortDir === "asc" || parsed.sortDir === "desc" ? parsed.sortDir : defaults.sortDir,
        search: typeof parsed.search === "string" ? parsed.search : "",
        age: AGE_OPTIONS.some(function (o) { return o.id === parsed.age; }) ? parsed.age : defaults.age
      };
    } catch (e) {
      return defaults;
    }
  }

  var state = loadState();

  // Compare persistence (design decision 6): {"ids":[ … ], "view": …,
  // "sort": …} — column order plus the active view plus the active row sort;
  // same guards as the table key — try/catch around read+parse, shape
  // validation, string-only ids, duplicates collapsed first-wins, view
  // validated against the two ids. The sort validates independently of
  // ids/view (add-compare-sort-coloring design decision 4): kept only as a
  // known row key with a known direction; anything else (unknown field, bad
  // direction, wrong shape, absent) degrades to unsorted with the rest of
  // the state intact. Old {ids, view} values load unsorted — no migration.
  function loadCompareState() {
    var fallback = { ids: [], view: "models", sort: null };
    try {
      var raw = window.localStorage.getItem(COMPARE_KEY);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fallback;
      var ids = [];
      if (Array.isArray(parsed.ids)) {
        parsed.ids.forEach(function (id) {
          if (typeof id === "string" && ids.indexOf(id) === -1) ids.push(id);
        });
      }
      var sort = null;
      var s = parsed.sort;
      if (s && typeof s === "object" && !Array.isArray(s) &&
          SORT_FIELD_KEYS.indexOf(s.field) !== -1 &&
          (s.dir === "asc" || s.dir === "desc")) {
        sort = { field: s.field, dir: s.dir };
      }
      return { ids: ids, view: parsed.view === "compare" ? "compare" : "models", sort: sort };
    } catch (e) {
      return fallback;
    }
  }

  var MODELS = [];
  var FETCHED_AT = null;
  var VIA = null;
  var SEARCH_TIMER = null;

  // Compare view state — compareIds holds the model ids in column order (the
  // manual order) and is the single source of truth (design decision 3);
  // compareSort is the persisted sort overlay {field, dir} or null
  // (add-compare-sort-coloring design decision 4) — it reorders the visible
  // columns only, never compareIds; emptyColumns counts the empty columns
  // with a search field on top. Persistence lands under kilo-models-compare:v1.
  var COMPARE_EMPTY_DEFAULT = 1;
  var LABEL_COL_WIDTH = 160;
  var MODEL_COL_WIDTH = 280; // the ~280 px cap — widened so names breathe
  var ADD_COL_WIDTH = 44;
  var COL_GAP = 10; // must match border-spacing and the negative margin-left
                    // on .compare-table in styles.css — three synced values
                    // (design decision 4): change one, change all three
  var compareStored = loadCompareState();
  var compareIds = compareStored.ids;
  var compareSort = compareStored.sort || null;
  // The empty search column is shown only when no model is compared: the
  // restored count is derived from the persisted ids at boot
  // (fix-compare-reload-empty-column design decision 1) — a pure function
  // of the ids, never persisted itself.
  var emptyColumns = compareStored.ids.length === 0 ? COMPARE_EMPTY_DEFAULT : 0;
  var activeView = compareStored.view;

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable — ignore */ }
  }

  // The sort field is always written — null when unsorted (design decision
  // 4); kilo-models-table:v1 is untouched by any compare operation.
  function saveCompare() {
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify({
        ids: compareIds, view: activeView, sort: compareSort
      }));
    } catch (e) { /* storage unavailable — ignore */ }
  }

  // ---- elements -----------------------------------------------------------

  var searchInput = document.getElementById("search");
  var statusLine = document.getElementById("status-line");
  var statusArea = document.getElementById("status-area");
  var loadingState = document.getElementById("loading-state");
  var errorState = document.getElementById("error-state");
  var emptyState = document.getElementById("empty-state");
  var errorCause = document.getElementById("error-cause");
  var errorInstructions = document.getElementById("error-instructions");
  var errorHint = document.getElementById("error-hint");
  var emptyText = document.getElementById("empty-text");
  var clearBtn = document.getElementById("clear-btn");
  var retryBtn = document.getElementById("retry-btn");
  var tableWrapper = document.getElementById("table-wrapper");
  var modelsBody = document.getElementById("models-body");
  var tooltip = document.getElementById("tooltip");
  var ths = Array.prototype.slice.call(document.querySelectorAll("th[data-sort]"));
  var ageButtons = Array.prototype.slice.call(document.querySelectorAll(".age-filter-buttons button[data-age]"));

  var modelsControls = document.getElementById("models-controls");
  var modelsView = document.getElementById("models-view");
  var compareView = document.getElementById("compare-view");
  var compareCount = document.getElementById("compare-count");
  var compareClearBtn = document.getElementById("compare-clear-btn");
  var compareTable = document.getElementById("compare-table");
  var compareColgroup = document.getElementById("compare-colgroup");
  var compareHeadRow = document.getElementById("compare-head-row");
  var compareBody = document.getElementById("compare-body");
  var viewButtons = Array.prototype.slice.call(document.querySelectorAll("[data-view]"));

  // ---- helpers -------------------------------------------------------------

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Attribute-safe variant: escapes HTML and turns newlines into refs.
  function attr(text) {
    return escapeHtml(text).replace(/\n/g, "&#10;");
  }

  function numOrNull(value) {
    if (value === null || value === undefined) return null;
    var s = String(value).trim();
    if (s === "") return null;
    var n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  // Pricing values are strings; "-1" marks a dynamic price.
  function priceNum(raw) {
    if (raw === null || raw === undefined) return null;
    var s = String(raw).trim();
    if (s === "" || s.toLowerCase() === "null" || s === "-1") return null;
    var n = Number(s);
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  }

  function createdNum(model) {
    var n = numOrNull(model.created);
    return n === null || n <= 0 ? null : n;
  }

  function expiresStr(model) {
    var v = model.expiration_date;
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (s === "" || s.toLowerCase() === "null") return null;
    return s;
  }

  function modList(model, key) {
    var arch = model.architecture;
    var arr = arch && typeof arch === "object" && Array.isArray(arch[key]) ? arch[key] : null;
    if (!arr) return null;
    var cleaned = [];
    for (var i = 0; i < arr.length; i++) {
      var v = String(arr[i]).trim();
      if (v && cleaned.indexOf(v) === -1) cleaned.push(v);
    }
    if (cleaned.length === 0) return null;
    cleaned.sort(function (a, b) { return a.localeCompare(b, "en"); });
    return cleaned;
  }

  function modalityKey(model, key) {
    var list = modList(model, key);
    return list ? list.join(",") : null;
  }

  function formatPerM(value) {
    if (value === 0) return "$0.00/M";
    if (value >= 1) return "$" + value.toFixed(2) + "/M";
    var s = value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return "$" + s + "/M";
  }

  function formatContext(n) {
    return new Intl.NumberFormat("en-US").format(n);
  }

  function formatDate(seconds) {
    var d = new Date(seconds * 1000);
    if (isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  function formatTime(ts) {
    var d = new Date(ts);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function extraPricing(model) {
    var pricing = model.pricing;
    if (!pricing || typeof pricing !== "object") return [];
    var extra = [];
    EXTRA_KEYS.forEach(function (key) {
      var raw = pricing[key];
      if (raw === null || raw === undefined) return;
      var s = String(raw).trim();
      if (s === "" || s.toLowerCase() === "null") return;
      // A zero discount carries no information — hide it.
      if (key === "discount" && numOrNull(s) === 0) return;
      extra.push({ key: key, raw: s });
    });
    extra.sort(function (a, b) {
      return extraLabel(a.key).localeCompare(extraLabel(b.key), "en", { sensitivity: "base" });
    });
    return extra;
  }

  var EXTRA_LABELS = {
    request: "Request",
    image: "Image",
    web_search: "Web search",
    internal_reasoning: "Internal reasoning",
    input_cache_read: "Input cache read",
    input_cache_write: "Input cache write",
    discount: "Discount"
  };

  function extraLabel(key) {
    if (EXTRA_LABELS[key]) return EXTRA_LABELS[key];
    return String(key).replace(/[_-]+/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function extraValueText(item) {
    if (item.key === "discount") {
      var d = numOrNull(item.raw);
      return d === null ? item.raw : d + "%";
    }
    var n = numOrNull(item.raw);
    if (n === null) return item.raw;
    return formatPerM(n * 1e6);
  }

  function extraTooltipRows(extra) {
    return extra.map(function (item) {
      return { label: extraLabel(item.key), value: extraValueText(item) };
    });
  }

  function pricingTooltipHtml(rows) {
    if (!Array.isArray(rows)) return "";
    var html = '<div class="tooltip-pricing">';
    rows.forEach(function (row) {
      if (!row || typeof row !== "object") return;
      var label = String(row.label || "");
      var value = String(row.value || "");
      if (!label && !value) return;
      html += '<div class="tooltip-row"><span class="tooltip-label">' + escapeHtml(label) + '</span><span class="tooltip-value">' + escapeHtml(value) + '</span></div>';
    });
    return html + '</div>';
  }

  // ---- data layer ----------------------------------------------------------

  function normalize(json) {
    var list;
    if (Array.isArray(json)) {
      // Legacy wrapper: [{ "data": [ … ] }] — or a bare array of models.
      if (json.length === 1 && json[0] && typeof json[0] === "object" && !Array.isArray(json[0]) && Array.isArray(json[0].data)) {
        list = json[0].data;
      } else {
        list = json;
      }
    } else if (json && typeof json === "object" && Array.isArray(json.data)) {
      list = json.data;
    } else {
      throw new Error('Unexpected response shape — expected {"data":[…]}');
    }
    return list.filter(function (m) {
      return m && typeof m === "object" && !Array.isArray(m) && m.id;
    });
  }

  function summarizeBody(body) {
    try {
      var parsed = JSON.parse(body);
      if (parsed && parsed.error) return parsed.error + (parsed.detail ? ": " + parsed.detail : "");
    } catch (e) { /* not JSON */ }
    var s = String(body).trim();
    return s.length > 160 ? s.slice(0, 160) + "…" : s;
  }

  function fetchModels() {
    var isFile = location.protocol === "file:";
    var attempts = [{ url: PROXY_URL, via: "via local proxy" }];
    if (isFile) attempts.push({ url: DIRECT_URL, via: "direct" });
    var errors = [];

    function attempt(i) {
      if (i >= attempts.length) {
        var primary = isFile ? errors[errors.length - 1] : errors[0];
        var cause = primary && primary.msg ? primary.msg : "Network request failed";
        if (isFile) {
          cause = "Direct fetch blocked — the gateway does not send CORS headers for browser requests (" + cause + ")";
        }
        return Promise.reject(new Error(cause));
      }
      var current = attempts[i];
      return fetch(current.url, { cache: "no-store", headers: { "Accept": "application/json" } })
        .then(function (res) {
          if (!res.ok) {
            return res.text().then(function (body) {
              var err = new Error("HTTP " + res.status + (body ? " — " + summarizeBody(body) : ""));
              err.via = current.via;
              throw err;
            });
          }
          return res.json().then(function (json) {
            return { models: normalize(json), via: current.via };
          });
        })
        .catch(function (err) {
          errors.push({ via: current.via, msg: err && err.message ? err.message : String(err) });
          return attempt(i + 1);
        });
    }

    return attempt(0);
  }

  // ---- rendering -----------------------------------------------------------

  function matchesSearch(model, q) {
    if (!q) return true;
    return String(model.name || "").toLowerCase().indexOf(q) !== -1 ||
           String(model.id || "").toLowerCase().indexOf(q) !== -1 ||
           String(model.description || "").toLowerCase().indexOf(q) !== -1;
  }

  function matchesAge(model) {
    var opt = ageOption(state.age);
    if (!opt.seconds) return true;
    var created = createdNum(model);
    if (created === null) return false;
    return created >= Date.now() / 1000 - opt.seconds;
  }

  function updateAgeFilterButtons() {
    ageButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-age") === state.age;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function priceLineHtml(raw) {
    if (raw === null || raw === undefined) return '<span class="muted">—</span>';
    var s = String(raw).trim();
    if (s === "") return '<span class="muted">—</span>';
    if (s === "-1") return '<span class="chip chip-dynamic">dynamic</span>';
    var n = Number(s);
    if (!Number.isFinite(n)) return escapeHtml(s);
    return escapeHtml(formatPerM(n * 1e6));
  }

  function badgesHtml(list) {
    if (!list) return '<span class="muted">—</span>';
    return list.map(function (m) { return '<span class="badge">' + escapeHtml(m) + '</span>'; }).join("");
  }

  function renderRow(model) {
    var id = String(model.id || "");
    var name = String(model.name || "").trim() || id;
    var isFree = model.isFree === true;
    var pricing = model.pricing && typeof model.pricing === "object" ? model.pricing : {};
    var extra = extraPricing(model);

    var description = String(model.description || "").trim();
    var infoBtn = description
      ? '<button type="button" class="icon-btn info-btn" data-tooltip="' + attr(description) + '" aria-label="' + attr(description) + '">' + INFO_ICON + '</button>'
      : "";

    // Per-row compare toggle (models-table delta; design decision 8): adds or
    // removes the model from the comparison; two states, aria-pressed marks
    // membership.
    var inCompare = compareIds.indexOf(id) !== -1;
    var compareAria = (inCompare ? "Remove " : "Add ") + name + (inCompare ? " from" : " to") + " comparison";
    var compareBtn = '<button type="button" class="icon-btn compare-btn' + (inCompare ? " compared" : "") +
      '" data-compare="' + escapeHtml(id) + '" aria-pressed="' + (inCompare ? "true" : "false") +
      '" title="' + attr(compareAria) + '" aria-label="' + attr(compareAria) + '">' + COMPARE_ICON + '</button>';

    var extraBtn = "";
    if (extra.length) {
      var extraRows = extraTooltipRows(extra);
      var extraAria = "Additional pricing: " + extraRows.map(function (row) { return row.label + ": " + row.value; }).join(", ");
      extraBtn = '<button type="button" class="chip chip-extra" data-tooltip-pricing="' + attr(JSON.stringify(extraRows)) + '" aria-label="' + attr(extraAria) + '">+' + extra.length + '</button>';
    }

    var pricingHtml =
      '<div class="pricing-wrap">' +
        '<div class="pricing-lines">' +
          '<div class="price-line"><span class="price-tag">IN</span><span>' + priceLineHtml(pricing.prompt) + '</span></div>' +
          '<div class="price-line"><span class="price-tag">OUT</span><span>' + priceLineHtml(pricing.completion) + '</span></div>' +
        '</div>' +
        extraBtn +
      '</div>';

    var ctx = numOrNull(model.context_length);
    var ctxHtml = ctx === null ? '<span class="muted">—</span>' : escapeHtml(formatContext(ctx));

    var inputModalities = modList(model, "input_modalities");
    var outputModalities = modList(model, "output_modalities");

    var created = createdNum(model);
    var createdHtml = created === null
      ? '<span class="muted">unknown</span>'
      : escapeHtml(formatDate(created) || "unknown");

    var exp = expiresStr(model);
    var expiresHtml;
    if (exp === null) {
      expiresHtml = '<span class="muted">—</span>';
    } else {
      expiresHtml = escapeHtml(exp) + ' <span class="badge badge-danger" title="Model is deprecated — expires ' + escapeHtml(exp) + '">Deprecated</span>';
    }

    var idLine = name !== id ? '<span class="model-id">' + escapeHtml(id) + '</span>' : "";

    return '<tr>' +
      '<td class="cell-name"><div class="name-line">' +
        '<span class="free-dot ' + (isFree ? "free" : "paid") + '" title="' + (isFree ? "Free model" : "Paid model") + '">$</span>' +
        '<span class="model-name">' + escapeHtml(name) + '</span>' +
        '<span class="name-actions">' +
          '<button type="button" class="icon-btn copy-btn" data-copy="' + escapeHtml(id) + '" title="Copy model id" aria-label="Copy model id: ' + escapeHtml(id) + '">' + COPY_ICON + '</button>' +
          compareBtn +
          infoBtn +
        '</span>' +
      '</div>' + idLine + '</td>' +
      '<td class="cell-pricing">' + pricingHtml + '</td>' +
      '<td class="cell-context">' + ctxHtml + '</td>' +
      '<td class="cell-modalities">' + badgesHtml(inputModalities) + '</td>' +
      '<td class="cell-modalities">' + badgesHtml(outputModalities) + '</td>' +
      '<td class="cell-created">' + createdHtml + '</td>' +
      '<td class="cell-expires">' + expiresHtml + '</td>' +
    '</tr>';
  }

  function byId(a, b) {
    return String(a.id || "").localeCompare(String(b.id || ""));
  }

  function isUnknown(model, field) {
    switch (field) {
      case "name": return !String(model.name || model.id || "").trim();
      case "pricing": return priceNum(model.pricing && model.pricing.prompt) === null;
      case "context": return numOrNull(model.context_length) === null;
      case "input": return modList(model, "input_modalities") === null;
      case "output": return modList(model, "output_modalities") === null;
      case "created": return createdNum(model) === null;
      case "expires": return expiresStr(model) === null;
      default: return false;
    }
  }

  function compareModels(a, b) {
    var field = state.sortField;
    var dir = state.sortDir === "asc" ? 1 : -1;

    if (field === "pricing") {
      var ap = priceNum(a.pricing && a.pricing.prompt);
      var bp = priceNum(b.pricing && b.pricing.prompt);
      if (ap === null && bp === null) return byId(a, b);
      if (ap === null) return 1;
      if (bp === null) return -1;
      if (ap !== bp) return (ap - bp) * dir;
      var ac = priceNum(a.pricing && a.pricing.completion);
      var bc = priceNum(b.pricing && b.pricing.completion);
      if (ac === null && bc === null) return byId(a, b);
      if (ac === null) return 1;
      if (bc === null) return -1;
      if (ac !== bc) return (ac - bc) * dir;
      return byId(a, b);
    }

    var au = isUnknown(a, field);
    var bu = isUnknown(b, field);
    if (au && bu) return byId(a, b);
    if (au) return 1;
    if (bu) return -1;

    var c;
    switch (field) {
      case "name":
        c = String(a.name || a.id || "").toLowerCase().localeCompare(String(b.name || b.id || "").toLowerCase(), "en", { sensitivity: "base" });
        break;
      case "context":
        c = Number(a.context_length) - Number(b.context_length);
        break;
      case "input":
        c = String(modalityKey(a, "input_modalities")).localeCompare(String(modalityKey(b, "input_modalities")), "en", { sensitivity: "base" });
        break;
      case "output":
        c = String(modalityKey(a, "output_modalities")).localeCompare(String(modalityKey(b, "output_modalities")), "en", { sensitivity: "base" });
        break;
      case "created":
        c = createdNum(a) - createdNum(b);
        break;
      case "expires":
        c = expiresStr(a).localeCompare(expiresStr(b));
        break;
      default:
        c = 0;
    }
    if (c === 0) c = byId(a, b);
    return c * dir;
  }

  function updateHeaders() {
    ths.forEach(function (th) {
      var field = th.getAttribute("data-sort");
      if (field === state.sortField) {
        th.setAttribute("aria-sort", state.sortDir === "asc" ? "ascending" : "descending");
      } else {
        th.setAttribute("aria-sort", "none");
      }
    });
  }

  // The loading and error boxes are shared by both views (one fetch, one data
  // state); the empty-state box is filter-driven and only shown while the
  // models view is active (design decision 1).
  var statusMode = "none";

  function setStatusArea(which) {
    statusMode = which;
    loadingState.hidden = which !== "loading";
    errorState.hidden = which !== "error";
    emptyState.hidden = !(which === "empty" && activeView === "models");
    statusArea.hidden = which === "none" || (which === "empty" && activeView !== "models");
  }

  function render() {
    hideTooltip();
    updateHeaders();

    updateAgeFilterButtons();

    var q = state.search.trim().toLowerCase();
    var filtered = MODELS.filter(function (m) { return matchesSearch(m, q) && matchesAge(m); });
    var sorted = filtered.slice().sort(compareModels);

    var countText = sorted.length + " of " + MODELS.length + " models";
    var age = ageOption(state.age);
    if (age.seconds) countText += " · released in last " + age.label.toLowerCase();
    if (FETCHED_AT) countText += " · fetched " + formatTime(FETCHED_AT);
    if (VIA) countText += " · " + VIA;
    statusLine.textContent = countText;

    if (sorted.length === 0) {
      tableWrapper.hidden = true;
      setStatusArea("empty");
      var reasons = [];
      if (q) reasons.push("match \u201C" + state.search.trim() + "\u201D");
      if (age.seconds) reasons.push("released within the last " + age.label.toLowerCase());
      emptyText.textContent = reasons.length ? "No models " + reasons.join(" and ") : "No models to display";
      clearBtn.hidden = !q && !age.seconds;
      return;
    }

    tableWrapper.hidden = false;
    setStatusArea("none");
    modelsBody.innerHTML = sorted.map(renderRow).join("");
  }

  // ---- compare view ---------------------------------------------------------

  function updateViewSwitcher() {
    viewButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-view") === activeView;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  // Toggles the view containers and switcher states, then renders the target
  // from the already-loaded MODELS — no fetch, so switching is instant (design
  // decision 1). The loading/error boxes stay view-independent; the empty box
  // is re-evaluated for the active view.
  function switchView(view) {
    if (view !== "models" && view !== "compare") return;
    activeView = view;
    modelsControls.hidden = view !== "models";
    modelsView.hidden = view !== "models";
    compareView.hidden = view !== "compare";
    updateViewSwitcher();
    saveCompare(); // the active view persists across reloads (gate decision)
    if (view === "compare") {
      renderCompare();
    } else {
      render();
    }
    setStatusArea(statusMode);
  }

  // Applies the stored active view to the containers at boot, before any
  // fetch, so a reload returns to the view that was open.
  function applyInitialView() {
    modelsControls.hidden = activeView !== "models";
    modelsView.hidden = activeView !== "models";
    compareView.hidden = activeView !== "compare";
    updateViewSwitcher();
  }

  function clearCompare() {
    compareIds = [];
    emptyColumns = COMPARE_EMPTY_DEFAULT;
    replaceSlotIndex = null;
    compareSort = null; // Clear all clears the sort (design decision 7)
    refreshCompare();
  }

  function findModel(id) {
    for (var i = 0; i < MODELS.length; i++) {
      if (String(MODELS[i].id) === id) return MODELS[i];
    }
    return null;
  }

  function findExtra(model, key) {
    var extra = extraPricing(model);
    for (var i = 0; i < extra.length; i++) {
      if (extra[i].key === key) return extra[i];
    }
    return null;
  }

  // Extra-pricing cell: list-view formatting (design decision 7) — discount
  // as a percentage, everything else through priceLineHtml (dynamic chip,
  // $x/M); missing → muted "—".
  function extraCellHtml(item) {
    if (!item) return '<span class="muted">—</span>';
    if (item.key === "discount") {
      var d = numOrNull(item.raw);
      return d === null ? escapeHtml(item.raw) : escapeHtml(d + "%");
    }
    return priceLineHtml(item.raw);
  }

  // Union of the compared models' extra-pricing keys, alphabetical by label
  // (the same order as the list view's +N tooltip); a zero discount never
  // enters extraPricing, so it neither creates nor fills a row.
  function compareExtraKeys(models) {
    var keys = [];
    models.forEach(function (m) {
      extraPricing(m).forEach(function (item) {
        if (keys.indexOf(item.key) === -1) keys.push(item.key);
      });
    });
    keys.sort(function (a, b) {
      return extraLabel(a).localeCompare(extraLabel(b), "en", { sensitivity: "base" });
    });
    return keys;
  }

  // Comparable value of a compare row for one model (design decision 1): a
  // number for prices/context/created, an ISO string for expires, or null
  // when the value is undefined (missing key, "—"/"unknown" placeholder,
  // dynamic "-1" price). discount has no value — it is never marked.
  function compareRowValue(model, field) {
    switch (field) {
      case "name":
        return (String(model.name || "").trim() || String(model.id || "")).toLowerCase();
      case "input":
        return priceNum(model.pricing && typeof model.pricing === "object" ? model.pricing.prompt : null);
      case "output":
        return priceNum(model.pricing && typeof model.pricing === "object" ? model.pricing.completion : null);
      case "context":
        return numOrNull(model.context_length);
      case "created":
        return createdNum(model);
      case "expires":
        return expiresStr(model);
      default:
        break;
    }
    if (field !== "discount" && EXTRA_KEYS.indexOf(field) !== -1) {
      var item = findExtra(model, field);
      return item ? priceNum(item.raw) : null;
    }
    return null;
  }

  // Min/max marking (design decision 2): with at least two compared models,
  // every cell sharing the row's best value is marked "best" (green) and
  // every cell sharing the worst value "worst" (red); bestIsMax picks the
  // quality direction — price rows are best cheapest, Context/Created/
  // Expires best largest/latest. All-equal defined values mark green only
  // (a cell cannot be both colors); ties mark every sharing cell; undefined
  // values are never marked and never count. Returns an id → "best"/"worst"
  // map; empty below two models or when every value is undefined.
  function computeRowMarks(models, field, bestIsMax) {
    var marks = {};
    if (!models || models.length < 2) return marks;
    var defined = [];
    models.forEach(function (m) {
      var v = compareRowValue(m, field);
      if (v !== null) defined.push(v);
    });
    if (!defined.length) return marks;
    var min = defined[0];
    var max = defined[0];
    defined.forEach(function (v) {
      if (v < min) min = v; // "<" orders numbers and ISO strings alike
      if (v > max) max = v;
    });
    var best = bestIsMax ? max : min;
    var worst = bestIsMax ? min : max;
    models.forEach(function (m) {
      var v = compareRowValue(m, field);
      if (v === null) return;
      if (min === max || v === best) marks[String(m.id)] = "best";
      else if (v === worst) marks[String(m.id)] = "worst";
    });
    return marks;
  }

  // Model-name comparison for sort tie-breaks — always ascending, whatever
  // the sort direction (add-compare-sort-coloring design decision 3).
  function compareByName(a, b) {
    return String(a.name || a.id || "").toLowerCase()
      .localeCompare(String(b.name || b.id || "").toLowerCase(), "en", { sensitivity: "base" });
  }

  // One sort field under the active direction (design decision 3):
  // ascending puts the green (best) cells first, descending the red (worst)
  // first; "<" orders numbers and ISO strings alike. Undefined values sort
  // after every defined value when ascending and first (with the red group)
  // when descending; ties — equal values or both undefined — break by model
  // name ascending, always, so descending is not a plain reverse.
  function compareSortPair(a, b, field, dir) {
    var va = compareRowValue(a, field);
    var vb = compareRowValue(b, field);
    var aU = va === null;
    var bU = vb === null;
    if (aU && bU) return compareByName(a, b);
    if (aU) return dir === "desc" ? -1 : 1;
    if (bU) return dir === "desc" ? 1 : -1;
    var c = va < vb ? -1 : va > vb ? 1 : 0;
    if (c === 0) return compareByName(a, b);
    var factor = dir === "desc" ? -1 : 1;
    if (SORT_FIELDS[field].bestIsMax) factor = -factor;
    return c * factor;
  }

  // The sort overlay applied (design decision 5): a sorted copy of the model
  // list — compareIds keeps the manual order. Applies only with ≥ 2 models
  // and when the sort's row renders: a saved extra-pricing sort whose row is
  // absent keeps the state but has no visible effect.
  function sortCompareModels(models) {
    if (!compareSort || models.length < 2) return models;
    var field = compareSort.field;
    if (EXTRA_KEYS.indexOf(field) !== -1 &&
        compareExtraKeys(models).indexOf(field) === -1) {
      return models; // the row does not render — no visible effect
    }
    var dir = compareSort.dir;
    return models.slice().sort(function (a, b) {
      return compareSortPair(a, b, field, dir);
    });
  }

  function compareHeadHtml(model, pos, total) {
    var id = String(model.id || "");
    var name = String(model.name || "").trim() || id;
    var isFree = model.isFree === true;
    var aria = "Remove " + name + " from comparison";
    var gripAria = "Reorder " + name + ", position " + (pos + 1) + " of " + total +
      ". Arrow keys move the column left or right.";
    return '<th scope="col" class="compare-model-head">' +
      '<div class="compare-head-line">' +
        '<button type="button" class="icon-btn compare-grip" data-grip="' + escapeHtml(id) + '" title="' + attr(gripAria) + '" aria-label="' + attr(gripAria) + '">' + GRIP_ICON + '</button>' +
        '<span class="free-dot ' + (isFree ? "free" : "paid") + '" title="' + (isFree ? "Free model" : "Paid model") + '">$</span>' +
        '<span class="compare-head-names">' +
          '<button type="button" class="compare-name-btn" data-edit="' + escapeHtml(id) + '" title="' + attr("Replace " + name + " — search for another model in this column") + '" aria-label="' + attr("Replace " + name + " in this column") + '">' + escapeHtml(name) + '</button>' +
          '<span class="model-id">' + escapeHtml(id) + '</span>' +
        '</span>' +
        '<button type="button" class="icon-btn compare-remove-btn" data-compare-remove="' + escapeHtml(id) + '" title="' + attr(aria) + '" aria-label="' + attr(aria) + '">&#215;</button>' +
      '</div>' +
    '</th>';
  }

  // Sort control for one header cell (KIL-6 design decision 1, mirroring the
  // list view's .th-btn): one whole-header button wrapping the row label and
  // the right-aligned indicator, so clicking anywhere on the header — the
  // name, the empty space beside it, the glyph — cycles the active row
  // asc → desc → none. The glyph is a pure aria-hidden indicator; aria-sort
  // and the "Sort by" label follow the list view's pattern; the native
  // button stays keyboard-operable (Tab + Enter/Space). The delegated
  // [data-compare-sort] handler is unchanged — the attribute simply moves
  // onto this control. field null — a non-sortable row, or fewer than two
  // models compared — renders the plain label with no controls.
  function compareSortHeadHtml(label, field) {
    if (!field || !SORT_FIELDS[field]) return { attrs: "", inner: escapeHtml(label) };
    var active = compareSort && compareSort.field === field;
    var ariaSort = active ? (compareSort.dir === "asc" ? "ascending" : "descending") : "none";
    var aria = "Sort by " + label + " — " + SORT_FIELDS[field].action;
    var controls = '<button type="button" class="compare-row-sort-btn" data-compare-sort="' + escapeHtml(field) +
      '" title="' + attr(aria) + '" aria-label="' + attr(aria) + '">' +
      '<span class="compare-row-label">' + escapeHtml(label) + "</span>" +
      '<span class="compare-sort-indicator" aria-hidden="true"></span></button>';
    return {
      attrs: ' aria-sort="' + ariaSort + '"',
      inner: controls
    };
  }

  // One field row: label cell plus one <td> per model. marks (design
  // decision 2) maps a model id to "best"/"worst"; the matching <td> carries
  // the compare-best/compare-worst class. field names the row's sort key
  // (null for non-sortable rows and below two compared models) and drives
  // the row header's sort controls.
  function compareRowHtml(label, cellHtml, models, height, marks, field) {
    var cells = "";
    for (var i = 0; i < models.length; i++) {
      var mark = marks ? marks[String(models[i].id)] : null;
      cells += "<td" + (mark ? ' class="compare-' + mark + '"' : "") + ">" + cellHtml(models[i]) + "</td>";
    }
    var style = height ? ' style="height:' + height + 'px"' : "";
    var head = compareSortHeadHtml(label, field);
    return "<tr" + style + '><th scope="row"' + head.attrs + ">" + head.inner + "</th>" + cells + "</tr>";
  }

  // Field rows top→bottom (design decision 7): Description, Input, Output,
  // conditional extra-pricing rows, Context, input/output modalities, Created,
  // Expires. Every API string passes through escapeHtml/attr. entries drives
  // the column order (model columns, search columns, the drag slot); the +
  // column spans every row through its own cell. With no model column a single
  // synthetic body row gives the cards their body part (gate decision).
  // unionModels is the full compared set while dragging, so the row labels
  // stay stable; heights lock the rows to their pre-drag measurements so the
  // grid does not flap.
  function compareBodyHtml(entries, unionModels, heights) {
    var descCell = function (m) {
      var d = String(m.description || "").trim();
      return d ? escapeHtml(d) : '<span class="muted">—</span>';
    };
    var extraKeys = compareExtraKeys(unionModels);
    var rowCount = 8 + extraKeys.length;
    // Sort symbols render only with ≥ 2 models compared (design decision 7);
    // the gate uses the full compared set, so a drag preview that hides one
    // column never drops the symbols mid-gesture.
    var sortEnabled = unionModels.length >= 2;
    var hasModel = entries.some(function (en) { return en.kind === "model"; });
    if (!hasModel) {
      var spacer = "";
      entries.forEach(function (en) {
        if (en.kind === "search") spacer += '<td class="compare-empty-body"></td>';
      });
      spacer += '<td class="compare-add-body"></td>';
      return '<tr><th scope="row" class="compare-spacer-label"></th>' + spacer + "</tr>";
    }
    var firstCells = "";
    var rowModels = [];
    entries.forEach(function (en) {
      if (en.kind === "model") {
        firstCells += "<td>" + descCell(en.model) + "</td>";
        rowModels.push(en.model);
      } else if (en.kind === "search") {
        firstCells += '<td class="compare-empty-body" rowspan="' + rowCount + '"></td>';
      } else if (en.kind === "slot") {
        firstCells += '<td class="compare-drop-slot" rowspan="' + rowCount + '"></td>';
      }
    });
    firstCells += '<td class="compare-add-body" rowspan="' + rowCount + '"></td>';
    var headStyle = heights && heights[0] ? ' style="height:' + heights[0] + 'px"' : "";
    var html = "<tr" + headStyle + '><th scope="row">Description</th>' + firstCells + "</tr>";
    html += compareRowHtml("Input", function (m) {
      return priceLineHtml(m.pricing && typeof m.pricing === "object" ? m.pricing.prompt : null);
    }, rowModels, heights && heights[1], computeRowMarks(unionModels, "input", false),
    sortEnabled ? "input" : null);
    html += compareRowHtml("Output", function (m) {
      return priceLineHtml(m.pricing && typeof m.pricing === "object" ? m.pricing.completion : null);
    }, rowModels, heights && heights[2], computeRowMarks(unionModels, "output", false),
    sortEnabled ? "output" : null);
    extraKeys.forEach(function (key, i) {
      // Discount is a percentage, not a price — never marked, never sortable
      // (design decisions 1–2).
      html += compareRowHtml(extraLabel(key), function (m) {
        return extraCellHtml(findExtra(m, key));
      }, rowModels, heights && heights[3 + i],
      key === "discount" ? null : computeRowMarks(unionModels, key, false),
      sortEnabled && key !== "discount" ? key : null);
    });
    html += compareRowHtml("Context", function (m) {
      var c = numOrNull(m.context_length);
      return c === null ? '<span class="muted">—</span>' : escapeHtml(formatContext(c));
    }, rowModels, heights && heights[3 + extraKeys.length], computeRowMarks(unionModels, "context", true),
    sortEnabled ? "context" : null);
    html += compareRowHtml("Input modality", function (m) {
      return badgesHtml(modList(m, "input_modalities"));
    }, rowModels, heights && heights[4 + extraKeys.length], null, null);
    html += compareRowHtml("Output modality", function (m) {
      return badgesHtml(modList(m, "output_modalities"));
    }, rowModels, heights && heights[5 + extraKeys.length], null, null);
    html += compareRowHtml("Created", function (m) {
      var c = createdNum(m);
      return c === null ? '<span class="muted">unknown</span>' : escapeHtml(formatDate(c) || "unknown");
    }, rowModels, heights && heights[6 + extraKeys.length], computeRowMarks(unionModels, "created", true),
    sortEnabled ? "created" : null);
    html += compareRowHtml("Expires", function (m) {
      var e = expiresStr(m);
      if (e === null) return '<span class="muted">—</span>';
      return escapeHtml(e) + ' <span class="badge badge-danger" title="Model is deprecated — expires ' + escapeHtml(e) + '">Deprecated</span>';
    }, rowModels, heights && heights[7 + extraKeys.length], computeRowMarks(unionModels, "expires", true),
    sortEnabled ? "expires" : null);
    return html;
  }

  // Header of a search column: the combobox input plus its popup, and the ×
  // control — cancel for a replacement column, remove for an empty column.
  function compareSearchHeadHtml(slotKey, isReplace) {
    var removeAttr = isReplace
      ? 'data-compare-cancel-replace="' + escapeHtml(slotKey) + '"'
      : 'data-compare-empty-remove="' + escapeHtml(slotKey) + '"';
    var removeLabel = isReplace ? "Cancel replacement" : "Remove empty column";
    return '<th class="compare-empty-head" scope="col">' +
      '<div class="compare-empty-head-line">' +
        '<div class="compare-search">' +
          '<input type="search" id="compare-input-' + escapeHtml(slotKey) + '" data-slot="' + escapeHtml(slotKey) + '" class="compare-search-input" role="combobox" aria-expanded="false" aria-controls="compare-listbox-' + escapeHtml(slotKey) + '" aria-autocomplete="list" aria-activedescendant="" placeholder="Search models\u2026" aria-label="Search models to add to the comparison" autocomplete="off" spellcheck="false">' +
          '<div role="listbox" id="compare-listbox-' + escapeHtml(slotKey) + '" class="compare-listbox" hidden></div>' +
        '</div>' +
        '<button type="button" class="icon-btn compare-remove-btn" ' + removeAttr + ' title="' + removeLabel + '" aria-label="' + removeLabel + '">&#215;</button>' +
      '</div>' +
    '</th>';
  }

  // Renders the grid: sticky corner cell, one header per model column (name,
  // free/paid dot, id, ×) and per empty column (search field on top), the
  // trailing + column, the field rows and the toolbar count / Clear all
  // (design decisions 2–3 and 7).
  function renderCompare() {
    hideTooltip();
    closeComparePopup();

    var models = [];
    for (var i = 0; i < compareIds.length; i++) {
      var m = findModel(compareIds[i]);
      if (m) models.push(m); // an id unknown to the model set renders no column
    }
    // Sort overlay (add-compare-sort-coloring design decision 5): a sorted
    // copy of the model list — compareIds keeps the manual order, and all
    // downstream rendering follows the visible (possibly sorted) order.
    models = sortCompareModels(models);
    var n = models.length;
    compareCount.textContent = n === 1 ? "1 model compared" : n + " models compared";
    compareClearBtn.hidden = n === 0;

    // While dragging, the grid shows the remaining columns reflowed around
    // the dragged column's slot plus the drop seam (gate decision); the
    // dragged column itself is represented by the floating clone.
    var preview = dragPreview && findModel(dragPreview.id) ? dragPreview : null;
    var renderModels = models;
    if (preview) {
      renderModels = models.filter(function (m) {
        return String(m.id) !== preview.id;
      });
    }
    var slotAt = preview ? Math.max(0, Math.min(preview.targetIndex, renderModels.length)) : -1;
    var replacing = replaceSlotIndex !== null && replaceSlotIndex < n && !preview;
    if (replaceSlotIndex !== null && !replacing && !preview) replaceSlotIndex = null;
    // The replacement target resolves by model id (design decision 5):
    // replaceSlotIndex is a position in the manual order while the visible
    // order may be sorted — the id hits the column the user clicked.
    var replaceId = replacing ? compareIds[replaceSlotIndex] : null;
    if (replacing && !models.some(function (m) { return String(m.id) === replaceId; })) {
      replacing = false; // the target no longer resolves — exit replacement mode
      replaceSlotIndex = null;
    }

    // Column entries: model columns, search columns (trailing empty slots and
    // the in-place replacement column) and the drag slot while previewing.
    var entries = [];
    if (preview) {
      renderModels.forEach(function (m) {
        entries.push({ kind: "model", model: m });
      });
      entries.splice(slotAt, 0, { kind: "slot" });
    } else if (replacing) {
      models.forEach(function (m) {
        entries.push(String(m.id) === replaceId
          ? { kind: "search", slotKey: "r" + compareIds.indexOf(replaceId), replace: true }
          : { kind: "model", model: m });
      });
    } else {
      models.forEach(function (m) {
        entries.push({ kind: "model", model: m });
      });
    }
    for (var e = 0; e < emptyColumns; e++) {
      entries.push({ kind: "search", slotKey: "s" + (n + e), replace: false });
    }

    // Fixed column widths: label column, one per entry, trailing + column
    // (table-layout: fixed keeps the ~280 px cap). The width must be set
    // explicitly — a block-level table with width: auto fills the wrapper
    // instead of shrink-wrapping. It equals the column widths plus the
    // border-spacing gaps between and around the column boxes (COL_GAP must
    // match border-spacing in styles.css).
    var colWidths = [];
    entries.forEach(function (en) {
      colWidths.push(en.kind === "slot" ? SLOT_COL_WIDTH : MODEL_COL_WIDTH);
    });
    var sum = 0;
    colWidths.forEach(function (w) { sum += w; });
    var columnCount = colWidths.length + 2; // label + entries + trailing +
    var total = LABEL_COL_WIDTH + sum + ADD_COL_WIDTH + COL_GAP * (columnCount + 1);
    compareTable.style.width = total + "px";
    compareTable.classList.toggle("compare-table-empty", n === 0);

    var colgroup = '<col style="width:' + LABEL_COL_WIDTH + 'px">';
    colWidths.forEach(function (w) {
      colgroup += '<col style="width:' + w + 'px">';
    });
    colgroup += '<col style="width:' + ADD_COL_WIDTH + 'px">';
    compareColgroup.innerHTML = colgroup;

    // Grip "position N of M" reflects the visible order while a sort is
    // active (design decision 5) — the manual order otherwise.
    var visibleIndex = {};
    models.forEach(function (m, i) { visibleIndex[String(m.id)] = i; });

    var headThs = [];
    entries.forEach(function (en) {
      if (en.kind === "model") {
        headThs.push(compareHeadHtml(en.model, visibleIndex[String(en.model.id)], n));
      } else if (en.kind === "slot") {
        headThs.push('<th class="compare-drop-slot" scope="col"></th>');
      } else {
        headThs.push(compareSearchHeadHtml(en.slotKey, en.replace));
      }
    });
    // The corner cell carries the "Models" name sort (design decision 7),
    // rendered only with ≥ 2 models compared — below that it stays empty as
    // before.
    var corner = n >= 2 ? compareSortHeadHtml("Models", "name") : { attrs: "", inner: "" };
    var head = '<th class="compare-corner" scope="col"' + corner.attrs + ">" + corner.inner + "</th>" + headThs.join("");
    head +=
      '<th class="compare-add-head" scope="col">' +
        '<button type="button" class="compare-add-btn" data-compare-add aria-label="Add another empty column" title="Add column">+</button>' +
      '</th>';
    compareHeadRow.innerHTML = head;
    compareHeadRow.style.height = dragPreview && dragRowHeights && dragRowHeights[0]
      ? dragRowHeights[0] + "px" : "";

    compareBody.innerHTML = compareBodyHtml(entries, models,
      dragPreview && dragRowHeights ? dragRowHeights.slice(1) : null);
  }

  // Adding a model from the list retires every empty search column: the
  // session result matches the reload state — model columns and the +
  // column only (fix-compare-reload-empty-column design decision 3,
  // revised 2027-01-01). The remove branch only ever empties the
  // comparison, which ensureEmptyColumn inside refreshCompare covers.
  function toggleCompare(id) {
    var idx = compareIds.indexOf(id);
    if (idx === -1) {
      compareIds.push(id);
      emptyColumns = 0;
    } else {
      compareIds.splice(idx, 1);
    }
    refreshCompare();
  }

  function removeCompare(id) {
    var idx = compareIds.indexOf(id);
    if (idx === -1) return;
    if (replaceSlotIndex !== null) {
      if (replaceSlotIndex === idx) replaceSlotIndex = null;
      else if (replaceSlotIndex > idx) replaceSlotIndex -= 1;
    }
    compareIds.splice(idx, 1);
    refreshCompare();
  }

  // Clicking a row's sort symbol cycles the active row asc → desc → none
  // (the none state clears the sort); activating a different row replaces
  // the sort and starts at asc — only one active row at a time
  // (add-compare-sort-coloring design decision 7). One control carries both
  // sorting and clearing, so the symbol's click target is the only thing
  // next to it. Saved through the existing refreshCompare path; Clear all
  // and the cycle's none state clear the sort (removing a column keeps it).
  function toggleCompareSort(field) {
    if (!SORT_FIELDS[field]) return;
    if (compareSort && compareSort.field === field) {
      compareSort = compareSort.dir === "asc" ? { field: field, dir: "desc" } : null;
    } else {
      compareSort = { field: field, dir: "asc" };
    }
    refreshCompare();
  }

  // The empty search column is shown only when no model is compared: an
  // empty comparison never renders without its add affordance
  // (fix-compare-reload-empty-column design decision 2). "Ensure at least
  // one", not "set exactly one" — session-added + columns survive the last
  // model's removal, matching the removeEmptyColumn lone-column guard.
  function ensureEmptyColumn() {
    if (compareIds.length === 0 && emptyColumns === 0) {
      emptyColumns = COMPARE_EMPTY_DEFAULT;
    }
  }

  // Every compareIds mutation saves and refreshes both views through the
  // established re-render pattern.
  function refreshCompare() {
    ensureEmptyColumn();
    saveCompare();
    renderCompare();
    render();
  }

  // Saved ids are filtered against the loaded model set once it arrives
  // (unknown ids dropped, order kept — design decision 6).
  function filterCompareIds() {
    compareIds = compareIds.filter(function (id) {
      return !!findModel(id);
    });
  }

  // ---- autocomplete (design decision 5) ------------------------------------

  // Open popup state: one search field can be active at a time.
  var openSlotKey = null;
  var activeSuggestIndex = -1;

  // The list search's predicate (name/id/description substring), with
  // already-compared ids excluded and name-ascending order.
  function compareSuggestions(query) {
    var q = String(query || "").trim().toLowerCase();
    var out = MODELS.filter(function (m) {
      if (compareIds.indexOf(String(m.id || "")) !== -1) return false;
      return matchesSearch(m, q);
    });
    out.sort(function (a, b) {
      return String(a.name || a.id || "").toLowerCase().localeCompare(
        String(b.name || b.id || "").toLowerCase(), "en", { sensitivity: "base" });
    });
    return out;
  }

  function openComparePopup(slotKey, query) {
    var input = document.getElementById("compare-input-" + slotKey);
    var listbox = document.getElementById("compare-listbox-" + slotKey);
    if (!input || !listbox) return;
    if (openSlotKey !== null && openSlotKey !== slotKey) closeComparePopup();
    openSlotKey = slotKey;
    activeSuggestIndex = -1;
    var html = "";
    compareSuggestions(query).forEach(function (m, i) {
      var id = String(m.id || "");
      var name = String(m.name || "").trim() || id;
      html += '<div role="option" id="compare-option-' + slotKey + "-" + i + '" class="compare-option" data-suggest="' + escapeHtml(id) + '" data-slot="' + escapeHtml(slotKey) + '" aria-selected="false">' +
        '<span class="compare-option-name">' + escapeHtml(name) + '</span>' +
        '<span class="model-id">' + escapeHtml(id) + '</span>' +
      '</div>';
    });
    if (!html) {
      html = '<div class="compare-option compare-option-empty" role="presentation">No models match</div>';
    }
    listbox.innerHTML = html;
    listbox.hidden = false;
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-activedescendant", "");
  }

  function closeComparePopup() {
    if (openSlotKey === null) return;
    var input = document.getElementById("compare-input-" + openSlotKey);
    var listbox = document.getElementById("compare-listbox-" + openSlotKey);
    if (input) {
      input.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-activedescendant", "");
    }
    if (listbox) {
      listbox.hidden = true;
      listbox.innerHTML = "";
    }
    openSlotKey = null;
    activeSuggestIndex = -1;
  }

  function updateActiveSuggest() {
    if (openSlotKey === null) return;
    var input = document.getElementById("compare-input-" + openSlotKey);
    var listbox = document.getElementById("compare-listbox-" + openSlotKey);
    if (!input || !listbox) return;
    var opts = listbox.querySelectorAll('[role="option"]');
    for (var i = 0; i < opts.length; i++) {
      var active = i === activeSuggestIndex;
      opts[i].classList.toggle("active", active);
      opts[i].setAttribute("aria-selected", active ? "true" : "false");
      if (active && opts[i].scrollIntoView) opts[i].scrollIntoView({ block: "nearest" });
    }
    input.setAttribute("aria-activedescendant",
      activeSuggestIndex >= 0 && opts[activeSuggestIndex] ? opts[activeSuggestIndex].id : "");
  }

  // Selecting replaces the empty column's slot with the model id; with the
  // empty columns rendered after the model columns, appending keeps the
  // filled column in the leftmost empty slot's position.
  function selectCompareModel(slotKey, id) {
    if (typeof id !== "string" || !id) return;
    if (compareIds.indexOf(id) !== -1) return; // one column per model
    if (!findModel(id)) return;
    if (slotKey.charAt(0) === "r") {
      // replacement mode: swap the id in place, position preserved
      var idx = parseInt(slotKey.slice(1), 10);
      if (!(idx >= 0 && idx < compareIds.length)) return;
      compareIds.splice(idx, 1, id);
      replaceSlotIndex = null;
      refreshCompare();
      return;
    }
    compareIds.push(id);
    emptyColumns = Math.max(0, emptyColumns - 1);
    closeComparePopup();
    refreshCompare();
  }

  // Clicking a model name turns its column into the search field in place.
  function startReplace(id) {
    var idx = compareIds.indexOf(id);
    if (idx === -1) return;
    replaceSlotIndex = idx;
    renderCompare();
    var input = document.getElementById("compare-input-r" + idx);
    if (input) input.focus();
  }

  // The × of an empty column removes just that empty column; the lone empty
  // column with no models stays (the one-empty-column rule).
  function removeEmptyColumn() {
    if (compareIds.length === 0 && emptyColumns <= 1) return;
    emptyColumns = Math.max(0, emptyColumns - 1);
    renderCompare();
  }

  // ---- column reordering (design decision 4) -------------------------------

  var DRAG_THRESHOLD = 4; // px of movement before a press becomes a drag
  var dragState = null;
  var compareLive = document.getElementById("compare-live");

  function compareModelHeads() {
    return Array.prototype.slice.call(document.querySelectorAll("#compare-head-row .compare-model-head"));
  }

  function gripForId(id) {
    var grips = document.querySelectorAll("#compare-head-row [data-grip]");
    for (var i = 0; i < grips.length; i++) {
      if (grips[i].getAttribute("data-grip") === id) return grips[i];
    }
    return null;
  }

  function focusGrip(id) {
    var grip = gripForId(id);
    if (grip) grip.focus();
    return grip;
  }

  function announceMove(id, toIndex) {
    var model = findModel(id);
    var name = model ? (String(model.name || "").trim() || String(model.id || "")) : id;
    compareLive.textContent = "Moved " + name + " to position " + (toIndex + 1) + " of " + compareIds.length;
  }

  // Moves the column to targetIndex in compareIds, saves, re-renders and
  // focuses the moved column's grip; pointerup and the arrow keys share it.
  function moveCompareColumn(id, targetIndex) {
    var from = compareIds.indexOf(id);
    if (from === -1) return false;
    if (targetIndex < 0) targetIndex = 0;
    if (targetIndex > compareIds.length - 1) targetIndex = compareIds.length - 1;
    if (targetIndex === from) return false;
    compareIds.splice(from, 1);
    compareIds.splice(targetIndex, 0, id);
    refreshCompare();
    focusGrip(id);
    return true;
  }

  // Insertion index from the pointer x against the model column boundaries.
  function measureRowHeights() {
    var trs = document.querySelectorAll("#compare-table tr");
    var hs = [];
    for (var i = 0; i < trs.length; i++) hs.push(trs[i].offsetHeight);
    return hs;
  }

  function computeDropIndex(clientX) {
    var heads = compareModelHeads();
    for (var i = 0; i < heads.length; i++) {
      var rect = heads[i].getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) return i;
    }
    return heads.length;
  }

  // While a drag is active, dragPreview holds {id, targetIndex}: the grid
  // renders the remaining columns reflowed around the dragged column's slot
  // and a narrow semi-transparent slot marks the drop seam between two
  // columns (maintainer gate decision, 2026-12-31 — no header marking).
  var dragPreview = null;
  var dragRowHeights = null; // pre-drag row measurements: [header, body…], so
  // the grid keeps its height while the preview reflows (no flapping)
  var replaceSlotIndex = null; // column in replacement mode (name clicked)
  var SLOT_COL_WIDTH = 32;

  compareView.addEventListener("pointerdown", function (e) {
    if (replaceSlotIndex !== null) return; // no dragging while replacing
    var grip = e.target && typeof e.target.closest === "function" ? e.target.closest("[data-grip]") : null;
    if (!grip) return;
    dragState = {
      id: grip.getAttribute("data-grip"),
      grip: grip,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      clone: null,
      targetIndex: -1
    };
    try {
      grip.setPointerCapture(e.pointerId); // routes real moves to the grip
    } catch (err) { /* synthetic events — element listeners still fire */ }
  });

  compareView.addEventListener("pointermove", function (e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    var dx = e.clientX - dragState.startX;
    var dy = e.clientY - dragState.startY;
    if (!dragState.active) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      dragState.active = true;
      dragRowHeights = measureRowHeights(); // lock the grid height for the drag
      // Any manual reorder dissolves the sort first (add-compare-sort-coloring
      // design decision 6): the sort clears at activation — before the first
      // preview re-render — so computeDropIndex/moveCompareColumn indices stay
      // in manual-order space. A sub-threshold press never reaches here; a
      // drag that activates and is then cancelled leaves the sort cleared
      // (the manual intent already happened) but moves nothing. Row heights
      // stay valid: sorting moves columns, not rows.
      if (compareSort) {
        compareSort = null;
        saveCompare();
        renderCompare(); // manual order in the DOM before any index math
      }
      document.body.classList.add("compare-dragging");
      var model = findModel(dragState.id);
      var name = model ? (String(model.name || "").trim() || String(model.id || "")) : dragState.id;
      var clone = document.createElement("div");
      clone.className = "compare-drag-clone";
      clone.innerHTML = '<span class="model-name">' + escapeHtml(name) + '</span>' +
        '<span class="model-id">' + escapeHtml(dragState.id) + '</span>';
      document.body.appendChild(clone);
      dragState.clone = clone;
    }
    dragState.clone.style.left = (e.clientX - 130) + "px";
    dragState.clone.style.top = (e.clientY - 14) + "px";
    dragState.targetIndex = computeDropIndex(e.clientX);
    if (!dragPreview || dragPreview.id !== dragState.id || dragPreview.targetIndex !== dragState.targetIndex) {
      dragPreview = { id: dragState.id, targetIndex: dragState.targetIndex };
      renderCompare(); // remaining columns reflow around the new seam
    }
  });

  function endDrag(e, cancelled) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    var st = dragState;
    dragState = null;
    dragRowHeights = null;
    compareHeadRow.style.height = "";
    document.body.classList.remove("compare-dragging");
    if (st.clone && st.clone.parentNode) st.clone.parentNode.removeChild(st.clone);
    dragPreview = null;
    var moved = !cancelled && st.active && moveCompareColumn(st.id, st.targetIndex);
    if (!moved) renderCompare(); // a no-op drop still clears the preview
  }

  compareView.addEventListener("pointerup", function (e) { endDrag(e, false); });
  compareView.addEventListener("pointercancel", function (e) { endDrag(e, true); });

  // Keyboard alternative: ArrowLeft/ArrowRight move the focused column one
  // position, focus follows the moved header, and the live region announces
  // the new position.
  compareView.addEventListener("keydown", function (e) {
    if (replaceSlotIndex !== null) return; // no keyboard reordering while replacing
    var grip = e.target && typeof e.target.closest === "function" ? e.target.closest("[data-grip]") : null;
    if (!grip || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    var id = grip.getAttribute("data-grip");
    var from = compareIds.indexOf(id);
    if (from === -1) return;
    var to = e.key === "ArrowLeft" ? from - 1 : from + 1;
    if (to < 0 || to >= compareIds.length) return;
    // Any manual reorder dissolves the sort first (design decision 6): the
    // move applies in manual-order space via the existing path; focus and
    // the live-region announcement follow as today. A blocked edge move is
    // not a reorder, so it never clears the sort.
    if (compareSort) {
      compareSort = null;
      saveCompare();
    }
    if (moveCompareColumn(id, to)) announceMove(id, to);
  });

  // ---- tooltip --------------------------------------------------------------

  var tooltipTarget = null;

  function closestTooltip(node) {
    if (!node || node.nodeType !== 1) return null;
    return typeof node.closest === "function" ? node.closest("[data-tooltip],[data-tooltip-pricing]") : null;
  }

  function showTooltip(target) {
    var pricingJson = target.getAttribute("data-tooltip-pricing");
    var text = target.getAttribute("data-tooltip");
    if (!pricingJson && !text) return;
    if (tooltipTarget === target) return;
    tooltipTarget = target;
    if (pricingJson) {
      try {
        tooltip.innerHTML = pricingTooltipHtml(JSON.parse(pricingJson));
      } catch (e) {
        tooltip.textContent = pricingJson;
      }
    } else {
      tooltip.textContent = text;
    }
    tooltip.hidden = false;
    positionTooltip(target);
  }

  function hideTooltip() {
    tooltipTarget = null;
    tooltip.hidden = true;
  }

  function positionTooltip(target) {
    var rect = target.getBoundingClientRect();
    tooltip.style.visibility = "hidden";
    tooltip.style.left = "0px";
    tooltip.style.top = "0px";
    var tw = tooltip.offsetWidth;
    var th = tooltip.offsetHeight;
    var left = rect.left + rect.width / 2 - tw / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
    var top = rect.top - th - 10;
    if (top < 8) top = rect.bottom + 10;
    if (top + th > window.innerHeight - 8) top = Math.max(8, window.innerHeight - th - 8);
    tooltip.style.left = left + "px";
    tooltip.style.top = top + "px";
    tooltip.style.visibility = "visible";
  }

  document.addEventListener("mouseover", function (e) {
    var target = closestTooltip(e.target);
    if (target) showTooltip(target);
  });
  document.addEventListener("mouseout", function (e) {
    var target = closestTooltip(e.target);
    if (target && (!e.relatedTarget || !target.contains(e.relatedTarget))) hideTooltip();
  });
  document.addEventListener("focusin", function (e) {
    var target = closestTooltip(e.target);
    if (target) showTooltip(target);
  });
  document.addEventListener("focusout", function () { hideTooltip(); });
  window.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hideTooltip();
  });

  // ---- clipboard ------------------------------------------------------------

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (e) { /* ignored */ }
    var ok = false;
    try { ok = document.execCommand("copy") === true; } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text, btn) {
    function feedback(ok) {
      if (!btn.isConnected) return;
      btn.classList.add(ok ? "copied" : "copy-failed");
      setTimeout(function () {
        if (!btn.isConnected) return;
        btn.classList.remove("copied");
        btn.classList.remove("copy-failed");
      }, 1500);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        feedback(true);
      }, function () {
        feedback(fallbackCopy(text));
      });
    } else {
      feedback(fallbackCopy(text));
    }
  }

  document.addEventListener("click", function (e) {
    var target = e.target;
    if (!target || typeof target.closest !== "function") return;
    var copyBtn = target.closest("[data-copy]");
    if (copyBtn) {
      copyText(copyBtn.getAttribute("data-copy"), copyBtn);
      return;
    }
    var compareToggle = target.closest("[data-compare]");
    if (compareToggle) {
      toggleCompare(compareToggle.getAttribute("data-compare"));
    }
  });

  // ---- interactions ---------------------------------------------------------

  function toggleSort(field) {
    if (state.sortField === field) {
      state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
    } else {
      state.sortField = field;
      state.sortDir = "asc";
    }
    saveState();
    render();
  }

  ths.forEach(function (th) {
    var btn = th.querySelector(".th-btn");
    if (btn) btn.addEventListener("click", function () {
      toggleSort(btn.getAttribute("data-sort"));
    });
  });

  searchInput.addEventListener("input", function () {
    state.search = searchInput.value;
    saveState();
    clearTimeout(SEARCH_TIMER);
    SEARCH_TIMER = setTimeout(function () { render(); }, 150);
  });

  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      searchInput.value = "";
      state.search = "";
      saveState();
      render();
    }
  });

  clearBtn.addEventListener("click", function () {
    searchInput.value = "";
    state.search = "";
    state.age = "any";
    saveState();
    render();
    searchInput.focus();
  });

  ageButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.age = btn.getAttribute("data-age");
      saveState();
      render();
    });
  });

  retryBtn.addEventListener("click", function () { init(); });

  viewButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      switchView(btn.getAttribute("data-view"));
    });
  });

  // Delegated so re-renders never need re-binding (the + button is rebuilt
  // with every renderCompare).
  compareView.addEventListener("click", function (e) {
    var target = e.target;
    if (!target || typeof target.closest !== "function") return;
    var sortBtn = target.closest("[data-compare-sort]");
    if (sortBtn) {
      toggleCompareSort(sortBtn.getAttribute("data-compare-sort"));
      return;
    }
    if (target.closest("[data-compare-add]")) {
      emptyColumns += 1;
      renderCompare();
      // Focus the new column's search field — it is the last one in the
      // head row (empty columns render after the model columns); its
      // suggestion popup opens on focus, as for any search field
      // (fix-compare-reload-empty-column design decision 7).
      var searchInputs = document.querySelectorAll("#compare-head-row .compare-search-input");
      if (searchInputs.length) searchInputs[searchInputs.length - 1].focus();
      return;
    }
    var option = target.closest("[data-suggest]");
    if (option) {
      selectCompareModel(option.getAttribute("data-slot"), option.getAttribute("data-suggest"));
      return;
    }
    var editBtn = target.closest("[data-edit]");
    if (editBtn) {
      startReplace(editBtn.getAttribute("data-edit"));
      return;
    }
    var cancelBtn = target.closest("[data-compare-cancel-replace]");
    if (cancelBtn) {
      replaceSlotIndex = null;
      renderCompare();
      return;
    }
    var emptyRemoveBtn = target.closest("[data-compare-empty-remove]");
    if (emptyRemoveBtn) {
      removeEmptyColumn();
      return;
    }
    var removeBtn = target.closest("[data-compare-remove]");
    if (removeBtn) {
      removeCompare(removeBtn.getAttribute("data-compare-remove"));
    }
  });

  // Keep focus on the search field while suggestions are clicked, so the
  // popup survives mousedown→click.
  compareView.addEventListener("mousedown", function (e) {
    if (e.target && typeof e.target.closest === "function" && e.target.closest("[data-suggest]")) {
      e.preventDefault();
    }
  });

  compareView.addEventListener("focusin", function (e) {
    var input = e.target;
    if (!input || !input.classList || !input.classList.contains("compare-search-input")) return;
    openComparePopup(input.getAttribute("data-slot"), input.value);
  });

  compareView.addEventListener("input", function (e) {
    var input = e.target;
    if (!input || !input.classList || !input.classList.contains("compare-search-input")) return;
    openComparePopup(input.getAttribute("data-slot"), input.value);
  });

  compareView.addEventListener("keydown", function (e) {
    var input = e.target;
    if (!input || !input.classList || !input.classList.contains("compare-search-input")) return;
    var slotKey = input.getAttribute("data-slot");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (openSlotKey !== slotKey) openComparePopup(slotKey, input.value);
      var count = document.querySelectorAll("#compare-listbox-" + slotKey + ' [role="option"]').length;
      if (e.key === "ArrowDown") {
        activeSuggestIndex = Math.min(activeSuggestIndex + 1, count - 1);
      } else {
        activeSuggestIndex = Math.max(activeSuggestIndex - 1, 0);
      }
      updateActiveSuggest();
    } else if (e.key === "Enter") {
      if (activeSuggestIndex < 0) return;
      var option = document.getElementById(input.getAttribute("aria-activedescendant"));
      if (!option) return;
      e.preventDefault();
      selectCompareModel(slotKey, option.getAttribute("data-suggest"));
    } else if (e.key === "Escape") {
      closeComparePopup();
      if (slotKey.charAt(0) === "r") {
        // Escape in a replacement column exits the mode and reverts to the
        // previous model (maintainer gate decision, 2026-12-31).
        replaceSlotIndex = null;
        renderCompare();
      }
    }
  });

  // Clicking away (or tabbing out) closes an open popup; outside a
  // replacement column's search field it also exits replacement mode and
  // reverts to the previous model.
  document.addEventListener("mousedown", function (e) {
    var t = e.target;
    var insideSearch = t && typeof t.closest === "function" && t.closest(".compare-search");
    if (replaceSlotIndex !== null && !insideSearch) {
      replaceSlotIndex = null;
      renderCompare();
      return;
    }
    if (openSlotKey === null) return;
    if (insideSearch) return;
    closeComparePopup();
  });

  document.addEventListener("focusin", function (e) {
    var t = e.target;
    var insideSearch = t && typeof t.closest === "function" && t.closest(".compare-search");
    if (replaceSlotIndex !== null && !insideSearch) {
      replaceSlotIndex = null;
      renderCompare();
      return;
    }
    if (openSlotKey === null) return;
    if (insideSearch) return;
    closeComparePopup();
  });

  compareClearBtn.addEventListener("click", clearCompare);

  // ---- states --------------------------------------------------------------

  function showError(err) {
    hideTooltip();
    tableWrapper.hidden = true;
    setStatusArea("error");
    statusLine.textContent = "";

    var isFile = location.protocol === "file:";
    errorCause.textContent = err && err.message ? err.message : String(err);

    var items = isFile
      ? [
          "Open a terminal in the project folder",
          "Run <code>python3 serve.py</code>",
          'Open <a href="http://127.0.0.1:8765">http://127.0.0.1:8765</a>'
        ]
      : [
          "The local proxy did not respond — the app expects <code>./api/v1/models</code>",
          "Open a terminal in the project folder and run <code>python3 serve.py</code>",
          'Open <a href="http://127.0.0.1:8765">http://127.0.0.1:8765</a>'
        ];
    errorInstructions.innerHTML = items.map(function (text) {
      return "<li>" + text + "</li>";
    }).join("");

    if (errorHint) {
      errorHint.hidden = !isFile;
      errorHint.textContent = isFile
        ? "Opening this page directly via file:// cannot reach the gateway — it sends no CORS headers today. The proxy is the intended way to run the app."
        : "";
    }
  }

  function init() {
    tableWrapper.hidden = true;
    setStatusArea("loading");
    statusLine.textContent = "";
    VIA = null;
    FETCHED_AT = null;
    MODELS = [];

    searchInput.value = state.search;
    updateAgeFilterButtons();
    applyInitialView();

    fetchModels().then(function (result) {
      MODELS = result.models;
      FETCHED_AT = Date.now();
      VIA = result.via;
      filterCompareIds();
      // Ghost-drop is the one compareIds mutation that bypasses
      // refreshCompare: when every saved id is unknown to the loaded model
      // set the comparison empties here, so the invariant is re-checked on
      // the loaded state (fix-compare-reload-empty-column design decision 2).
      ensureEmptyColumn();
      render();
      if (activeView === "compare") renderCompare();
    }).catch(function (err) {
      showError(err);
    });
  }

  init();
})();
