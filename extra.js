(function () {
  "use strict";

  const CFG = window.QUIZBYBHAIYA_CONFIG || {};
  const RAW_DATA = window.GYANALAYA_QUIZ_DATA || { meta: {}, sittings: {}, mathChapters: [], vyakaran: [], customSections: [] };
  const RAW_BANK = window.GYANALAYA_BANK_DATA || { meta: {}, subjects: {} };

  const LS = {
    theme: "qbb_theme",
    user: "qbb_user",
    bookmarks: "qbb_bookmarks",
    history: "qbb_history",
    settings: "qbb_settings",
    ticker: "qbb_ticker",
    notice: "qbb_notice",
    homeBanner: "qbb_home_banner",
    testAd: "qbb_test_ad",
    leaderboard: "qbb_leaderboard",
    hiddenSections: "qbb_hidden_sections",
    customSections: "qbb_custom_sections",
    customQuestions: "qbb_custom_questions",
    bankOverrides: "qbb_bank_overrides",
    adminHash: "qbb_admin_hash"
  };

  const DEFAULT_ADMIN_PLAIN = "Gyanalaya@2026";
  const OPT_LETTERS = ["A", "B", "C", "D"];

  // ===== Pure JS SHA-256 Fallback (works on file://, http://, and Android WebView) =====
  function sha256Pure(ascii) {
    function rightRotate(v, amt) { return (v >>> amt) | (v << (32 - amt)); }
    const mathPow = Math.pow, maxWord = mathPow(2, 32), l = "length";
    let i, j, result = "";
    const words = [], utf8 = unescape(encodeURIComponent(ascii));
    const bitLen = utf8[l] * 8;
    let hash = sha256Pure.h || [], k = sha256Pure.k || [], primeCounter = k[l];
    const isComposite = {};
    for (let cand = 2; primeCounter < 64; cand++) {
      if (!isComposite[cand]) {
        for (i = 0; i < 313; i += cand) isComposite[i] = cand;
        hash[primeCounter] = (mathPow(cand, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(cand, 1 / 3) * maxWord) | 0;
      }
    }
    sha256Pure.h = hash.slice(0);
    sha256Pure.k = k.slice(0);
    hash = hash.slice(0, 8);
    let str = utf8 + "\x80";
    while ((str[l] % 64) - 56) str += "\x00";
    for (i = 0; i < str[l]; i++) {
      j = str.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[l]] = (bitLen / maxWord) | 0;
    words[words[l]] = bitLen;
    for (j = 0; j < words[l];) {
      const w = words.slice(j, (j += 16)), oldHash = hash.slice(0);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const t1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
        hash.pop();
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(str) {
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      }
    } catch (_) {}
    return sha256Pure(str);
  }

  // ===== Safe Storage & HTML helpers =====
  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_) { return fallback; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {
      toast("स्टोरेज भर गया — छोटी फ़ोटो चुनें!");
    }
  }
  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function toast(msg, ms = 2600) {
    const el = document.getElementById("toastRoot");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add("hidden"), ms);
  }
  function fmtDate(ts) {
    try {
      return new Date(ts).toLocaleString("hi-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch (_) { return ""; }
  }
  function safeUrl(u) {
    if (!u) return "";
    const s = String(u).trim();
    if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
    if (/^data:image\//i.test(s)) return s;
    if (/^[a-zA-Z0-9._-]+\.[a-zA-Z]{2,}/.test(s)) return "https://" + s;
    return "";
  }
  function compressImage(file, maxW = 900, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxW / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ===== Global App State =====
  const state = {
    view: "home",
    selectedSubject: null,
    bankSubject: "math",
    bankSearch: "",
    bankCatFilter: "",
    bankLimit: 40,
    searchQuery: "",
    adminTab: "dashboard",
    adminUnlocked: false,
    adminBankSubject: "math",
    adminBankQuery: "",
    user: lsGet(LS.user, null),
    bookmarks: lsGet(LS.bookmarks, []),
    history: lsGet(LS.history, []),
    settings: Object.assign({
      timerMinutes: 45,
      questionCount: 0,
      shuffleQuestions: false,
      shuffleOptions: false,
      negativeMarking: 0
    }, (CFG.defaults || {}), lsGet(LS.settings, {})),
    ticker: lsGet(LS.ticker, (CFG.defaults && CFG.defaults.ticker) || "ज्ञानालय (by Raushan Bhaiya) • Class 10 Bihar Board"),
    notice: lsGet(LS.notice, (CFG.defaults && CFG.defaults.notice) || "रोज़ाना एक पूरा सेट हल करें!"),
    homeBanner: lsGet(LS.homeBanner, (CFG.defaults && CFG.defaults.homeBanner) || { img: "", link: "https://youtube.com/@MidnightStudyy", caption: "" }),
    testAd: lsGet(LS.testAd, (CFG.defaults && CFG.defaults.testAd) || { img: "", link: "https://instagram.com/bhaiya_raushan", label: "ज्ञानालय" }),
    leaderboard: lsGet(LS.leaderboard, []),
    hiddenSections: lsGet(LS.hiddenSections, {}),
    customSections: lsGet(LS.customSections, []),
    customQuestions: lsGet(LS.customQuestions, {}), // targetSetId -> [ {q, o:[...], a, exp} ]
    bankOverrides: lsGet(LS.bankOverrides, { edited: {}, deleted: {}, added: {} }),
    test: null
  };

  // ===== Firebase Integration (Safe Optional Sync) =====
  let fbApp = null, fbDb = null, fbAuth = null, fbConnected = false, fbAdminUser = null;

  function initFirebase() {
    try {
      if (!CFG.firebaseEnabled || !CFG.firebaseConfig || !CFG.firebaseConfig.apiKey || String(CFG.firebaseConfig.apiKey).startsWith("YOUR_")) {
        return;
      }
      if (typeof firebase === "undefined") return;
      fbApp = firebase.apps && firebase.apps.length ? firebase.apps[0] : firebase.initializeApp(CFG.firebaseConfig);
      fbDb = firebase.database();
      fbAuth = firebase.auth();
      fbConnected = true;

      fbAuth.onAuthStateChanged(u => {
        fbAdminUser = u;
        if (!document.getElementById("adminOverlay").classList.contains("hidden")) renderAdmin();
      });

      const rootRef = fbDb.ref("quizbybhaiya");
      const bind = (path, handler) => rootRef.child(path).on("value", snap => {
        const val = snap.val();
        if (val !== null && val !== undefined) handler(val);
      });
      bind("settings", val => { state.settings = Object.assign({}, state.settings, val); lsSet(LS.settings, state.settings); });
      bind("ticker", val => { state.ticker = String(val); lsSet(LS.ticker, state.ticker); updateTickerUI(); });
      bind("notice", val => { state.notice = String(val); lsSet(LS.notice, state.notice); if (state.view === "home") renderView(); });
      bind("homeBanner", val => { state.homeBanner = val; lsSet(LS.homeBanner, val); if (state.view === "home") renderView(); });
      bind("testAd", val => { state.testAd = val; lsSet(LS.testAd, val); });
      bind("hiddenSections", val => { state.hiddenSections = val || {}; lsSet(LS.hiddenSections, state.hiddenSections); if (state.view === "home") renderView(); });
      bind("customSections", val => { state.customSections = Array.isArray(val) ? val : Object.values(val || {}); lsSet(LS.customSections, state.customSections); if (state.view === "home") renderView(); });
      bind("customQuestions", val => { state.customQuestions = val || {}; lsSet(LS.customQuestions, state.customQuestions); });
      bind("bankOverrides", val => {
        state.bankOverrides = {
          edited: (val && val.edited) || {},
          deleted: (val && val.deleted) || {},
          added: (val && val.added) || {}
        };
        lsSet(LS.bankOverrides, state.bankOverrides);
      });
      rootRef.child("leaderboard").on("value", snap => {
        const obj = snap.val();
        if (!obj) { state.leaderboard = []; lsSet(LS.leaderboard, []); }
        else {
          state.leaderboard = Object.entries(obj).map(([k, v]) => Object.assign({}, v, { _key: k }));
          sortLeaderboard();
          lsSet(LS.leaderboard, state.leaderboard);
        }
        if (state.view === "leaderboard") renderView();
        if (state.adminUnlocked && state.adminTab === "leaderboard") renderAdmin();
      });
    } catch (e) {
      console.warn("Firebase init skipped:", e);
    }
  }

  function fbSave(path, data) {
    if (!fbConnected || !fbDb) return Promise.resolve(false);
    return fbDb.ref("quizbybhaiya/" + path).set(data)
      .then(() => true)
      .catch(err => {
        toast("Firebase सिंक त्रुटि (Admin Email लॉग-इन जाँचें): " + (err.message || err));
        return false;
      });
  }

  function sortLeaderboard() {
    state.leaderboard.sort((a, b) => (b.pct - a.pct) || (b.score - a.score) || ((a.timeSec || 99999) - (b.timeSec || 99999)));
  }

  // ===== Theme =====
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    lsSet(LS.theme, t);
    const ico = t === "dark" ? "☀️" : "🌙";
    const b1 = document.getElementById("themeToggleBtn");
    const b2 = document.getElementById("loginThemeBtn");
    if (b1) b1.textContent = ico;
    if (b2) b2.textContent = ico;
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(cur === "dark" ? "light" : "dark");
  }

  // ===== Data Access Helpers (Merging Base Data + Admin Additions/Overrides) =====
  function getSittingSubjects() {
    return (RAW_DATA.meta && RAW_DATA.meta.subjects) || [
      { id: "math", label: "गणित", en: "Mathematics", icon: "∑" },
      { id: "science", label: "विज्ञान", en: "Science", icon: "⚗" },
      { id: "hindi", label: "हिंदी", en: "Hindi", icon: "अ" },
      { id: "sanskrit", label: "संस्कृत", en: "Sanskrit", icon: "ॐ" },
      { id: "english", label: "English", en: "English", icon: "A" }
    ];
  }

  function getMergedQuestions(setId, baseArr) {
    const added = Array.isArray(state.customQuestions[setId]) ? state.customQuestions[setId] : [];
    return (baseArr || []).concat(added);
  }

  function getSetById(setId) {
    // Check sittings
    for (const sub of Object.keys(RAW_DATA.sittings || {})) {
      const found = (RAW_DATA.sittings[sub] || []).find(s => s.id === setId);
      if (found) return {
        id: found.id, subject: found.subject, title: found.title,
        subtitle: found.subtitle, questions: getMergedQuestions(found.id, found.questions)
      };
    }
    // Check math chapters
    const mc = (RAW_DATA.mathChapters || []).find(c => c.id === setId);
    if (mc) return { id: mc.id, subject: "गणित NCERT", title: mc.title, subtitle: mc.subtitle, questions: getMergedQuestions(mc.id, mc.questions) };
    // Check vyakaran
    const vy = (RAW_DATA.vyakaran || []).find(c => c.id === setId);
    if (vy) return { id: vy.id, subject: "हिंदी व्याकरण", title: vy.title, subtitle: vy.subtitle, questions: getMergedQuestions(vy.id, vy.questions) };
    // Check custom sections
    const cs = (state.customSections || []).find(c => c.id === setId);
    if (cs) return { id: cs.id, subject: cs.category || "विशेष सेट", title: cs.title, subtitle: cs.subtitle || "Class 10 अभ्यास", questions: getMergedQuestions(cs.id, cs.questions || []) };
    return null;
  }

  function getAllSetTargets() {
    const list = [];
    for (const sub of Object.keys(RAW_DATA.sittings || {})) {
      for (const s of (RAW_DATA.sittings[sub] || [])) list.push({ id: s.id, label: s.title });
    }
    for (const c of (RAW_DATA.mathChapters || [])) list.push({ id: c.id, label: "Math Ch: " + c.title });
    for (const v of (RAW_DATA.vyakaran || [])) list.push({ id: v.id, label: "व्याकरण: " + v.title });
    for (const cs of (state.customSections || [])) list.push({ id: cs.id, label: "नया सेक्शन: " + cs.title });
    return list;
  }

  function getAllObjectiveQuestionsFlat() {
    const out = [];
    const pushAll = (setId, setTitle, subject, arr) => {
      const merged = getMergedQuestions(setId, arr);
      merged.forEach((q, idx) => out.push(Object.assign({ setId, setTitle, subject, qIdx: idx }, q)));
    };
    for (const sub of Object.keys(RAW_DATA.sittings || {})) {
      for (const s of (RAW_DATA.sittings[sub] || [])) pushAll(s.id, s.title, s.subject, s.questions);
    }
    for (const c of (RAW_DATA.mathChapters || [])) pushAll(c.id, c.title, "math", c.questions);
    for (const v of (RAW_DATA.vyakaran || [])) pushAll(v.id, v.title, "hindi", v.questions);
    for (const cs of (state.customSections || [])) pushAll(cs.id, cs.title, cs.category || "custom", cs.questions || []);
    return out;
  }

  function getBankSubjects() {
    return Object.values(RAW_BANK.subjects || {});
  }

  function getMergedBankItems(subId, includeDeleted = false) {
    const baseSub = (RAW_BANK.subjects && RAW_BANK.subjects[subId]) || { items: [] };
    const edited = (state.bankOverrides && state.bankOverrides.edited) || {};
    const deleted = (state.bankOverrides && state.bankOverrides.deleted) || {};
    const added = (state.bankOverrides && state.bankOverrides.added && state.bankOverrides.added[subId]) || [];

    const out = [];
    for (const item of (baseSub.items || [])) {
      const isDel = !!deleted[item.id];
      if (isDel && !includeDeleted) continue;
      const merged = edited[item.id] ? Object.assign({}, item, edited[item.id], { _edited: true }) : Object.assign({}, item);
      merged._deleted = isDel;
      merged._source = "base";
      out.push(merged);
    }
    for (const item of added) {
      const isDel = !!deleted[item.id];
      if (isDel && !includeDeleted) continue;
      const merged = edited[item.id] ? Object.assign({}, item, edited[item.id], { _edited: true }) : Object.assign({}, item);
      merged._deleted = isDel;
      merged._source = "added";
      out.push(merged);
    }
    return out;
  }

  // ===== UI Updates =====
  function updateTickerUI() {
    const el = document.getElementById("tickerText");
    if (el) el.textContent = state.ticker || "";
  }

  function updateBottomNav() {
    document.querySelectorAll(".bnav-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.nav === state.view);
    });
  }

  function navigate(view, opts = {}) {
    state.view = view;
    if (opts.subject !== undefined) state.selectedSubject = opts.subject;
    if (opts.bankSubject !== undefined) state.bankSubject = opts.bankSubject;
    updateBottomNav();
    renderView();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ===== Render Views =====
  function renderView() {
    const root = document.getElementById("mainView");
    if (!root) return;
    if (state.view === "home") renderHome(root);
    else if (state.view === "sittingList") renderSittingList(root);
    else if (state.view === "bank") renderBank(root);
    else if (state.view === "search") renderSearch(root);
    else if (state.view === "bookmarks") renderBookmarks(root);
    else if (state.view === "history") renderHistory(root);
    else if (state.view === "leaderboard") renderLeaderboard(root);
    else if (state.view === "profile") renderProfile(root);
    else renderHome(root);
  }

  function renderHome(root) {
    const h = state.hiddenSections || {};
    const bannerLink = safeUrl(state.homeBanner && state.homeBanner.link) || "#";
    const bannerImg = safeUrl(state.homeBanner && state.homeBanner.img);
    const bannerCap = (state.homeBanner && state.homeBanner.caption) || "";

    let html = "";

    // Notice Bar
    if (state.notice && state.notice.trim()) {
      html += `<div class="notice-bar"><strong>📢 नोटिस:</strong><span>${esc(state.notice)}</span></div>`;
    }

    // Home Banner
    if (bannerImg) {
      html += `<a class="home-banner" href="${esc(bannerLink)}" ${bannerLink !== "#" ? 'target="_blank" rel="noopener"' : ""}>
        <img src="${esc(bannerImg)}" alt="ज्ञानालय बैनर" />
        ${bannerCap ? `<div class="home-banner-cap">${esc(bannerCap)}</div>` : ""}
      </a>`;
    } else {
      html += `<a class="home-banner" href="${esc(bannerLink)}" ${bannerLink !== "#" ? 'target="_blank" rel="noopener"' : ""}>
        <div class="home-banner-fallback">
          <div>
            <h2>ज्ञानालय • Class 10 Mission Board</h2>
            <p>by Raushan Bhaiya • रोज़ाना टेस्ट दें और अपनी तैयारी पक्की करें</p>
          </div>
          <span class="btn btn-dark btn-sm">▶ Join</span>
        </div>
      </a>`;
    }

    // Quick Actions
    html += `<div class="quick-grid">
      <div class="quick-card" data-action="dailyQuiz"><span class="q-ico">⚡</span><span class="q-lbl">आज का क्विज़</span></div>
      <div class="quick-card" data-nav="search"><span class="q-ico">🔍</span><span class="q-lbl">प्रश्न खोज</span></div>
      <div class="quick-card" data-nav="bookmarks"><span class="q-ico">🔖</span><span class="q-lbl">बुकमार्क (${state.bookmarks.length})</span></div>
      <div class="quick-card" data-nav="history"><span class="q-ico">📊</span><span class="q-lbl">रिज़ल्ट इतिहास</span></div>
    </div>`;

    // 1) विषयवार सिटींग सेट (NO "2020–2026" in card subtitles!)
    if (!h["sec_sittings"]) {
      const subs = getSittingSubjects().filter(s => !h["sub_" + s.id]);
      html += `<div class="sec-head"><h2>विषयवार सिटींग सेट</h2><span class="sec-count">${subs.length} विषय</span></div>`;
      html += `<div class="card-grid">`;
      for (const s of subs) {
        const sets = (RAW_DATA.sittings && RAW_DATA.sittings[s.id]) || [];
        const totalQ = sets.reduce((sum, st) => sum + getMergedQuestions(st.id, st.questions).length, 0);
        html += `<div class="cat-card" data-open-subject="${esc(s.id)}">
          <div class="cat-ico">${esc(s.icon || "📚")}</div>
          <div class="cat-title">${esc(s.label)}</div>
          <div class="cat-sub">${esc(s.en)} • प्रथम एवं द्वितीय पाली</div>
          <div class="cat-meta">${sets.length} सेट • ${totalQ} प्रश्न →</div>
        </div>`;
      }
      html += `</div>`;
    }

    // 2) MATH 10TH NCERT OBJECTIVE (14 अध्याय)
    if (!h["sec_math_ncert"]) {
      const chs = (RAW_DATA.mathChapters || []).filter(c => !h[c.id]);
      html += `<div class="sec-head"><h2>MATH 10TH NCERT OBJECTIVE</h2><span class="sec-count">${chs.length} अध्याय</span></div>`;
      html += `<div class="card-grid">`;
      for (const c of chs) {
        const cnt = getMergedQuestions(c.id, c.questions).length;
        html += `<div class="cat-card" data-start-set="${esc(c.id)}">
          <div class="cat-ico">${esc(c.num)}</div>
          <div class="cat-title">${esc(c.title)}</div>
          <div class="cat-sub">${esc(c.subtitle || "NCERT Objective")}</div>
          <div class="cat-meta">${cnt} प्रश्न • टेस्ट शुरू करें →</div>
        </div>`;
      }
      html += `</div>`;
    }

    // 3) हिंदी व्याकरण (9 टॉपिक)
    if (!h["sec_vyakaran"]) {
      const topics = (RAW_DATA.vyakaran || []).filter(t => !h[t.id]);
      html += `<div class="sec-head"><h2>हिंदी व्याकरण</h2><span class="sec-count">${topics.length} टॉपिक</span></div>`;
      html += `<div class="card-grid">`;
      for (const t of topics) {
        const cnt = getMergedQuestions(t.id, t.questions).length;
        html += `<div class="cat-card" data-start-set="${esc(t.id)}">
          <div class="cat-ico">अ</div>
          <div class="cat-title">${esc(t.title)}</div>
          <div class="cat-sub">${esc(t.subtitle || "व्याकरण अभ्यास")}</div>
          <div class="cat-meta">${cnt} प्रश्न • टेस्ट शुरू करें →</div>
        </div>`;
      }
      html += `</div>`;
    }

    // 4) Question Bank (Subjective)
    if (!h["sec_bank"]) {
      const bSubs = getBankSubjects().filter(s => !h["bank_" + s.id]);
      html += `<div class="sec-head"><h2>Question Bank (Subjective)</h2><span class="sec-count">${bSubs.length} विषय</span></div>`;
      html += `<div class="card-grid">`;
      for (const s of bSubs) {
        const cnt = getMergedBankItems(s.id).length;
        html += `<div class="cat-card" data-open-bank="${esc(s.id)}">
          <div class="cat-ico">📘</div>
          <div class="cat-title">${esc(s.label)}</div>
          <div class="cat-sub">लघु एवं दीर्घ उत्तरीय प्रश्न</div>
          <div class="cat-meta">${cnt} प्रश्न-उत्तर →</div>
        </div>`;
      }
      html += `</div>`;
    }

    // 5) Custom Sections (created by Admin)
    const visibleCustom = (state.customSections || []).filter(cs => !h[cs.id]);
    if (visibleCustom.length > 0) {
      html += `<div class="sec-head"><h2>विशेष अभ्यास सेट</h2><span class="sec-count">${visibleCustom.length}</span></div>`;
      html += `<div class="card-grid">`;
      for (const cs of visibleCustom) {
        const cnt = getMergedQuestions(cs.id, cs.questions || []).length;
        html += `<div class="cat-card" data-start-set="${esc(cs.id)}">
          <div class="cat-ico">★</div>
          <div class="cat-title">${esc(cs.title)}</div>
          <div class="cat-sub">${esc(cs.subtitle || "विशेष क्विज़ सेट")}</div>
          <div class="cat-meta">${cnt} प्रश्न • टेस्ट शुरू करें →</div>
        </div>`;
      }
      html += `</div>`;
    }

    html += `<div class="footer-info">
      <strong>ज्ञानालय</strong> • QuizbyBhaiya (by Raushan Bhaiya)<br/>
      <a href="https://instagram.com/bhaiya_raushan" target="_blank" rel="noopener">Instagram: @bhaiya_raushan</a> •
      <a href="https://youtube.com/@MidnightStudyy" target="_blank" rel="noopener">YouTube: @MidnightStudyy</a>
    </div>`;

    root.innerHTML = html;
    bindHomeEvents(root);
  }

  function bindHomeEvents(root) {
    root.querySelectorAll("[data-open-subject]").forEach(el => {
      el.addEventListener("click", () => navigate("sittingList", { subject: el.dataset.openSubject }));
    });
    root.querySelectorAll("[data-start-set]").forEach(el => {
      el.addEventListener("click", () => startTestById(el.dataset.startSet));
    });
    root.querySelectorAll("[data-open-bank]").forEach(el => {
      el.addEventListener("click", () => {
        state.bankSubject = el.dataset.openBank;
        state.bankCatFilter = ""; state.bankLimit = 40;
        navigate("bank");
      });
    });
    root.querySelectorAll("[data-nav]").forEach(el => {
      el.addEventListener("click", () => navigate(el.dataset.nav));
    });
    root.querySelectorAll("[data-action='dailyQuiz']").forEach(el => {
      el.addEventListener("click", startDailyQuiz);
    });
  }

  function renderSittingList(root) {
    const subMeta = getSittingSubjects().find(s => s.id === state.selectedSubject) || { label: state.selectedSubject, en: "" };
    const sets = (RAW_DATA.sittings && RAW_DATA.sittings[state.selectedSubject]) || [];
    let html = `<div class="back-row">
      <button class="btn btn-outline btn-sm" id="backHomeBtn">← वापस</button>
      <h2>${esc(subMeta.label)} — सिटींग सेट (${sets.length})</h2>
    </div>`;
    if (sets.length === 0) {
      html += `<div class="panel-card"><p>इस विषय के लिए अभी कोई सेट उपलब्ध नहीं है।</p></div>`;
    } else {
      html += `<div class="list-grid">`;
      for (const s of sets) {
        const cnt = getMergedQuestions(s.id, s.questions).length;
        html += `<div class="set-item" data-start-set="${esc(s.id)}">
          <div class="set-info">
            <h3>${esc(s.title)}</h3>
            <p>${esc(s.subtitle || "Objective Test")}</p>
          </div>
          <span class="set-pill">${cnt} प्रश्न ▶</span>
        </div>`;
      }
      html += `</div>`;
    }
    root.innerHTML = html;
    document.getElementById("backHomeBtn").onclick = () => navigate("home");
    root.querySelectorAll("[data-start-set]").forEach(el => {
      el.addEventListener("click", () => startTestById(el.dataset.startSet));
    });
  }

  function renderBank(root) {
    const bSubs = getBankSubjects();
    if (!bSubs.some(s => s.id === state.bankSubject) && bSubs.length) state.bankSubject = bSubs[0].id;
    const allItems = getMergedBankItems(state.bankSubject);
    const cats = [...new Set(allItems.map(i => i.cat).filter(Boolean))];
    const q = state.bankSearch.trim().toLowerCase();
    const filtered = allItems.filter(i => {
      if (state.bankCatFilter && i.cat !== state.bankCatFilter) return false;
      if (q && !(String(i.q).toLowerCase().includes(q) || String(i.a).toLowerCase().includes(q) || String(i.year || "").toLowerCase().includes(q))) return false;
      return true;
    });
    const shown = filtered.slice(0, state.bankLimit);

    let html = `<div class="sec-head"><h2>Question Bank (Subjective)</h2><span class="sec-count">${filtered.length} प्रश्न</span></div>`;
    html += `<div class="bank-tabs">`;
    for (const s of bSubs) {
      html += `<button class="tab-pill ${s.id === state.bankSubject ? "active" : ""}" data-bsub="${esc(s.id)}">${esc(s.label)}</button>`;
    }
    html += `</div>`;

    html += `<div class="grid-2" style="margin-bottom:12px;">
      <input class="input" id="bankSearchInp" placeholder="प्रश्न, उत्तर या वर्ष खोजें..." value="${esc(state.bankSearch)}" />
      <select class="select" id="bankCatSel">
        <option value="">सभी अध्याय / खंड</option>
        ${cats.map(c => `<option value="${esc(c)}" ${c === state.bankCatFilter ? "selected" : ""}>${esc(c)}</option>`).join("")}
      </select>
    </div>`;

    for (const item of shown) {
      html += `<div class="bank-card">
        <div class="bank-card-meta">
          <span class="tag">${esc(item.cat || "सामान्य")}</span>
          ${item.type ? `<span class="tag tag-gray">${esc(item.type)}</span>` : ""}
          ${item.year ? `<span class="tag tag-gray">${esc(item.year)}</span>` : ""}
          ${item._edited ? `<span class="tag">अपडेटेड</span>` : ""}
        </div>
        <div class="bank-q">${esc(item.q)}</div>
        ${item.tableHtml ? item.tableHtml : ""}
        <details ${filtered.length <= 5 ? "open" : ""}>
          <summary style="cursor:pointer;font-weight:700;color:var(--red-bright);font-size:0.86rem;">उत्तर / हल देखें ▼</summary>
          <div class="bank-a">${esc(item.a)}</div>
        </details>
      </div>`;
    }

    if (filtered.length > state.bankLimit) {
      html += `<button class="btn btn-outline btn-block" id="bankMoreBtn">और प्रश्न दिखाएँ (${filtered.length - state.bankLimit} बाकी)</button>`;
    }
    if (filtered.length === 0) {
      html += `<div class="panel-card"><p>कोई प्रश्न नहीं मिला।</p></div>`;
    }

    root.innerHTML = html;
    root.querySelectorAll("[data-bsub]").forEach(b => {
      b.onclick = () => { state.bankSubject = b.dataset.bsub; state.bankCatFilter = ""; state.bankLimit = 40; renderBank(root); };
    });
    document.getElementById("bankSearchInp").addEventListener("input", e => { state.bankSearch = e.target.value; state.bankLimit = 40; renderBank(root); });
    document.getElementById("bankCatSel").addEventListener("change", e => { state.bankCatFilter = e.target.value; state.bankLimit = 40; renderBank(root); });
    const more = document.getElementById("bankMoreBtn");
    if (more) more.onclick = () => { state.bankLimit += 40; renderBank(root); };
  }

  function renderSearch(root) {
    const q = state.searchQuery.trim().toLowerCase();
    let html = `<div class="sec-head"><h2>प्रश्न खोज</h2></div>
      <input class="input" id="globalSearchInp" placeholder="कम से कम 2 अक्षर लिखें (जैसे: त्रिकोणमिति, Gillu, संधि, ओम)..." value="${esc(state.searchQuery)}" style="margin-bottom:14px;" />`;

    if (q.length >= 2) {
      const objHits = getAllObjectiveQuestionsFlat().filter(it =>
        it.q.toLowerCase().includes(q) || (it.o || []).some(o => String(o).toLowerCase().includes(q))
      ).slice(0, 40);

      const bankHits = [];
      for (const s of getBankSubjects()) {
        for (const it of getMergedBankItems(s.id)) {
          if (String(it.q).toLowerCase().includes(q) || String(it.a).toLowerCase().includes(q)) {
            bankHits.push(Object.assign({ subLabel: s.label }, it));
            if (bankHits.length >= 25) break;
          }
        }
        if (bankHits.length >= 25) break;
      }

      html += `<div class="sec-head"><h2>Objective परिणाम</h2><span class="sec-count">${objHits.length}</span></div>`;
      for (const it of objHits) {
        const ansTxt = it.a >= 0 && it.o[it.a] ? `(${OPT_LETTERS[it.a]}) ${it.o[it.a]}` : "उत्तर-कुंजी उपलब्ध नहीं";
        html += `<div class="bank-card">
          <div class="bank-card-meta"><span class="tag">${esc(it.setTitle)}</span></div>
          <div class="bank-q">${esc(it.q)}</div>
          <div style="font-size:0.84rem;color:var(--green);font-weight:700;">सही उत्तर: ${esc(ansTxt)}</div>
        </div>`;
      }
      html += `<div class="sec-head"><h2>Subjective परिणाम</h2><span class="sec-count">${bankHits.length}</span></div>`;
      for (const it of bankHits) {
        html += `<div class="bank-card">
          <div class="bank-card-meta"><span class="tag">${esc(it.subLabel)}</span><span class="tag tag-gray">${esc(it.cat || "")}</span></div>
          <div class="bank-q">${esc(it.q)}</div>
          <div class="bank-a">${esc(it.a)}</div>
        </div>`;
      }
      if (!objHits.length && !bankHits.length) html += `<div class="panel-card"><p>कोई परिणाम नहीं मिला।</p></div>`;
    } else {
      html += `<div class="panel-card"><p style="color:var(--text-muted);">सभी Objective और Subjective प्रश्नों में खोजने के लिए ऊपर टाइप करें।</p></div>`;
    }
    root.innerHTML = html;
    const inp = document.getElementById("globalSearchInp");
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
    inp.addEventListener("input", e => { state.searchQuery = e.target.value; renderSearch(root); });
  }

  function renderBookmarks(root) {
    let html = `<div class="sec-head"><h2>बुकमार्क किए गए प्रश्न</h2><span class="sec-count">${state.bookmarks.length}</span></div>`;
    if (state.bookmarks.length === 0) {
      html += `<div class="panel-card"><p style="color:var(--text-muted);">अभी कोई प्रश्न बुकमार्क नहीं किया गया है। टेस्ट के दौरान 🔖 बटन दबाएँ।</p></div>`;
    } else {
      html += `<button class="btn btn-primary btn-sm" id="practiceBmBtn" style="margin-bottom:12px;">▶ सभी बुकमार्क का क्विज़ दें</button>`;
      state.bookmarks.forEach((b, i) => {
        const ans = b.a >= 0 && b.o[b.a] ? `(${OPT_LETTERS[b.a]}) ${b.o[b.a]}` : "";
        html += `<div class="bank-card">
          <div class="bank-card-meta"><span class="tag">${esc(b.source || "Class 10")}</span></div>
          <div class="bank-q">${esc(b.q)}</div>
          ${ans ? `<div style="font-size:0.84rem;color:var(--green);font-weight:700;">सही उत्तर: ${esc(ans)}</div>` : ""}
          ${b.exp ? `<div class="bank-a">${esc(b.exp)}</div>` : ""}
          <button class="btn btn-outline btn-sm" data-rm-bm="${i}" style="margin-top:8px;">हटाएँ</button>
        </div>`;
      });
    }
    root.innerHTML = html;
    const pBtn = document.getElementById("practiceBmBtn");
    if (pBtn) pBtn.onclick = () => startCustomTest("बुकमार्क अभ्यास", "Class 10", state.bookmarks);
    root.querySelectorAll("[data-rm-bm]").forEach(btn => {
      btn.onclick = () => {
        state.bookmarks.splice(Number(btn.dataset.rmBm), 1);
        lsSet(LS.bookmarks, state.bookmarks);
        renderBookmarks(root);
      };
    });
  }

  function renderHistory(root) {
    let html = `<div class="sec-head"><h2>रिज़ल्ट इतिहास</h2><span class="sec-count">${state.history.length}</span></div>`;
    if (state.history.length === 0) {
      html += `<div class="panel-card"><p style="color:var(--text-muted);">अभी तक कोई टेस्ट नहीं दिया गया है।</p></div>`;
    } else {
      html += `<div class="tbl-wrap"><table class="data-tbl">
        <thead><tr><th>टेस्ट</th><th>अंक</th><th>%</th><th>सही/गलत</th><th>समय</th></tr></thead><tbody>`;
      for (const h of state.history.slice().reverse()) {
        html += `<tr>
          <td><strong>${esc(h.title)}</strong><div style="font-size:0.72rem;color:var(--text-muted);">${esc(fmtDate(h.ts))}</div></td>
          <td>${h.score}/${h.total}</td>
          <td><strong style="color:${h.pct >= 80 ? 'var(--green)' : h.pct < 40 ? 'var(--red-bright)' : 'var(--amber)'}">${h.pct}%</strong></td>
          <td>✅${h.correct} ❌${h.wrong}</td>
          <td>${Math.floor((h.timeSec || 0) / 60)}m ${(h.timeSec || 0) % 60}s</td>
        </tr>`;
      }
      html += `</tbody></table></div>`;
    }
    root.innerHTML = html;
  }

  function renderLeaderboard(root) {
    sortLeaderboard();
    let html = `<div class="sec-head"><h2>लीडरबोर्ड (सभी छात्रों के लिए)</h2><span class="sec-count">${state.leaderboard.length}</span></div>`;
    if (state.leaderboard.length === 0) {
      html += `<div class="panel-card"><p style="color:var(--text-muted);">लीडरबोर्ड अभी खाली है। पहला टेस्ट देकर टॉप 1 बनें! 🏆</p></div>`;
    } else {
      html += `<div class="tbl-wrap"><table class="data-tbl">
        <thead><tr><th>रैंक</th><th>नाम</th><th>क्विज़</th><th>अंक</th><th>%</th></tr></thead><tbody>`;
      state.leaderboard.forEach((row, i) => {
        const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : "#" + (i + 1);
        html += `<tr>
          <td><strong>${medal}</strong></td>
          <td><strong>${esc(row.name)}</strong></td>
          <td style="font-size:0.78rem;">${esc(row.quizTitle || "-")}</td>
          <td>${row.score}/${row.total}</td>
          <td><strong>${row.pct}%</strong></td>
        </tr>`;
      });
      html += `</tbody></table></div>`;
    }
    root.innerHTML = html;
  }

  function renderProfile(root) {
    const u = state.user || {};
    const avg = state.history.length ? Math.round(state.history.reduce((s, h) => s + (h.pct || 0), 0) / state.history.length) : 0;
    const best = state.history.length ? Math.max(...state.history.map(h => h.pct || 0)) : 0;

    root.innerHTML = `<div class="panel-card" style="text-align:center;">
      <img src="logo.png" alt="Logo" style="width:76px;height:76px;border-radius:18px;border:2px solid var(--red);margin-bottom:10px;" />
      <h2 style="font-size:1.3rem;font-weight:800;">${esc(u.name || "छात्र")}</h2>
      <p style="color:var(--text-muted);font-size:0.88rem;">📱 ${esc(u.phone || "-")} • 🎓 Class 10</p>
      <div class="stat-grid" style="margin-top:16px;">
        <div class="stat-card"><div class="stat-val">${state.history.length}</div><div class="stat-lbl">कुल टेस्ट</div></div>
        <div class="stat-card"><div class="stat-val">${best}%</div><div class="stat-lbl">सर्वश्रेष्ठ</div></div>
        <div class="stat-card"><div class="stat-val">${avg}%</div><div class="stat-lbl">औसत</div></div>
        <div class="stat-card"><div class="stat-val">${state.bookmarks.length}</div><div class="stat-lbl">बुकमार्क</div></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px;">
        <button class="btn btn-outline btn-sm" id="profBmBtn">🔖 बुकमार्क</button>
        <button class="btn btn-outline btn-sm" id="profHistBtn">📊 इतिहास</button>
        <button class="btn btn-primary btn-sm" id="profShareBtn">📤 ऐप शेयर करें</button>
        <button class="btn btn-danger btn-sm" id="profLogoutBtn">लॉग-आउट</button>
      </div>
    </div>
    <div class="panel-card">
      <h3>ज्ञानालय से जुड़ें</h3>
      <p style="font-size:0.88rem;margin-bottom:8px;">शिक्षक: <strong>Raushan Bhaiya</strong></p>
      <p style="font-size:0.86rem;">📸 Instagram: <a href="https://instagram.com/bhaiya_raushan" target="_blank" rel="noopener">@bhaiya_raushan</a></p>
      <p style="font-size:0.86rem;margin-top:4px;">▶ YouTube: <a href="https://youtube.com/@MidnightStudyy" target="_blank" rel="noopener">@MidnightStudyy</a></p>
    </div>`;

    document.getElementById("profBmBtn").onclick = () => navigate("bookmarks");
    document.getElementById("profHistBtn").onclick = () => navigate("history");
    document.getElementById("profShareBtn").onclick = shareApp;
    document.getElementById("profLogoutBtn").onclick = () => {
      if (confirm("क्या आप लॉग-आउट करना चाहते हैं?")) {
        localStorage.removeItem(LS.user);
        state.user = null;
        showLogin();
      }
    };
  }

  // ===== Full-Screen Test Engine =====
  function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startTestById(setId) {
    const setObj = getSetById(setId);
    if (!setObj || !setObj.questions.length) {
      toast("इस सेट में अभी प्रश्न उपलब्ध नहीं हैं।");
      return;
    }
    startCustomTest(setObj.title, setObj.subtitle || setObj.subject, setObj.questions);
  }

  function startDailyQuiz() {
    const pool = getAllObjectiveQuestionsFlat().filter(q => q.a >= 0 && q.a <= 3);
    if (!pool.length) { toast("प्रश्न उपलब्ध नहीं हैं।"); return; }
    // Deterministic daily seed
    const d = new Date();
    let seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const picked = [], used = new Set();
    const target = Math.min(25, pool.length);
    while (picked.length < target && used.size < pool.length) {
      const idx = Math.floor(rand() * pool.length);
      if (!used.has(idx)) { used.add(idx); picked.push(pool[idx]); }
    }
    startCustomTest("आज का क्विज़ (" + d.toLocaleDateString("hi-IN") + ")", "मिश्रित Class 10 अभ्यास", picked);
  }

  function startCustomTest(subjectTitle, sittingLabel, rawQs) {
    // Filter valid questions and clone
    let qs = rawQs.map(q => ({
      q: q.q,
      o: (q.o || ["","","",""]).slice(0, 4),
      a: Number(q.a),
      exp: q.exp || "",
      source: q.setTitle || subjectTitle
    }));

    if (state.settings.shuffleQuestions) qs = shuffleArr(qs);
    const limit = Number(state.settings.questionCount) || 0;
    if (limit > 0 && limit < qs.length) qs = qs.slice(0, limit);

    if (state.settings.shuffleOptions) {
      qs = qs.map(q => {
        const order = shuffleArr([0, 1, 2, 3]);
        const newO = order.map(idx => q.o[idx]);
        const newA = q.a >= 0 && q.a <= 3 ? order.indexOf(q.a) : q.a;
        return Object.assign({}, q, { o: newO, a: newA });
      });
    }

    const mins = Math.max(1, Number(state.settings.timerMinutes) || 45);
    state.test = {
      subject: subjectTitle,
      sitting: sittingLabel,
      questions: qs,
      idx: 0,
      answers: {}, // idx -> chosen option index
      totalSec: mins * 60,
      leftSec: mins * 60,
      startedAt: Date.now(),
      finished: false,
      timerId: null
    };

    const ov = document.getElementById("testOverlay");
    ov.classList.remove("hidden");
    renderTestQuestion();
    state.test.timerId = setInterval(() => {
      if (!state.test || state.test.finished) return;
      state.test.leftSec--;
      const tEl = document.getElementById("testTimer");
      if (tEl) {
        const m = Math.floor(Math.max(0, state.test.leftSec) / 60);
        const s = Math.max(0, state.test.leftSec) % 60;
        tEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        tEl.classList.toggle("low", state.test.leftSec <= 60);
      }
      if (state.test.leftSec <= 0) finishTest();
    }, 1000);
  }

  function closeTest() {
    if (state.test && state.test.timerId) clearInterval(state.test.timerId);
    state.test = null;
    document.getElementById("testOverlay").classList.add("hidden");
  }

  function isBookmarked(qText) {
    return state.bookmarks.some(b => b.q === qText);
  }

  function toggleBookmark(qObj) {
    const idx = state.bookmarks.findIndex(b => b.q === qObj.q);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      toast("बुकमार्क हटाया गया");
    } else {
      state.bookmarks.unshift({ q: qObj.q, o: qObj.o, a: qObj.a, exp: qObj.exp, source: qObj.source });
      toast("प्रश्न बुकमार्क किया गया 🔖");
    }
    lsSet(LS.bookmarks, state.bookmarks);
  }

  function renderTestAdHtml() {
    const adImg = safeUrl(state.testAd && state.testAd.img);
    const adLink = safeUrl(state.testAd && state.testAd.link) || "#";
    const adLbl = (state.testAd && state.testAd.label) || "ज्ञानालय";
    return `<div class="test-ad-wrap">
      <a class="test-ad-box" href="${esc(adLink)}" ${adLink !== "#" ? 'target="_blank" rel="noopener"' : ""}>
        <span class="test-ad-tag">AD</span>
        ${adImg
          ? `<img src="${esc(adImg)}" alt="विज्ञापन" />`
          : `<div style="padding:8px;font-size:0.75rem;font-weight:800;line-height:1.3;">🎓<br/>${esc(adLbl)}<br/><span style="color:var(--red-bright);font-size:0.65rem;">@bhaiya_raushan</span></div>`}
      </a>
      <div class="test-ad-side">
        <strong>${esc(adLbl)}</strong>
        <span>ज्ञानालय • Raushan Bhaiya (@MidnightStudyy)</span>
      </div>
    </div>`;
  }

  function renderTestQuestion() {
    const t = state.test;
    if (!t) return;
    const ov = document.getElementById("testOverlay");
    const q = t.questions[t.idx];
    const chosen = t.answers[t.idx];
    const answered = chosen !== undefined;
    const hasKey = q.a >= 0 && q.a <= 3;
    const pctDone = Math.round(((t.idx + 1) / t.questions.length) * 100);
    const mm = String(Math.floor(Math.max(0, t.leftSec) / 60)).padStart(2, "0");
    const ss = String(Math.max(0, t.leftSec) % 60).padStart(2, "0");
    const bm = isBookmarked(q.q);

    let optsHtml = "";
    q.o.forEach((optText, oi) => {
      let cls = "opt-btn";
      if (answered && hasKey) {
        if (oi === q.a) cls += " correct";
        else if (oi === chosen && chosen !== q.a) cls += " wrong";
      } else if (answered && oi === chosen) {
        cls += " correct";
      }
      optsHtml += `<button class="${cls}" data-opt="${oi}" ${answered ? "disabled" : ""}>
        <span class="opt-lbl">${OPT_LETTERS[oi]}</span>
        <span>${esc(optText || "-")}</span>
      </button>`;
    });

    let expHtml = "";
    if (answered) {
      const isRight = hasKey && chosen === q.a;
      const head = !hasKey
        ? "ℹ️ उत्तर सुरक्षित किया गया (इस प्रश्न की उत्तर-कुंजी स्रोत फ़ाइल में उपलब्ध नहीं थी)"
        : (isRight ? "✅ बहुत बढ़िया! बिल्कुल सही उत्तर।" : `❌ गलत उत्तर! सही उत्तर: (${OPT_LETTERS[q.a]}) ${q.o[q.a]}`);
      expHtml = `<div class="exp-box ${hasKey && !isRight ? "wrong-exp" : ""}">
        <strong>${esc(head)}</strong>
        ${q.exp ? `<div style="margin-top:5px;">💡 ${esc(q.exp)}</div>` : ""}
      </div>`;
    }

    ov.innerHTML = `
      <div class="test-header">
        <div class="test-meta-head">
          <div class="test-subject">${esc(t.subject)}</div>
          <div class="test-sitting">${esc(t.sitting)}</div>
        </div>
        <div class="test-head-right">
          <div class="timer-pill ${t.leftSec <= 60 ? "low" : ""}" id="testTimer">${mm}:${ss}</div>
          <button class="icon-btn" id="openPalBtn" title="सभी प्रश्न">▦</button>
          <button class="btn btn-danger btn-sm" id="exitTestBtn">बाहर</button>
        </div>
      </div>
      <div class="test-progress-bar"><div class="test-progress-fill" style="width:${pctDone}%"></div></div>
      <div class="test-center">
        <div class="q-card">
          <div class="q-top-row">
            <span class="q-num">प्रश्न ${t.idx + 1} / ${t.questions.length}</span>
            <button class="btn btn-outline btn-sm" id="bmToggleBtn">${bm ? "🔖 सेव्ड" : "🔖 सेव"}</button>
          </div>
          <div class="q-text">${esc(q.q)}</div>
          <div class="opts">${optsHtml}</div>
          ${expHtml}
          <div class="q-nav-row">
            <button class="btn btn-outline btn-sm" id="prevQBtn" ${t.idx === 0 ? "disabled" : ""}>← पिछला</button>
            <button class="btn btn-dark btn-sm" id="submitTestBtn">सबमिट करें</button>
            <button class="btn btn-primary btn-sm" id="nextQBtn">${t.idx === t.questions.length - 1 ? "रिज़ल्ट देखें →" : "अगला →"}</button>
          </div>
        </div>
      </div>
      ${renderTestAdHtml()}
    `;

    ov.querySelectorAll("[data-opt]").forEach(btn => {
      btn.onclick = () => {
        t.answers[t.idx] = Number(btn.dataset.opt);
        renderTestQuestion();
      };
    });
    document.getElementById("bmToggleBtn").onclick = () => { toggleBookmark(q); renderTestQuestion(); };
    document.getElementById("prevQBtn").onclick = () => { if (t.idx > 0) { t.idx--; renderTestQuestion(); } };
    document.getElementById("nextQBtn").onclick = () => {
      if (t.idx < t.questions.length - 1) { t.idx++; renderTestQuestion(); }
      else finishTest();
    };
    document.getElementById("submitTestBtn").onclick = () => {
      if (confirm("क्या आप टेस्ट सबमिट करना चाहते हैं?")) finishTest();
    };
    document.getElementById("exitTestBtn").onclick = () => {
      if (confirm("टेस्ट बीच में बंद करना चाहते हैं?")) closeTest();
    };
    document.getElementById("openPalBtn").onclick = openPaletteModal;
  }

  function openPaletteModal() {
    const t = state.test;
    if (!t) return;
    let btns = "";
    t.questions.forEach((q, i) => {
      const ch = t.answers[i];
      let cls = "pal-btn" + (i === t.idx ? " cur" : "");
      if (ch !== undefined && q.a >= 0 && q.a <= 3) cls += ch === q.a ? " ok" : " bad";
      btns += `<button class="${cls}" data-jump="${i}">${i + 1}</button>`;
    });
    showModal(`<h3>प्रश्न पैलेट (${Object.keys(t.answers).length}/${t.questions.length} हल)</h3>
      <div class="palette-grid">${btns}</div>
      <div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn btn-outline btn-sm" id="closeModalBtn">बंद करें</button>
        <button class="btn btn-primary btn-sm" id="palSubmitBtn">सबमिट करें</button>
      </div>`);
    document.querySelectorAll("[data-jump]").forEach(b => {
      b.onclick = () => { t.idx = Number(b.dataset.jump); closeModal(); renderTestQuestion(); };
    });
    document.getElementById("palSubmitBtn").onclick = () => { closeModal(); finishTest(); };
  }

  function finishTest() {
    const t = state.test;
    if (!t || t.finished) return;
    t.finished = true;
    if (t.timerId) clearInterval(t.timerId);

    const neg = Number(state.settings.negativeMarking) || 0;
    let correct = 0, wrong = 0, skipped = 0, gradedTotal = 0;
    const wrongQs = [];

    t.questions.forEach((q, i) => {
      const hasKey = q.a >= 0 && q.a <= 3;
      const ch = t.answers[i];
      if (hasKey) gradedTotal++;
      if (ch === undefined) {
        skipped++;
      } else if (hasKey && ch === q.a) {
        correct++;
      } else if (hasKey) {
        wrong++;
        wrongQs.push(q);
      }
    });

    const total = gradedTotal || t.questions.length;
    const rawScore = correct - wrong * neg;
    const score = Math.round(rawScore * 100) / 100;
    const pct = total > 0 ? Math.max(0, Math.round((score / total) * 100)) : 0;
    const timeSec = Math.max(1, Math.round((Date.now() - t.startedAt) / 1000));

    // Save history
    const record = {
      title: t.subject,
      sitting: t.sitting,
      score, total, correct, wrong, skipped, pct, timeSec,
      ts: Date.now()
    };
    state.history.push(record);
    lsSet(LS.history, state.history);

    // Push to leaderboard (shared via Firebase if enabled)
    if (state.user) {
      const entry = {
        name: state.user.name,
        phone: state.user.phone,
        quizTitle: t.subject,
        score, total, pct, timeSec,
        ts: Date.now()
      };
      if (fbConnected && fbDb) {
        const ref = fbDb.ref("quizbybhaiya/leaderboard").push();
        ref.set(entry).catch(() => {
          state.leaderboard.push(entry);
          sortLeaderboard();
          lsSet(LS.leaderboard, state.leaderboard);
        });
      } else {
        state.leaderboard.push(entry);
        sortLeaderboard();
        lsSet(LS.leaderboard, state.leaderboard);
      }
    }

    // Exact required banners!
    let bannerCls = "mid", bannerTitle = "शाबाश! थोड़ा और अभ्यास करें और 80%+ पार करें! 💪";
    if (pct >= 80) {
      bannerCls = "high";
      bannerTitle = "🎉 बोरिया भर के नंबर लाने के लिए बोरिया भर के सुभकामनाये 🎉";
    } else if (pct < 40) {
      bannerCls = "low";
      bannerTitle = "😅 बधाई हो आप नीचे से Top किये है";
    }

    const ov = document.getElementById("testOverlay");
    let reviewHtml = "";
    t.questions.forEach((q, i) => {
      const ch = t.answers[i];
      const hasKey = q.a >= 0 && q.a <= 3;
      const ok = hasKey && ch === q.a;
      reviewHtml += `<div class="bank-card">
        <div class="bank-card-meta">
          <span class="tag">${i + 1}</span>
          <span class="tag ${ok ? '' : 'tag-gray'}">${ch === undefined ? 'छोड़ा गया' : (ok ? 'सही' : 'गलत')}</span>
        </div>
        <div class="bank-q">${esc(q.q)}</div>
        ${hasKey ? `<div style="font-size:0.84rem;color:var(--green);font-weight:700;">सही उत्तर: (${OPT_LETTERS[q.a]}) ${esc(q.o[q.a])}</div>` : ""}
        ${ch !== undefined && hasKey && ch !== q.a ? `<div style="font-size:0.84rem;color:var(--red-bright);">आपका उत्तर: (${OPT_LETTERS[ch]}) ${esc(q.o[ch])}</div>` : ""}
        ${q.exp ? `<div class="bank-a">💡 ${esc(q.exp)}</div>` : ""}
      </div>`;
    });

    ov.innerHTML = `
      <div class="test-header">
        <div class="test-meta-head">
          <div class="test-subject">रिज़ल्ट — ${esc(t.subject)}</div>
          <div class="test-sitting">${esc(t.sitting)}</div>
        </div>
        <button class="btn btn-primary btn-sm" id="resHomeBtn">होम पर जाएँ</button>
      </div>
      <div style="flex:1;overflow-y:auto;padding:16px 14px;">
        <div style="max-width:740px;margin:0 auto;">
          <div class="result-banner ${bannerCls}">
            <h2>${esc(bannerTitle)}</h2>
            <p style="margin-top:6px;font-weight:700;font-size:1.1rem;">स्कोर: ${score} / ${total} (${pct}%)</p>
          </div>
          <div class="stat-grid">
            <div class="stat-card"><div class="stat-val" style="color:var(--green)">${correct}</div><div class="stat-lbl">सही</div></div>
            <div class="stat-card"><div class="stat-val">${wrong}</div><div class="stat-lbl">गलत</div></div>
            <div class="stat-card"><div class="stat-val" style="color:var(--amber)">${skipped}</div><div class="stat-lbl">छोड़े</div></div>
            <div class="stat-card"><div class="stat-val" style="color:var(--text)">${Math.floor(timeSec / 60)}:${String(timeSec % 60).padStart(2, "0")}</div><div class="stat-lbl">समय</div></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:9px;margin-bottom:16px;">
            ${wrongQs.length ? `<button class="btn btn-primary" id="retryWrongBtn">🔁 गलत प्रश्नों का दोबारा अभ्यास (${wrongQs.length})</button>` : ""}
            <button class="btn btn-outline" id="resLbBtn">🏆 लीडरबोर्ड देखें</button>
            <button class="btn btn-dark" id="resShareBtn">📤 रिज़ल्ट शेयर करें</button>
          </div>
          <div class="sec-head"><h2>विस्तृत समीक्षा</h2></div>
          ${reviewHtml}
        </div>
      </div>
      ${renderTestAdHtml()}
    `;

    document.getElementById("resHomeBtn").onclick = () => { closeTest(); navigate("home"); };
    document.getElementById("resLbBtn").onclick = () => { closeTest(); navigate("leaderboard"); };
    document.getElementById("resShareBtn").onclick = () => {
      shareText(`मैंने QuizbyBhaiya (ज्ञानालय) पर "${t.subject}" में ${score}/${total} (${pct}%) अंक पाए! ${pct >= 80 ? "बोरिया भर के नंबर! 🎉" : ""}`);
    };
    const rw = document.getElementById("retryWrongBtn");
    if (rw) rw.onclick = () => {
      if (t.timerId) clearInterval(t.timerId);
      startCustomTest("दोबारा अभ्यास — " + t.subject, "गलत प्रश्न सुधारें", wrongQs);
    };
  }

  // ===== Share & Modal Helpers =====
  function shareText(text) {
    if (navigator.share) {
      navigator.share({ title: "QuizbyBhaiya — ज्ञानालय", text, url: location.href }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text + " " + location.href).then(() => toast("क्लिपबोर्ड पर कॉपी हो गया! 📋"));
    } else {
      toast("शेयर करने के लिए लिंक कॉपी करें!");
    }
  }
  function shareApp() {
    shareText("ज्ञानालय (by Raushan Bhaiya) का Class 10 Bihar Board क्विज़ ऐप 'QuizbyBhaiya' ज़रूर आज़माएँ! Instagram: @bhaiya_raushan | YouTube: @MidnightStudyy");
  }
  function showModal(innerHtml) {
    const root = document.getElementById("modalRoot");
    root.innerHTML = `<div class="modal-bg" id="activeModalBg"><div class="modal">${innerHtml}</div></div>`;
    const bg = document.getElementById("activeModalBg");
    bg.addEventListener("click", e => { if (e.target === bg) closeModal(); });
    const cBtn = document.getElementById("closeModalBtn");
    if (cBtn) cBtn.onclick = closeModal;
  }
  function closeModal() {
    document.getElementById("modalRoot").innerHTML = "";
  }

  // ===== ADMIN PANEL (SHA-256 Password + Sidebar with ALL Options) =====
  async function openAdminGate() {
    if (state.adminUnlocked) {
      document.getElementById("adminOverlay").classList.remove("hidden");
      renderAdmin();
      return;
    }
    showModal(`<h3>🔒 एडमिन लॉग-इन (SHA-256)</h3>
      <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">डिफ़ॉल्ट पासवर्ड: <code>Gyanalaya@2026</code> (सेटिंग्स में बदल सकते हैं)</p>
      <div class="field">
        <label>एडमिन पासवर्ड</label>
        <input id="adminPwdInp" class="input" type="password" placeholder="पासवर्ड डालें..." />
      </div>
      <div id="adminPwdErr" class="login-err"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द करें</button>
        <button class="btn btn-primary btn-sm" id="adminLoginGo">खोलें →</button>
      </div>`);
    const go = async () => {
      const val = document.getElementById("adminPwdInp").value;
      const hash = await sha256Hex(val);
      const savedHash = lsGet(LS.adminHash, null);
      let expected;
      if (savedHash) expected = savedHash;
      else if (CFG.useCustomPasswordHash && CFG.adminPasswordSha256) expected = CFG.adminPasswordSha256;
      else expected = await sha256Hex(DEFAULT_ADMIN_PLAIN);

      if (hash.toLowerCase() === String(expected).toLowerCase()) {
        state.adminUnlocked = true;
        closeModal();
        document.getElementById("adminOverlay").classList.remove("hidden");
        renderAdmin();
      } else {
        document.getElementById("adminPwdErr").textContent = "गलत पासवर्ड! कृपया फिर से कोशिश करें।";
      }
    };
    document.getElementById("adminLoginGo").onclick = go;
    document.getElementById("adminPwdInp").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  }

  function renderAdmin() {
    const ov = document.getElementById("adminOverlay");
    const tabs = [
      { id: "dashboard",   label: "📊 डैशबोर्ड" },
      { id: "settings",    label: "⏱ टेस्ट सेटिंग्स" },
      { id: "ticker",      label: "📢 टिकर और नोटिस" },
      { id: "banners",     label: "🖼 बैनर व विज्ञापन" },
      { id: "leaderboard", label: "🏆 लीडरबोर्ड" },
      { id: "questions",   label: "➕ प्रश्न / अपलोड" },
      { id: "sections",    label: "🗂 सेक्शन प्रबंधन" },
      { id: "bank",        label: "📘 Q.Bank एडिट/डिलीट" },
      { id: "export",      label: "💾 एक्सपोर्ट व सुरक्षा" }
    ];

    ov.innerHTML = `
      <div class="admin-topbar">
        <div style="display:flex;align-items:center;gap:10px;">
          <button class="icon-btn" id="adminMenuBtn" style="background:#18181b;color:#fff;border-color:#3f3f46;">☰</button>
          <div>
            <strong style="font-size:1rem;">ज्ञानालय एडमिन पैनल</strong>
            <div style="font-size:0.72rem;color:#a1a1aa;">${fbConnected ? (fbAdminUser ? "🟢 Firebase Admin Connected" : "🟡 Firebase Ready (Email लॉग-इन करें)") : "⚪ Local Mode (config.js भरें)"}</div>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="closeAdminBtn">बंद करें ✕</button>
      </div>
      <div class="admin-body">
        <aside class="admin-sidebar" id="adminSidebar">
          ${tabs.map(t => `<button class="admin-nav-btn ${state.adminTab === t.id ? "active" : ""}" data-atab="${t.id}">${t.label}</button>`).join("")}
        </aside>
        <section class="admin-content" id="adminContent"></section>
      </div>
    `;

    document.getElementById("closeAdminBtn").onclick = () => { ov.classList.add("hidden"); renderView(); };
    document.getElementById("adminMenuBtn").onclick = () => document.getElementById("adminSidebar").classList.toggle("open");
    ov.querySelectorAll("[data-atab]").forEach(btn => {
      btn.onclick = () => {
        state.adminTab = btn.dataset.atab;
        document.getElementById("adminSidebar").classList.remove("open");
        renderAdmin();
      };
    });

    const content = document.getElementById("adminContent");
    switch (state.adminTab) {
      case "dashboard":   renderAdminDashboard(content); break;
      case "settings":    renderAdminSettings(content); break;
      case "ticker":      renderAdminTicker(content); break;
      case "banners":     renderAdminBanners(content); break;
      case "leaderboard": renderAdminLeaderboard(content); break;
      case "questions":   renderAdminQuestions(content); break;
      case "sections":    renderAdminSections(content); break;
      case "bank":        renderAdminBank(content); break;
      case "export":      renderAdminExport(content); break;
    }
  }

  function renderAdminDashboard(el) {
    const totalObj = getAllObjectiveQuestionsFlat().length;
    const totalBank = getBankSubjects().reduce((s, b) => s + getMergedBankItems(b.id).length, 0);
    el.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-val">${totalObj}</div><div class="stat-lbl">Objective प्रश्न</div></div>
        <div class="stat-card"><div class="stat-val">${totalBank}</div><div class="stat-lbl">Q.Bank प्रश्न</div></div>
        <div class="stat-card"><div class="stat-val">${state.leaderboard.length}</div><div class="stat-lbl">लीडरबोर्ड एंट्री</div></div>
        <div class="stat-card"><div class="stat-val">${state.settings.timerMinutes}m</div><div class="stat-lbl">टेस्ट टाइमर</div></div>
      </div>
      <div class="panel-card">
        <h3>Firebase Admin लॉग-इन (Email/Password)</h3>
        ${!fbConnected
          ? `<p style="font-size:0.88rem;color:var(--text-muted);">अभी ऐप <strong>Local Mode</strong> में चल रहा है। सभी फ़ोन में डेटा सिंक करने के लिए <code>config.js</code> में अपना Firebase Config भरें और <code>firebaseEnabled: true</code> करें। <code>rules.json</code> को Firebase Realtime Database Rules में Publish करें।</p>`
          : (fbAdminUser
            ? `<p style="color:var(--green);font-weight:700;margin-bottom:10px;">✅ लॉग-इन: ${esc(fbAdminUser.email)}</p>
               <button class="btn btn-danger btn-sm" id="fbLogoutBtn">Firebase लॉग-आउट</button>`
            : `<div class="grid-2">
                 <div class="field"><label>Admin Email</label><input id="fbEmailInp" class="input" type="email" value="${esc(CFG.adminEmail && !CFG.adminEmail.startsWith("YOUR_") ? CFG.adminEmail : "")}" /></div>
                 <div class="field"><label>Password</label><input id="fbPassInp" class="input" type="password" /></div>
               </div>
               <button class="btn btn-primary btn-sm" id="fbLoginBtn">Firebase साइन-इन</button>`)
        }
      </div>`;
    const fbIn = document.getElementById("fbLoginBtn");
    if (fbIn) fbIn.onclick = () => {
      const em = document.getElementById("fbEmailInp").value.trim();
      const pw = document.getElementById("fbPassInp").value;
      fbAuth.signInWithEmailAndPassword(em, pw)
        .then(() => { toast("Firebase Admin लॉग-इन सफल!"); renderAdmin(); })
        .catch(err => toast("लॉग-इन त्रुटि: " + err.message));
    };
    const fbOut = document.getElementById("fbLogoutBtn");
    if (fbOut) fbOut.onclick = () => fbAuth.signOut().then(() => renderAdmin());
  }

  function renderAdminSettings(el) {
    const s = state.settings;
    el.innerHTML = `<div class="panel-card">
      <h3>टेस्ट सेटिंग्स</h3>
      <div class="grid-2">
        <div class="field"><label>टाइमर (मिनट, डिफ़ॉल्ट 45)</label><input id="setTimer" class="input" type="number" min="1" max="180" value="${esc(s.timerMinutes)}" /></div>
        <div class="field"><label>प्रश्न संख्या (0 = सभी प्रश्न)</label><input id="setCount" class="input" type="number" min="0" max="200" value="${esc(s.questionCount)}" /></div>
        <div class="field"><label>नेगेटिव मार्किंग (प्रति गलत उत्तर)</label>
          <select id="setNeg" class="select">
            <option value="0" ${Number(s.negativeMarking) === 0 ? "selected" : ""}>0 (कोई कटौती नहीं)</option>
            <option value="0.25" ${Number(s.negativeMarking) === 0.25 ? "selected" : ""}>0.25</option>
            <option value="0.5" ${Number(s.negativeMarking) === 0.5 ? "selected" : ""}>0.50</option>
            <option value="1" ${Number(s.negativeMarking) === 1 ? "selected" : ""}>1.00</option>
          </select>
        </div>
      </div>
      <div class="toggle-row"><span><strong>प्रश्न शफ़ल करें</strong> (Shuffle Questions)</span><input id="setShufQ" type="checkbox" ${s.shuffleQuestions ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <div class="toggle-row"><span><strong>विकल्प शफ़ल करें</strong> (Shuffle Options)</span><input id="setShufO" type="checkbox" ${s.shuffleOptions ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <button class="btn btn-primary" id="saveSetBtn" style="margin-top:14px;">सेटिंग्स सेव करें</button>
    </div>`;
    document.getElementById("saveSetBtn").onclick = async () => {
      state.settings = {
        timerMinutes: Math.max(1, Number(document.getElementById("setTimer").value) || 45),
        questionCount: Math.max(0, Number(document.getElementById("setCount").value) || 0),
        negativeMarking: Number(document.getElementById("setNeg").value) || 0,
        shuffleQuestions: document.getElementById("setShufQ").checked,
        shuffleOptions: document.getElementById("setShufO").checked
      };
      lsSet(LS.settings, state.settings);
      await fbSave("settings", state.settings);
      toast("टेस्ट सेटिंग्स सेव हो गईं! ✅");
    };
  }

  function renderAdminTicker(el) {
    el.innerHTML = `<div class="panel-card">
      <h3>टिकर और नोटिस (सभी फ़ोन में दिखेगा)</h3>
      <div class="field"><label>चलता टिकर (Ticker Text)</label><textarea id="inpTicker" class="textarea">${esc(state.ticker)}</textarea></div>
      <div class="field"><label>होम नोटिस (Notice Box)</label><textarea id="inpNotice" class="textarea">${esc(state.notice)}</textarea></div>
      <button class="btn btn-primary" id="saveTickerBtn">टिकर और नोटिस अपडेट करें</button>
    </div>`;
    document.getElementById("saveTickerBtn").onclick = async () => {
      state.ticker = document.getElementById("inpTicker").value.trim();
      state.notice = document.getElementById("inpNotice").value.trim();
      lsSet(LS.ticker, state.ticker);
      lsSet(LS.notice, state.notice);
      updateTickerUI();
      await fbSave("ticker", state.ticker);
      await fbSave("notice", state.notice);
      toast("टिकर व नोटिस अपडेट हो गए! 📢");
    };
  }

  function renderAdminBanners(el) {
    const hb = state.homeBanner || {};
    const ta = state.testAd || {};
    el.innerHTML = `
      <div class="panel-card">
        <h3>होम बैनर (नया फोटो चुनते ही पुराना बदल जाएगा)</h3>
        <div class="field"><label>नया बैनर फोटो चुनें</label><input id="hbFile" class="input" type="file" accept="image/*" /></div>
        <div class="grid-2">
          <div class="field"><label>लिंक (URL)</label><input id="hbLink" class="input" value="${esc(hb.link || "")}" placeholder="https://..." /></div>
          <div class="field"><label>कैप्शन</label><input id="hbCap" class="input" value="${esc(hb.caption || "")}" /></div>
        </div>
        <div class="preview-box">${hb.img ? `<img src="${esc(hb.img)}" />` : `<span style="color:var(--text-muted);font-size:0.84rem;">कोई कस्टम फोटो नहीं चुना गया</span>`}</div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn btn-primary btn-sm" id="hbSaveBtn">लिंक/कैप्शन सेव करें</button>
          <button class="btn btn-danger btn-sm" id="hbClearBtn">फोटो हटाएँ</button>
        </div>
      </div>
      <div class="panel-card">
        <h3>टेस्ट विज्ञापन (3×3 cm, नीचे दिखेगा)</h3>
        <div class="field"><label>नया विज्ञापन फोटो चुनें</label><input id="taFile" class="input" type="file" accept="image/*" /></div>
        <div class="grid-2">
          <div class="field"><label>विज्ञापन लिंक (URL)</label><input id="taLink" class="input" value="${esc(ta.link || "")}" placeholder="https://..." /></div>
          <div class="field"><label>लेबल</label><input id="taLbl" class="input" value="${esc(ta.label || "")}" /></div>
        </div>
        <div class="preview-box">${ta.img ? `<img src="${esc(ta.img)}" style="width:114px;height:114px;object-fit:cover;border:2px solid var(--red);" />` : `<span style="color:var(--text-muted);font-size:0.84rem;">डिफ़ॉल्ट ज्ञानालय कार्ड दिखेगा</span>`}</div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button class="btn btn-primary btn-sm" id="taSaveBtn">लिंक/लेबल सेव करें</button>
          <button class="btn btn-danger btn-sm" id="taClearBtn">फोटो हटाएँ</button>
        </div>
      </div>`;

    // Instant replace on file pick!
    document.getElementById("hbFile").addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      const dataUrl = await compressImage(f, 960, 0.78);
      state.homeBanner = { img: dataUrl, link: document.getElementById("hbLink").value.trim(), caption: document.getElementById("hbCap").value.trim() };
      lsSet(LS.homeBanner, state.homeBanner);
      await fbSave("homeBanner", state.homeBanner);
      toast("होम बैनर तुरंत बदल गया! ✅");
      renderAdminBanners(el);
    });
    document.getElementById("hbSaveBtn").onclick = async () => {
      state.homeBanner = Object.assign({}, state.homeBanner, { link: document.getElementById("hbLink").value.trim(), caption: document.getElementById("hbCap").value.trim() });
      lsSet(LS.homeBanner, state.homeBanner);
      await fbSave("homeBanner", state.homeBanner);
      toast("होम बैनर लिंक सेव!");
    };
    document.getElementById("hbClearBtn").onclick = async () => {
      state.homeBanner = Object.assign({}, state.homeBanner, { img: "" });
      lsSet(LS.homeBanner, state.homeBanner);
      await fbSave("homeBanner", state.homeBanner);
      renderAdminBanners(el);
    };

    document.getElementById("taFile").addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      const dataUrl = await compressImage(f, 360, 0.82);
      state.testAd = { img: dataUrl, link: document.getElementById("taLink").value.trim(), label: document.getElementById("taLbl").value.trim() };
      lsSet(LS.testAd, state.testAd);
      await fbSave("testAd", state.testAd);
      toast("टेस्ट विज्ञापन तुरंत बदल गया! ✅");
      renderAdminBanners(el);
    });
    document.getElementById("taSaveBtn").onclick = async () => {
      state.testAd = Object.assign({}, state.testAd, { link: document.getElementById("taLink").value.trim(), label: document.getElementById("taLbl").value.trim() });
      lsSet(LS.testAd, state.testAd);
      await fbSave("testAd", state.testAd);
      toast("टेस्ट विज्ञापन लिंक सेव!");
    };
    document.getElementById("taClearBtn").onclick = async () => {
      state.testAd = Object.assign({}, state.testAd, { img: "" });
      lsSet(LS.testAd, state.testAd);
      await fbSave("testAd", state.testAd);
      renderAdminBanners(el);
    };
  }

  function renderAdminLeaderboard(el) {
    sortLeaderboard();
    el.innerHTML = `<div class="panel-card">
      <h3>लीडरबोर्ड प्रबंधन (${state.leaderboard.length})</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <button class="btn btn-primary btn-sm" id="lbAddBtn">➕ नई एंट्री जोड़ें</button>
        <button class="btn btn-outline btn-sm" id="lbExpCsvBtn">📥 CSV एक्सपोर्ट</button>
        <button class="btn btn-outline btn-sm" id="lbExpJsonBtn">📥 JSON एक्सपोर्ट</button>
        <button class="btn btn-danger btn-sm" id="lbResetBtn">🗑 पूरा रीसेट</button>
      </div>
      <div class="tbl-wrap"><table class="data-tbl">
        <thead><tr><th>#</th><th>नाम</th><th>मोबाइल</th><th>क्विज़</th><th>अंक</th><th>%</th><th>एक्शन</th></tr></thead>
        <tbody>
          ${state.leaderboard.map((r, i) => `<tr>
            <td>${i + 1}</td>
            <td><strong>${esc(r.name)}</strong></td>
            <td>${esc(r.phone || "")}</td>
            <td>${esc(r.quizTitle || "")}</td>
            <td>${r.score}/${r.total}</td>
            <td>${r.pct}%</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-outline btn-sm" data-lb-edit="${i}">✏️</button>
              <button class="btn btn-danger btn-sm" data-lb-del="${i}">🗑</button>
            </td>
          </tr>`).join("") || `<tr><td colspan="7">कोई एंट्री नहीं</td></tr>`}
        </tbody>
      </table></div>
    </div>`;

    const syncLb = async () => {
      sortLeaderboard();
      lsSet(LS.leaderboard, state.leaderboard);
      if (fbConnected && fbDb) {
        const obj = {};
        state.leaderboard.forEach((r, idx) => {
          const k = r._key || ("row_" + Date.now() + "_" + idx);
          const clean = Object.assign({}, r); delete clean._key;
          obj[k] = clean;
        });
        await fbSave("leaderboard", obj);
      }
      renderAdminLeaderboard(el);
    };

    const openLbForm = (idx = -1) => {
      const r = idx >= 0 ? state.leaderboard[idx] : { name: "", phone: "9000000000", quizTitle: "QuizbyBhaiya", score: 40, total: 50, pct: 80, timeSec: 600 };
      showModal(`<h3>${idx >= 0 ? "लीडरबोर्ड एंट्री एडिट" : "नई एंट्री जोड़ें"}</h3>
        <div class="field"><label>नाम</label><input id="lbfName" class="input" value="${esc(r.name)}" /></div>
        <div class="grid-2">
          <div class="field"><label>मोबाइल (10 अंक)</label><input id="lbfPhone" class="input" maxlength="10" value="${esc(r.phone || "")}" /></div>
          <div class="field"><label>क्विज़ का नाम</label><input id="lbfTitle" class="input" value="${esc(r.quizTitle || "")}" /></div>
          <div class="field"><label>अंक</label><input id="lbfScore" class="input" type="number" step="0.25" value="${esc(r.score)}" /></div>
          <div class="field"><label>कुल अंक</label><input id="lbfTotal" class="input" type="number" value="${esc(r.total)}" /></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द</button>
          <button class="btn btn-primary btn-sm" id="lbfSave">सेव करें</button>
        </div>`);
      document.getElementById("lbfSave").onclick = async () => {
        const sc = Number(document.getElementById("lbfScore").value) || 0;
        const tot = Math.max(1, Number(document.getElementById("lbfTotal").value) || 1);
        const rec = {
          name: document.getElementById("lbfName").value.trim() || "छात्र",
          phone: document.getElementById("lbfPhone").value.trim() || "9000000000",
          quizTitle: document.getElementById("lbfTitle").value.trim() || "Quiz",
          score: sc, total: tot, pct: Math.round((sc / tot) * 100),
          timeSec: r.timeSec || 600, ts: r.ts || Date.now()
        };
        if (idx >= 0) state.leaderboard[idx] = Object.assign({}, state.leaderboard[idx], rec);
        else state.leaderboard.push(rec);
        closeModal();
        await syncLb();
        toast("लीडरबोर्ड अपडेट हो गया!");
      };
    };

    document.getElementById("lbAddBtn").onclick = () => openLbForm(-1);
    el.querySelectorAll("[data-lb-edit]").forEach(b => b.onclick = () => openLbForm(Number(b.dataset.lbEdit)));
    el.querySelectorAll("[data-lb-del]").forEach(b => b.onclick = async () => {
      if (!confirm("यह एंट्री डिलीट करें?")) return;
      state.leaderboard.splice(Number(b.dataset.lbDel), 1);
      await syncLb();
    });
    document.getElementById("lbResetBtn").onclick = async () => {
      if (!confirm("पूरा लीडरबोर्ड साफ़ कर दें?")) return;
      state.leaderboard = [];
      lsSet(LS.leaderboard, []);
      if (fbConnected && fbDb) await fbSave("leaderboard", null);
      renderAdminLeaderboard(el);
    };
    document.getElementById("lbExpJsonBtn").onclick = () => downloadText("leaderboard.json", JSON.stringify(state.leaderboard, null, 2), "application/json");
    document.getElementById("lbExpCsvBtn").onclick = () => {
      const csv = "Rank,Name,Phone,Quiz,Score,Total,Percent\n" + state.leaderboard.map((r, i) =>
        `${i + 1},"${String(r.name).replace(/"/g,'""')}","${r.phone || ""}","${String(r.quizTitle || "").replace(/"/g,'""')}",${r.score},${r.total},${r.pct}`
      ).join("\n");
      downloadText("leaderboard.csv", csv, "text/csv;charset=utf-8");
    };
  }

  function renderAdminQuestions(el) {
    const targets = getAllSetTargets();
    const optsHtml = targets.map(t => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join("");
    el.innerHTML = `
      <div class="panel-card">
        <h3>नया Objective प्रश्न जोड़ें</h3>
        <div class="field"><label>लक्ष्य सेट / अध्याय चुनें</label><select id="aqTarget" class="select">${optsHtml}</select></div>
        <div class="field"><label>प्रश्न</label><textarea id="aqText" class="textarea" placeholder="प्रश्न लिखें..."></textarea></div>
        <div class="grid-2">
          <div class="field"><label>विकल्प A</label><input id="aqA" class="input" /></div>
          <div class="field"><label>विकल्प B</label><input id="aqB" class="input" /></div>
          <div class="field"><label>विकल्प C</label><input id="aqC" class="input" /></div>
          <div class="field"><label>विकल्प D</label><input id="aqD" class="input" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>सही विकल्प</label><select id="aqAns" class="select"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></div>
          <div class="field"><label>व्याख्या (exp)</label><input id="aqExp" class="input" placeholder="छोटी व्याख्या..." /></div>
        </div>
        <button class="btn btn-primary" id="aqSaveBtn">➕ प्रश्न जोड़ें</button>
      </div>
      <div class="panel-card">
        <h3>एक साथ अपलोड (Bulk Upload — JSON)</h3>
        <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">फ़ॉर्मेट: <code>[{"q":"प्रश्न?","o":["A","B","C","D"],"a":0,"exp":"व्याख्या"}]</code></p>
        <div class="field"><label>लक्ष्य सेट / अध्याय</label><select id="bulkTarget" class="select">${optsHtml}</select></div>
        <div class="field"><label>JSON फ़ाइल चुनें (या नीचे पेस्ट करें)</label><input id="bulkFile" class="input" type="file" accept=".json,.txt" /></div>
        <textarea id="bulkTxt" class="textarea" style="min-height:110px;" placeholder='[{"q":"2+2=?","o":["2","3","4","5"],"a":2,"exp":"2+2=4"}]'></textarea>
        <button class="btn btn-primary btn-sm" id="bulkSaveBtn" style="margin-top:8px;">एक साथ अपलोड करें</button>
      </div>`;

    document.getElementById("aqSaveBtn").onclick = async () => {
      const tid = document.getElementById("aqTarget").value;
      const q = document.getElementById("aqText").value.trim();
      const o = ["aqA","aqB","aqC","aqD"].map(id => document.getElementById(id).value.trim());
      if (!q || o.some(x => !x)) { toast("प्रश्न और चारों विकल्प भरें!"); return; }
      const item = { q, o, a: Number(document.getElementById("aqAns").value), exp: document.getElementById("aqExp").value.trim() };
      if (!state.customQuestions[tid]) state.customQuestions[tid] = [];
      state.customQuestions[tid].push(item);
      lsSet(LS.customQuestions, state.customQuestions);
      await fbSave("customQuestions/" + tid, state.customQuestions[tid]);
      toast("नया प्रश्न जुड़ गया! ✅");
      document.getElementById("aqText").value = "";
      ["aqA","aqB","aqC","aqD","aqExp"].forEach(id => document.getElementById(id).value = "");
    };

    document.getElementById("bulkFile").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { document.getElementById("bulkTxt").value = r.result; };
      r.readAsText(f, "utf-8");
    });

    document.getElementById("bulkSaveBtn").onclick = async () => {
      try {
        const tid = document.getElementById("bulkTarget").value;
        const arr = JSON.parse(document.getElementById("bulkTxt").value);
        if (!Array.isArray(arr) || !arr.length) throw new Error("JSON Array खाली है");
        if (!state.customQuestions[tid]) state.customQuestions[tid] = [];
        arr.forEach(item => {
          if (item && item.q && Array.isArray(item.o) && item.o.length >= 2) {
            state.customQuestions[tid].push({
              q: String(item.q), o: item.o.slice(0, 4).map(String),
              a: Number(item.a) || 0, exp: String(item.exp || "")
            });
          }
        });
        lsSet(LS.customQuestions, state.customQuestions);
        await fbSave("customQuestions/" + tid, state.customQuestions[tid]);
        toast(`${arr.length} प्रश्न अपलोड हो गए! 🎉`);
      } catch (err) {
        toast("JSON त्रुटि: " + err.message);
      }
    };
  }

  function renderAdminSections(el) {
    const h = state.hiddenSections || {};
    const toggles = [
      { id: "sec_sittings", label: "विषयवार सिटींग सेट (पूरा सेक्शन)" },
      { id: "sec_math_ncert", label: "MATH 10TH NCERT OBJECTIVE (पूरा सेक्शन)" },
      { id: "sec_vyakaran", label: "हिंदी व्याकरण (पूरा सेक्शन)" },
      { id: "sec_bank", label: "Question Bank Subjective (पूरा सेक्शन)" }
    ];
    getSittingSubjects().forEach(s => toggles.push({ id: "sub_" + s.id, label: "सिटींग विषय: " + s.label }));
    (state.customSections || []).forEach(cs => toggles.push({ id: cs.id, label: "नया सेक्शन: " + cs.title, custom: true }));

    el.innerHTML = `
      <div class="panel-card">
        <h3>नया सेक्शन बनाएँ</h3>
        <div class="grid-2">
          <div class="field"><label>सेक्शन का नाम</label><input id="csTitle" class="input" placeholder="जैसे: मॉडल पेपर 2026" /></div>
          <div class="field"><label>उप-शीर्षक</label><input id="csSub" class="input" placeholder="महत्वपूर्ण अभ्यास सेट" /></div>
        </div>
        <button class="btn btn-primary btn-sm" id="csAddBtn">➕ नया सेक्शन बनाएँ</button>
      </div>
      <div class="panel-card">
        <h3>सेक्शन छिपाएँ / दिखाएँ</h3>
        ${toggles.map(t => `<div class="toggle-row">
          <span>${esc(t.label)}</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <label style="font-size:0.8rem;display:flex;align-items:center;gap:5px;cursor:pointer;">
              <input type="checkbox" data-hide-sec="${esc(t.id)}" ${h[t.id] ? "checked" : ""} /> छिपाएँ
            </label>
            ${t.custom ? `<button class="btn btn-danger btn-sm" data-del-cs="${esc(t.id)}">🗑</button>` : ""}
          </div>
        </div>`).join("")}
      </div>`;

    document.getElementById("csAddBtn").onclick = async () => {
      const title = document.getElementById("csTitle").value.trim();
      if (!title) { toast("सेक्शन का नाम लिखें"); return; }
      const id = "custom_" + Date.now();
      state.customSections.push({ id, title, subtitle: document.getElementById("csSub").value.trim() || "Class 10 अभ्यास", questions: [] });
      lsSet(LS.customSections, state.customSections);
      await fbSave("customSections", state.customSections);
      toast("नया सेक्शन बन गया! ✅");
      renderAdminSections(el);
    };
    el.querySelectorAll("[data-hide-sec]").forEach(cb => {
      cb.addEventListener("change", async () => {
        if (cb.checked) state.hiddenSections[cb.dataset.hideSec] = true;
        else delete state.hiddenSections[cb.dataset.hideSec];
        lsSet(LS.hiddenSections, state.hiddenSections);
        await fbSave("hiddenSections", state.hiddenSections);
        toast(cb.checked ? "सेक्शन छिपा दिया गया" : "सेक्शन फिर से दिखेगा");
      });
    });
    el.querySelectorAll("[data-del-cs]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह कस्टम सेक्शन हटाएँ?")) return;
        state.customSections = state.customSections.filter(c => c.id !== btn.dataset.delCs);
        lsSet(LS.customSections, state.customSections);
        await fbSave("customSections", state.customSections);
        renderAdminSections(el);
      };
    });
  }

  function renderAdminBank(el) {
    const bSubs = getBankSubjects();
    const items = getMergedBankItems(state.adminBankSubject, true);
    const q = state.adminBankQuery.trim().toLowerCase();
    const filtered = items.filter(it => !q || String(it.q).toLowerCase().includes(q) || String(it.a).toLowerCase().includes(q) || String(it.cat || "").toLowerCase().includes(q)).slice(0, 60);

    el.innerHTML = `<div class="panel-card">
      <h3>Question Bank — पुराने व नए दोनों प्रश्न एडिट/डिलीट करें</h3>
      <div class="grid-2" style="margin-bottom:10px;">
        <select id="abSubSel" class="select">${bSubs.map(s => `<option value="${esc(s.id)}" ${s.id === state.adminBankSubject ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select>
        <input id="abSearch" class="input" placeholder="खोजें..." value="${esc(state.adminBankQuery)}" />
      </div>
      <button class="btn btn-primary btn-sm" id="abAddNewBtn" style="margin-bottom:12px;">➕ नया Subjective प्रश्न जोड़ें</button>
      ${filtered.map(it => `<div class="bank-card" style="${it._deleted ? 'opacity:0.5;border-style:dashed;' : ''}">
        <div class="bank-card-meta">
          <span class="tag">${esc(it.cat || "")}</span>
          <span class="tag tag-gray">${it._source === "base" ? "पुराना प्रश्न" : "नया जोड़ा हुआ"}</span>
          ${it._edited ? `<span class="tag">एडिटेड</span>` : ""}
          ${it._deleted ? `<span class="tag" style="background:#7f1d1d;color:#fff;">डिलीटेड</span>` : ""}
        </div>
        <div class="bank-q">${esc(it.q)}</div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button class="btn btn-outline btn-sm" data-ab-edit="${esc(it.id)}">✏️ एडिट</button>
          ${it._deleted
            ? `<button class="btn btn-success btn-sm" data-ab-restore="${esc(it.id)}">↩ रीस्टोर</button>`
            : `<button class="btn btn-danger btn-sm" data-ab-del="${esc(it.id)}">🗑 डिलीट</button>`}
        </div>
      </div>`).join("")}
    </div>`;

    const saveOv = async () => {
      lsSet(LS.bankOverrides, state.bankOverrides);
      await fbSave("bankOverrides", state.bankOverrides);
    };

    document.getElementById("abSubSel").onchange = e => { state.adminBankSubject = e.target.value; renderAdminBank(el); };
    document.getElementById("abSearch").addEventListener("input", e => { state.adminBankQuery = e.target.value; renderAdminBank(el); });
    document.getElementById("abAddNewBtn").onclick = () => {
      showModal(`<h3>नया Subjective प्रश्न</h3>
        <div class="grid-2">
          <div class="field"><label>अध्याय/खंड</label><input id="abnCat" class="input" placeholder="अध्याय 1" /></div>
          <div class="field"><label>वर्ष</label><input id="abnYr" class="input" placeholder="2026 1ST" /></div>
        </div>
        <div class="field"><label>प्रश्न</label><textarea id="abnQ" class="textarea"></textarea></div>
        <div class="field"><label>उत्तर / हल</label><textarea id="abnA" class="textarea" style="min-height:130px;"></textarea></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द</button>
          <button class="btn btn-primary btn-sm" id="abnSave">सेव करें</button>
        </div>`);
      document.getElementById("abnSave").onclick = async () => {
        const id = "bank_new_" + Date.now();
        if (!state.bankOverrides.added[state.adminBankSubject]) state.bankOverrides.added[state.adminBankSubject] = [];
        state.bankOverrides.added[state.adminBankSubject].unshift({
          id, cat: document.getElementById("abnCat").value.trim() || "नया प्रश्न",
          type: "Subjective प्रश्न", year: document.getElementById("abnYr").value.trim(),
          q: document.getElementById("abnQ").value.trim(), a: document.getElementById("abnA").value.trim()
        });
        await saveOv(); closeModal(); renderAdminBank(el); toast("नया प्रश्न जुड़ गया!");
      };
    };

    el.querySelectorAll("[data-ab-edit]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.abEdit;
        const item = items.find(x => x.id === id);
        if (!item) return;
        showModal(`<h3>Question Bank एडिट करें</h3>
          <div class="grid-2">
            <div class="field"><label>अध्याय/खंड</label><input id="abeCat" class="input" value="${esc(item.cat || "")}" /></div>
            <div class="field"><label>वर्ष</label><input id="abeYr" class="input" value="${esc(item.year || "")}" /></div>
          </div>
          <div class="field"><label>प्रश्न</label><textarea id="abeQ" class="textarea">${esc(item.q)}</textarea></div>
          <div class="field"><label>उत्तर / हल</label><textarea id="abeA" class="textarea" style="min-height:140px;">${esc(item.a)}</textarea></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द</button>
            <button class="btn btn-primary btn-sm" id="abeSave">अपडेट करें</button>
          </div>`);
        document.getElementById("abeSave").onclick = async () => {
          state.bankOverrides.edited[id] = {
            cat: document.getElementById("abeCat").value.trim(),
            year: document.getElementById("abeYr").value.trim(),
            q: document.getElementById("abeQ").value.trim(),
            a: document.getElementById("abeA").value.trim()
          };
          await saveOv(); closeModal(); renderAdminBank(el); toast("प्रश्न अपडेट हो गया! ✅");
        };
      };
    });

    el.querySelectorAll("[data-ab-del]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह प्रश्न छात्रों से छिपाकर डिलीट करें?")) return;
        state.bankOverrides.deleted[btn.dataset.abDel] = true;
        await saveOv(); renderAdminBank(el); toast("प्रश्न डिलीट हो गया!");
      };
    });
    el.querySelectorAll("[data-ab-restore]").forEach(btn => {
      btn.onclick = async () => {
        delete state.bankOverrides.deleted[btn.dataset.abRestore];
        await saveOv(); renderAdminBank(el); toast("प्रश्न रीस्टोर हो गया!");
      };
    });
  }

  function downloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/javascript;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  }

  function renderAdminExport(el) {
    el.innerHTML = `
      <div class="panel-card">
        <h3>फ़ाइलें डाउनलोड करें (GitHub Pages में बदलने हेतु)</h3>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:12px;">सभी नए जोड़े गए प्रश्न, कस्टम सेक्शन और Question Bank एडिट/डिलीट मर्ज करके डाउनलोड करें:</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button class="btn btn-primary" id="dlQuizJsBtn">⬇ questions-data.js डाउनलोड</button>
          <button class="btn btn-dark" id="dlBankJsBtn">⬇ bank.js डाउनलोड</button>
        </div>
      </div>
      <div class="panel-card">
        <h3>एडमिन पासवर्ड बदलें (SHA-256)</h3>
        <div class="field"><label>नया पासवर्ड</label><input id="newAdminPwd" class="input" type="text" placeholder="नया पासवर्ड लिखें..." /></div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary btn-sm" id="saveNewPwdBtn">इस डिवाइस पर बदलें</button>
          <button class="btn btn-outline btn-sm" id="genHashBtn">SHA-256 हैश बनाएँ (config.js हेतु)</button>
        </div>
        <div id="hashOut" style="margin-top:10px;font-family:monospace;font-size:0.78rem;word-break:break-all;color:var(--red-bright);"></div>
      </div>`;

    document.getElementById("dlQuizJsBtn").onclick = () => {
      const merged = JSON.parse(JSON.stringify(RAW_DATA));
      Object.keys(merged.sittings || {}).forEach(sub => {
        merged.sittings[sub].forEach(s => { s.questions = getMergedQuestions(s.id, s.questions); s.count = s.questions.length; });
      });
      (merged.mathChapters || []).forEach(c => { c.questions = getMergedQuestions(c.id, c.questions); c.count = c.questions.length; });
      (merged.vyakaran || []).forEach(v => { v.questions = getMergedQuestions(v.id, v.questions); v.count = v.questions.length; });
      merged.customSections = (state.customSections || []).map(cs => Object.assign({}, cs, { questions: getMergedQuestions(cs.id, cs.questions || []) }));
      downloadText("questions-data.js", "window.GYANALAYA_QUIZ_DATA = " + JSON.stringify(merged) + ";", "text/javascript;charset=utf-8");
      toast("questions-data.js डाउनलोड शुरू!");
    };

    document.getElementById("dlBankJsBtn").onclick = () => {
      const merged = { meta: RAW_BANK.meta || {}, subjects: {} };
      for (const s of getBankSubjects()) {
        const cleanItems = getMergedBankItems(s.id, false).map(x => {
          const c = Object.assign({}, x); delete c._edited; delete c._deleted; delete c._source; return c;
        });
        merged.subjects[s.id] = { id: s.id, label: s.label, count: cleanItems.length, items: cleanItems };
      }
      downloadText("bank.js", "window.GYANALAYA_BANK_DATA = " + JSON.stringify(merged) + ";", "text/javascript;charset=utf-8");
      toast("bank.js डाउनलोड शुरू!");
    };

    document.getElementById("genHashBtn").onclick = async () => {
      const p = document.getElementById("newAdminPwd").value;
      if (!p) { toast("पासवर्ड लिखें"); return; }
      const h = await sha256Hex(p);
      document.getElementById("hashOut").textContent = "SHA-256: " + h;
    };
    document.getElementById("saveNewPwdBtn").onclick = async () => {
      const p = document.getElementById("newAdminPwd").value;
      if (p.length < 4) { toast("कम से कम 4 अक्षर का पासवर्ड रखें"); return; }
      const h = await sha256Hex(p);
      lsSet(LS.adminHash, h);
      document.getElementById("hashOut").textContent = "Saved SHA-256: " + h;
      toast("एडमिन पासवर्ड अपडेट हो गया! 🔒");
    };
  }

  // ===== Login & Boot =====
  function showLogin() {
    document.getElementById("loginScreen").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
  }
  function showApp() {
    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("appShell").classList.remove("hidden");
    const tag = document.getElementById("topUserTag");
    if (tag && state.user) tag.textContent = `${state.user.name} • Class 10`;
    updateTickerUI();
    navigate("home");
  }

  function boot() {
    applyTheme(lsGet(LS.theme, "dark"));
    initFirebase();

    document.getElementById("loginThemeBtn").onclick = toggleTheme;
    document.getElementById("themeToggleBtn").onclick = toggleTheme;
    document.getElementById("shareAppBtn").onclick = shareApp;
    document.getElementById("adminOpenBtn").onclick = openAdminGate;
    document.getElementById("brandHomeBtn").onclick = () => navigate("home");

    document.querySelectorAll(".bnav-btn").forEach(btn => {
      btn.onclick = () => navigate(btn.dataset.nav);
    });

    document.getElementById("loginForm").addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("stuName").value.trim();
      const phone = document.getElementById("stuPhone").value.trim();
      const err = document.getElementById("loginErr");
      if (name.length < 2) { err.textContent = "कृपया सही नाम लिखें (कम से कम 2 अक्षर)।"; return; }
      if (!/^[0-9]{10}$/.test(phone)) { err.textContent = "कृपया 10 अंकों का सही मोबाइल नंबर डालें।"; return; }
      err.textContent = "";
      state.user = { name, phone, classLevel: "Class 10", loginAt: Date.now() };
      lsSet(LS.user, state.user);
      if (fbConnected && fbDb) {
        fbDb.ref("quizbybhaiya/students/" + phone).set(state.user).catch(() => {});
      }
      showApp();
    });

    // Restrict phone input to digits only
    document.getElementById("stuPhone").addEventListener("input", e => {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10);
    });

    if (state.user && state.user.name && /^[0-9]{10}$/.test(state.user.phone || "")) {
      showApp();
    } else {
      showLogin();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
