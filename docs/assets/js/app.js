/* ============================================================
   Training Notes — client-side router & markdown renderer
   ============================================================ */

const SECTIONS = [
  { id: "gym",       label: "ジム",       icon: "🏋️", file: "./content/menu/gym.md" },
  { id: "golf",      label: "ゴルフ",     icon: "⛳", file: "./content/golf.md" },
  { id: "issues",    label: "課題",       icon: "🎯", file: "./content/issues.md" },
  { id: "home",      label: "自宅",       icon: "🏠", file: "./content/menu/home.md" },
  { id: "stretch",   label: "ストレッチ", icon: "🤸", file: "./content/menu/stretch.md" },
  { id: "lifestyle", label: "生活",       icon: "🌿", file: "./content/menu/lifestyle.md" },
];

const SECTION_BY_ID = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
const DEFAULT_SECTION = "gym";

const LINK_MAP = {
  "home.md": "home",
  "stretch.md": "stretch",
  "gym.md": "gym",
  "lifestyle.md": "lifestyle",
  "issues.md": "issues",
};

const markdownCache = new Map();

function configureMarked() {
  if (typeof marked === "undefined") return;
  marked.setOptions({
    gfm: true,
    breaks: true,
    headerIds: true,
    mangle: false,
  });
}

function buildNav() {
  const top = document.getElementById("topNav");
  const bottom = document.getElementById("bottomNav");

  for (const s of SECTIONS) {
    const topItem = document.createElement("li");
    topItem.innerHTML = `
      <button type="button" class="top-nav__btn" data-section="${s.id}">
        <span>${s.label}</span>
      </button>`;
    top.appendChild(topItem);

    const bottomItem = document.createElement("li");
    bottomItem.innerHTML = `
      <button type="button" class="bottom-nav__btn" data-section="${s.id}">
        <span class="bottom-nav__icon" aria-hidden="true">${s.icon}</span>
        <span class="bottom-nav__label">${s.label}</span>
      </button>`;
    bottom.appendChild(bottomItem);
  }

  document.querySelectorAll("[data-section]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-section");
      navigate(id, { push: true });
    });
  });
}

function setActiveNav(id) {
  document.querySelectorAll("[data-section]").forEach((btn) => {
    if (btn.getAttribute("data-section") === id) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });
}

async function loadMarkdown(section) {
  if (markdownCache.has(section.id)) {
    return markdownCache.get(section.id);
  }
  const res = await fetch(section.file, { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} — ${section.file}`);
  }
  const text = await res.text();
  markdownCache.set(section.id, text);
  return text;
}

function renderMarkdown(md) {
  const html = marked.parse(md);
  return html
    .replace(/<table>/g, '<div class="table-wrap"><table>')
    .replace(/<\/table>/g, '</table></div>');
}

function rewriteInternalLinks(rootEl) {
  rootEl.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    if (!href) return;
    if (href.startsWith("#") && !href.startsWith("#/")) {
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const target = document.getElementById(href.slice(1));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return;
    }
    const cleaned = href.replace(/^\.\//, "").split("#")[0];
    if (LINK_MAP[cleaned]) {
      a.setAttribute("href", `#/${LINK_MAP[cleaned]}`);
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        navigate(LINK_MAP[cleaned], { push: true });
      });
    } else if (/^https?:\/\//.test(href)) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    }
  });
}

/* ------------------------------------------------------------
   テーブルのモバイル対応
   スマホ幅では列が潰れて縦長になるため、CSS 側で 1 行 = 1 カード
   （ラベル付きの縦積み）に切り替える。ここではそのために必要な
   data-label（＝見出しセルの文言）を各セルへ付与する。
   あわせて、意識ポイント欄の「／」区切りキューを 1 行ずつ読めるよう
   <span class="cue"> で包む（PC 表示は従来どおり 1 行に並ぶ）。
   ------------------------------------------------------------ */
const CUE_SEPARATOR = "／";

function splitCellCues(cell) {
  if (!cell.textContent.includes(CUE_SEPARATOR)) return;

  const frag = document.createDocumentFragment();
  let cue = document.createElement("span");
  cue.className = "cue";

  const flush = () => {
    if (cue.childNodes.length) frag.appendChild(cue);
    cue = document.createElement("span");
    cue.className = "cue";
  };

  // appendChild は元の親から移動するので、走査前に配列化しておく
  Array.from(cell.childNodes).forEach((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue.includes(CUE_SEPARATOR)) {
      cue.appendChild(node); // appendChild が元の位置から移動してくれる
      return;
    }
    const text = node.nodeValue;
    node.remove(); // 分割後のテキストノードで置き換えるため元のノードは外す
    text.split(CUE_SEPARATOR).forEach((part, i) => {
      if (i > 0) {
        // 区切り文字は直前のキューの末尾に残す（PC 表示を変えないため）
        const sep = document.createElement("span");
        sep.className = "cue__sep";
        sep.textContent = CUE_SEPARATOR;
        cue.appendChild(sep);
        flush();
      }
      if (part) cue.appendChild(document.createTextNode(part));
    });
  });
  flush();

  cell.appendChild(frag);
}

function enhanceTables(rootEl) {
  rootEl.querySelectorAll(".table-wrap > table").forEach((table) => {
    const headers = Array.from(table.querySelectorAll("thead th")).map((th) =>
      th.textContent.trim()
    );
    if (!headers.length) return;

    table.classList.add("table--stackable");
    table.parentElement.classList.add("table-wrap--stacked");
    table.querySelectorAll("tbody tr").forEach((tr) => {
      Array.from(tr.children).forEach((cell, i) => {
        if (headers[i]) cell.setAttribute("data-label", headers[i]);
        // 1列目はカード見出しになるので分割しない（「棘上筋（活性／抑制…）」等の誤分割を避ける）
        if (i > 0) splitCellCues(cell);
      });
    });
  });
}

/* ------------------------------------------------------------
   週次チェックリスト（ジムページ限定・localStorage 保存）
   終わった種目にチェックを入れると保存され、毎週月曜0:00に自動リセット。
   ------------------------------------------------------------ */
const CHECK_STORE_KEY = "gymWeekChecks";
const CHECK_WEEK_KEY = "gymWeekStart";

// UTC のアクセサで日本の暦を扱い、端末のタイムゾーンに依存させない。
const DAY_MS = 86400000;
const JST_OFFSET = 9 * 3600000;
function mondayStart(now = Date.now()) {
  const japan = new Date(now + JST_OFFSET);
  japan.setUTCHours(0, 0, 0, 0);
  return japan.getTime() - ((japan.getUTCDay() + 6) % 7) * DAY_MS;
}

function currentMondayKey() {
  return new Date(mondayStart()).toISOString().slice(0, 10);
}

function loadWeekChecks() {
  const week = currentMondayKey();
  try {
    if (localStorage.getItem(CHECK_WEEK_KEY) !== week) {
      // 週が変わった → 全リセット（月曜0:00リセット）
      localStorage.setItem(CHECK_WEEK_KEY, week);
      localStorage.setItem(CHECK_STORE_KEY, "{}");
      return {};
    }
    return JSON.parse(localStorage.getItem(CHECK_STORE_KEY) || "{}");
  } catch (_) {
    return {};
  }
}

function saveWeekChecks(state) {
  try {
    localStorage.setItem(CHECK_STORE_KEY, JSON.stringify(state));
  } catch (_) {
    /* localStorage 不可の環境では保存をあきらめる（表示は動く） */
  }
}

// li 直下のテキストだけから種目名を取り出す（ネストした ul / details のキュー文は除く）。
// 行は「種目名 — セット×レップ @重量」の形式なので、「—」より前だけをキーにする。
// 重量・レップを書き換えても週の途中でチェックが飛ばないようにするため。
function exerciseKey(li) {
  let text = "";
  for (const node of li.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.nodeValue;
    } else if (
      node.nodeType === Node.ELEMENT_NODE &&
      !["UL", "OL", "DETAILS"].includes(node.tagName)
    ) {
      text += node.textContent;
    }
  }
  return text.split("—")[0].trim();
}

// 毎回やる節・条件付きの節（h2〜次の h2 の手前）を折りたたみに変換（デフォルト閉）
const COLLAPSED_H2 = ["ウォーミングアップ", "体幹トレーニング", "ピラティスマシンが使えたら"];

function collapseSections(rootEl) {
  rootEl.querySelectorAll("h2").forEach((h2) => {
    if (!COLLAPSED_H2.some((t) => h2.textContent.includes(t))) return;

    const details = document.createElement("details");
    details.className = "warmup";
    const summary = document.createElement("summary");
    summary.textContent = h2.textContent;
    details.appendChild(summary);

    let node = h2.nextSibling;
    while (node && !(node.nodeType === Node.ELEMENT_NODE && (node.tagName === "H2" || node.tagName === "HR"))) {
      const next = node.nextSibling;
      details.appendChild(node);
      node = next;
    }

    // 種目一覧は週次チェックリストと同じカード表示にする（チェックボックスは付けない）
    const list = details.querySelector(":scope > ul");
    if (list) list.classList.add("warmup-menu");

    h2.replaceWith(details);
  });
}

// 種目 li 内のネスト箇条書き（- 意識ポイント → キュー）を折りたたみに変換（デフォルト閉）
function collapseCues(rootEl) {
  rootEl.querySelectorAll("li").forEach((li) => {
    const sub = li.querySelector(":scope > ul");
    if (!sub) return;

    // 「- 意識ポイント」ラベル行の下にキューがぶら下がる構造を想定
    const label = sub.children.length === 1 ? sub.children[0] : null;
    const inner = label ? label.querySelector(":scope > ul") : null;

    let labelText = "";
    if (label) {
      const clone = label.cloneNode(true);
      clone.querySelectorAll("ul, ol").forEach((u) => u.remove());
      labelText = clone.textContent.trim();
    }

    // 対象は「週次チェックリストの種目」と「意識ポイントを持つ項目（ウォーミングアップ）」だけ。
    // メモ欄などの入れ子リストを巻き込まないための絞り込み。
    const hasCheckbox = !!li.querySelector(':scope > input[type="checkbox"]');
    if (!hasCheckbox && !(inner && labelText.startsWith("意識ポイント"))) return;

    const details = document.createElement("details");
    details.className = "cues";
    const summary = document.createElement("summary");
    if (inner) {
      summary.textContent = labelText || "意識ポイント";
      details.appendChild(summary);
      details.appendChild(inner);
      sub.replaceWith(details);
    } else {
      summary.textContent = "意識ポイント";
      details.appendChild(summary);
      details.appendChild(sub); // sub を details 内へ移動
      li.appendChild(details);
    }
  });
}

function organizeGolf(root) {
  const headings = [...root.querySelectorAll("h2")];
  const find = name => headings.find(h => h.textContent.startsWith(name));
  const practice = find("練習中");
  const shots = find("球筋");
  const swing = find("スイングを");
  const notes = find("振り返り");
  if (!practice || !shots || !swing || !notes) return;

  // Markdown の次の見出しまでをまとめ、元のリンクや表を保持する。
  function collect(heading, boundary) {
    const block = document.createElement("div");
    while (heading.nextElementSibling && !heading.nextElementSibling.matches(boundary)) {
      block.append(heading.nextElementSibling);
    }
    return block;
  }

  function fold(heading, boundary) {
    const details = document.createElement("details");
    details.className = "golf-note";
    const summary = document.createElement("summary");
    summary.textContent = heading.textContent;
    details.append(summary, collect(heading, boundary));
    heading.replaceWith(details);
  }

  const clubs = headings.slice(headings.indexOf(practice) + 1, headings.indexOf(shots));
  const menu = document.createElement("div");
  menu.className = "golf-clubs";
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", "クラブ・ショット選択");
  practice.after(menu);
  const panels = clubs.map((heading, i) => {
    const panel = collect(heading, "h2");
    panel.className = "golf-panel";
    panel.id = "golf-club-" + i;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = heading.textContent;
    button.setAttribute("aria-controls", panel.id);
    button.addEventListener("click", () => select(i));
    menu.append(button);
    const more = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = heading.textContent + "の詳しい打ち方";
    more.append(summary);
    const cues = panel.firstElementChild;
    if (cues?.matches("ul")) {
      while (cues.nextElementSibling) more.append(cues.nextElementSibling);
      panel.append(more);
    }
    heading.replaceWith(panel);
    return panel;
  });
  function select(index) {
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
      menu.children[i].setAttribute("aria-pressed", String(i === index));
    });
  }
  select(0);

  const symptoms = [];
  for (let node = shots.nextElementSibling; node && node !== swing; node = node.nextElementSibling) {
    if (node.matches("h3")) symptoms.push(node);
  }
  symptoms.forEach(h => fold(h, "h2,h3"));
  for (const h of headings.slice(headings.indexOf(swing) + 1)) {
    if (h !== notes) fold(h, "h2");
  }
  const guide = document.createElement("section");
  guide.className = "golf-guide";
  guide.append(...root.children);
  root.append(guide);
}

// 「原文」で始まる h3 を折りたたみに変換（デフォルト閉）。レッスン履歴の生データ用。
function collapseRawSections(rootEl) {
  rootEl.querySelectorAll("h3").forEach((h3) => {
    if (!h3.textContent.trim().startsWith("原文")) return;

    const details = document.createElement("details");
    details.className = "raw";
    const summary = document.createElement("summary");
    summary.textContent = h3.textContent;
    details.appendChild(summary);

    // 次の見出し（h1〜h3）の手前までを details に収める
    let node = h3.nextSibling;
    while (node && !(node.nodeType === Node.ELEMENT_NODE && /^H[1-3]$/.test(node.tagName))) {
      const next = node.nextSibling;
      details.appendChild(node);
      node = next;
    }
    h3.replaceWith(details);
  });
}

function updateWeekProgress(rootEl, boxes) {
  const done = boxes.filter((b) => b.checked).length;
  const pct = boxes.length ? Math.round((done / boxes.length) * 100) : 0;

  // 全体クリア率（ページ最上部・プログレスバー）
  let el = rootEl.querySelector(".week-progress");
  if (!el) {
    el = document.createElement("div");
    el.className = "week-progress";
    el.innerHTML =
      '<div class="week-progress__text"><span></span><strong></strong></div>' +
      '<div class="week-progress__bar"><div class="week-progress__fill"></div></div>' +
      '<small>毎週月曜 0:00（日本時間）にリセット</small>';
    const h1 = rootEl.querySelector("h1");
    if (h1) h1.after(el);
    else rootEl.insertBefore(el, rootEl.firstChild);
  }
  el.querySelector(".week-progress__fill").style.width = `${pct}%`;
  el.querySelector(".week-progress__text span").textContent = `今週の達成数　${done} / ${boxes.length} 種目`;
  el.querySelector(".week-progress__text strong").textContent = `${pct}%`;

  // グループ別の分数（各グループ見出しにバッジ表示）
  rootEl.querySelectorAll("ul.week-menu").forEach((ul) => {
    let h = ul.previousElementSibling;
    while (h && !/^H[23]$/.test(h.tagName)) h = h.previousElementSibling;
    if (!h) return;
    const groupBoxes = Array.from(ul.querySelectorAll('input[type="checkbox"]'));
    if (!groupBoxes.length) return;
    const groupDone = groupBoxes.filter((b) => b.checked).length;
    let badge = h.querySelector(".group-count");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "group-count";
      h.appendChild(badge);
    }
    badge.textContent = `${groupDone}/${groupBoxes.length}`;
    badge.classList.toggle("group-count--done", groupDone === groupBoxes.length);
  });
}

let stopChecklist = () => {};

function collapseChecklistNotes(rootEl) {
  const checklist = Array.from(rootEl.querySelectorAll("h2"))
    .find(h => h.textContent.trim() === "今週のチェックリスト");
  if (!checklist) return;

  checklist.classList.add("checklist-heading");
  for (let node = checklist; node; node = node.nextElementSibling) {
    if (node !== checklist && node.matches("h2, hr, details.warmup")) break;
    if (!node.matches("h2, h3")) continue;
    const note = node.nextElementSibling;
    if (!note?.matches("blockquote")) continue;
    const details = document.createElement("details");
    details.className = "checklist-note";
    const summary = document.createElement("summary");
    summary.textContent = node === checklist ? "重量の見方・増やし方" : "種目の順番・注意点";
    note.replaceWith(details);
    details.append(summary, note);
  }
}

function enhanceGymChecklist(rootEl) {
  collapseChecklistNotes(rootEl);
  const boxes = Array.from(rootEl.querySelectorAll('input[type="checkbox"]'));
  if (!boxes.length) return;

  const keys = boxes.map((box) => {
    const li = box.closest("li");
    li?.classList.add("exercise");
    box.closest("ul")?.classList.add("week-menu");
    box.disabled = false;
    box.classList.add("interactive");
    return li ? exerciseKey(li) : box.value.trim();
  });

  let week;
  let state;
  let timer;
  function refreshWeek() {
    const nextWeek = currentMondayKey();
    if (week === nextWeek) return;
    week = nextWeek;
    state = loadWeekChecks();
    boxes.forEach((box, i) => { box.checked = !!state[keys[i]]; });
    updateWeekProgress(rootEl, boxes);
  }

  function scheduleReset() {
    clearTimeout(timer);
    const now = Date.now();
    refreshWeek();
    timer = setTimeout(scheduleReset, mondayStart(now) + 7 * DAY_MS - JST_OFFSET - now);
  }

  boxes.forEach((box, i) => {
    box.addEventListener("change", () => {
      // バックグラウンドでタイマーが遅れた場合も新しい週の操作を残す。
      const checked = box.checked;
      refreshWeek();
      box.checked = checked;
      state[keys[i]] = checked;
      saveWeekChecks(state);
      updateWeekProgress(rootEl, boxes);
    });
  });
  scheduleReset();
  document.addEventListener("visibilitychange", scheduleReset);
  window.addEventListener("pageshow", scheduleReset);
  stopChecklist = () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", scheduleReset);
    window.removeEventListener("pageshow", scheduleReset);
  };
}

let navigationId = 0;

async function navigate(sectionId, { push = false } = {}) {
  const requestId = ++navigationId;
  stopChecklist();
  stopChecklist = () => {};
  const section = SECTION_BY_ID[sectionId] || SECTION_BY_ID[DEFAULT_SECTION];
  setActiveNav(section.id);

  const container = document.getElementById("content");
  container.innerHTML = '<div class="loading">読み込み中…</div>';

  try {
    const md = await loadMarkdown(section);
    if (requestId !== navigationId) return;
    container.innerHTML = renderMarkdown(md);
    rewriteInternalLinks(container);
    enhanceTables(container);
    if (section.id === "gym") {
      collapseSections(container);
      collapseCues(container);
      enhanceGymChecklist(container);
    }
    if (section.id === "golf") {
      collapseRawSections(container);
      organizeGolf(container);
    }
    document.title = `${section.label} | Training Notes`;
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  } catch (err) {
    if (requestId !== navigationId) return;
    console.error(err);
    container.innerHTML = `
      <div class="error">
        <strong>読み込みに失敗しました。</strong><br>
        ${section.file} を取得できませんでした（${err.message}）。<br>
        ローカルで開いている場合は <code>file://</code> ではなくローカルサーバー経由で開いてください。
      </div>`;
  }

  if (push) {
    history.pushState({ section: section.id }, "", `#/${section.id}`);
  }
}

function getSectionFromHash() {
  const m = location.hash.match(/^#\/([^/?#]+)/);
  return m ? m[1] : DEFAULT_SECTION;
}

function init() {
  configureMarked();
  buildNav();

  window.addEventListener("hashchange", () => {
    navigate(getSectionFromHash(), { push: false });
  });

  navigate(getSectionFromHash(), { push: false });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
