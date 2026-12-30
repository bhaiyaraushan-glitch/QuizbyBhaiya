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
    questionOverrides: "qbb_question_overrides",
    bankOverrides: "qbb_bank_overrides",
    adminHash: "qbb_admin_hash",
    activeTest: "qbb_active_test"
  };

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
    adminObjSetId: "mp2027_math",
    adminObjQuery: "",
    adminObjFilter: "all", // all | edited | deleted
    activeClassId: "class10",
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
    customQuestions: lsGet(LS.customQuestions, {}), // targetSetId -> [ {q, o:[...], a} ]
    questionOverrides: lsGet(LS.questionOverrides, { edited: {}, deleted: {} }),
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
      bind("settings", val => {
        state.settings = Object.assign({}, state.settings, val);
        lsSet(LS.settings, state.settings);
        applyHomeDesign();
        updateTickerUI();
        if (state.view === "home") renderView();
      });
      bind("ticker", val => { state.ticker = String(val); lsSet(LS.ticker, state.ticker); updateTickerUI(); });
      bind("notice", val => { state.notice = String(val); lsSet(LS.notice, state.notice); if (state.view === "home") renderView(); });
      bind("homeBanner", val => { state.homeBanner = val; lsSet(LS.homeBanner, val); if (state.view === "home") renderView(); });
      bind("testAd", val => { state.testAd = val; lsSet(LS.testAd, val); });
      bind("hiddenSections", val => { state.hiddenSections = val || {}; lsSet(LS.hiddenSections, state.hiddenSections); if (state.view === "home") renderView(); });
      bind("customSections", val => { state.customSections = Array.isArray(val) ? val : Object.values(val || {}); lsSet(LS.customSections, state.customSections); if (state.view === "home") renderView(); });
      bind("customQuestions", val => { state.customQuestions = val || {}; lsSet(LS.customQuestions, state.customQuestions); });
      bind("questionOverrides", val => {
        state.questionOverrides = {
          edited: (val && val.edited) || {},
          deleted: (val && val.deleted) || {}
        };
        lsSet(LS.questionOverrides, state.questionOverrides);
      });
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
    if (!fbConnected || !fbDb) {
      return Promise.resolve({ ok: false, mode: "local", error: "Firebase कनेक्ट नहीं है" });
    }
    if (!fbAdminUser) {
      return Promise.resolve({ ok: false, mode: "auth", error: "Firebase Admin Email लॉग-इन नहीं है" });
    }
    return fbDb.ref("quizbybhaiya/" + path).set(data)
      .then(() => ({ ok: true, mode: "firebase", error: "" }))
      .catch(err => ({ ok: false, mode: "error", error: (err && err.message) || String(err) }));
  }

  function reportSave(res, label) {
    if (res && res.ok && res.mode === "firebase") {
      toast(`☁️ ${label} सभी छात्रों के लिए लाइव सेव हो गया!`, 3200);
    } else if (res && res.mode === "auth") {
      toast(`⚠️ ${label} सिर्फ़ आपके फ़ोन में सेव हुआ — सभी के लिए Admin Email लॉग-इन करें`, 4200);
    } else if (res && res.mode === "error") {
      toast(`❌ Firebase सेव विफल (${res.error}) — सिर्फ़ लोकल सेव हुआ`, 4500);
    } else {
      toast(`⚠️ ${label} अभी सिर्फ़ आपके फ़ोन में सेव है — सभी को दिखाने के लिए Firebase कनेक्ट और लॉग-इन करें`, 4200);
    }
  }

  function syncStatusBannerHtml() {
    if (!fbConnected) {
      return `<div class="sync-banner local">
        <span>⚠️ यह बदलाव अभी सिर्फ़ आपके फ़ोन में सेव है — सभी को दिखाने के लिए Firebase कनेक्ट और लॉग-इन करें</span>
        <button class="btn btn-primary btn-sm" data-goto-fb="1">सेटअप गाइड देखें</button>
      </div>`;
    }
    if (!fbAdminUser) {
      return `<div class="sync-banner auth">
        <span>🟡 Firebase कनेक्ट है, लेकिन Admin Email/Password से लॉग-इन नहीं है — अभी बदलाव सभी छात्रों को नहीं दिखेंगे।</span>
        <button class="btn btn-primary btn-sm" data-goto-fb="1">अभी लॉग-इन करें</button>
      </div>`;
    }
    return `<div class="sync-banner live">
      <span>🟢 लाइव सिंक चालू है — हर बदलाव सभी छात्रों के मोबाइल में तुरंत दिखेगा (${esc(fbAdminUser.email)})</span>
    </div>`;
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

  function getClasses() {
    const base = [{ id: "class10", name: "Class 10", icon: "🎓", isDefault: true }];
    const extra = state.settings && Array.isArray(state.settings.classes) ? state.settings.classes : [];
    const seen = new Set(["class10"]);
    const out = base.slice();
    for (const c of extra) {
      if (c && c.id && c.name && !seen.has(c.id)) {
        seen.add(c.id);
        out.push({ id: String(c.id), name: String(c.name), icon: c.icon || "📚", isDefault: false });
      }
    }
    return out;
  }

  function getHomeDesign() {
    const d = (state.settings && state.settings.homeDesign) || {};
    return {
      showTicker: d.showTicker !== false,
      showNotice: d.showNotice !== false,
      showBanner: d.showBanner !== false,
      showQuick: d.showQuick !== false,
      showFooter: d.showFooter !== false,
      layout: d.layout === "list" ? "list" : "grid",
      accent: d.accent || "default",
      heroTitle: d.heroTitle || "ज्ञानालय • Class 10 Mission Board",
      heroSubtitle: d.heroSubtitle || "by Raushan Bhaiya • रोज़ाना टेस्ट दें और अपनी तैयारी पक्की करें"
    };
  }

  function applyHomeDesign() {
    const hd = getHomeDesign();
    if (hd.accent && hd.accent !== "default") document.documentElement.setAttribute("data-accent", hd.accent);
    else document.documentElement.removeAttribute("data-accent");
    const tb = document.getElementById("tickerBar");
    if (tb) tb.classList.toggle("hidden", !hd.showTicker);
  }

  function getMergedQuestions(setId, baseArr, includeDeleted = false) {
    const edited = (state.questionOverrides && state.questionOverrides.edited) || {};
    const deleted = (state.questionOverrides && state.questionOverrides.deleted) || {};
    const added = Array.isArray(state.customQuestions[setId]) ? state.customQuestions[setId] : [];
    const out = [];

    (baseArr || []).forEach((q, idx) => {
      const qKey = `${setId}__${idx}`;
      const isDel = !!deleted[qKey];
      if (isDel && !includeDeleted) return;
      const ov = edited[qKey];
      const item = ov
        ? { q: ov.q, o: (ov.o || q.o || ["","","",""]).slice(0, 4), a: Number(ov.a), exp: "" }
        : { q: q.q, o: (q.o || ["","","",""]).slice(0, 4), a: Number(q.a), exp: "" };
      if (includeDeleted) {
        item._qKey = qKey;
        item._source = "base";
        item._edited = !!ov;
        item._deleted = isDel;
        item._num = idx + 1;
      }
      out.push(item);
    });

    added.forEach((q, cIdx) => {
      const qKey = `${setId}__c${cIdx}`;
      const isDel = !!deleted[qKey];
      if (isDel && !includeDeleted) return;
      const ov = edited[qKey];
      const item = ov
        ? { q: ov.q, o: (ov.o || q.o || ["","","",""]).slice(0, 4), a: Number(ov.a), exp: "" }
        : { q: q.q, o: (q.o || ["","","",""]).slice(0, 4), a: Number(q.a), exp: "" };
      if (includeDeleted) {
        item._qKey = qKey;
        item._source = "added";
        item._edited = !!ov;
        item._deleted = isDel;
        item._num = (baseArr ? baseArr.length : 0) + cIdx + 1;
      }
      out.push(item);
    });

    return out;
  }

  function getRawSetBase(setId) {
    for (const sub of Object.keys(RAW_DATA.sittings || {})) {
      const found = (RAW_DATA.sittings[sub] || []).find(s => s.id === setId);
      if (found) return { id: found.id, title: found.title, base: found.questions || [] };
    }
    const mc = (RAW_DATA.mathChapters || []).find(c => c.id === setId);
    if (mc) return { id: mc.id, title: mc.title, base: mc.questions || [] };
    const vy = (RAW_DATA.vyakaran || []).find(c => c.id === setId);
    if (vy) return { id: vy.id, title: vy.title, base: vy.questions || [] };
    const mp = (RAW_DATA.modelPapers2027 || []).find(c => c.id === setId);
    if (mp) return { id: mp.id, title: mp.title, base: mp.questions || [] };
    const cs = (state.customSections || []).find(c => c.id === setId);
    if (cs) return { id: cs.id, title: cs.title, base: cs.questions || [] };
    return { id: setId, title: setId, base: [] };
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
    // Check Model Paper 2027
    const mp = (RAW_DATA.modelPapers2027 || []).find(c => c.id === setId);
    if (mp) return { id: mp.id, subject: "मॉडल सेट 2027", title: mp.title, subtitle: mp.subtitle, questions: getMergedQuestions(mp.id, mp.questions) };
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
    for (const mp of (RAW_DATA.modelPapers2027 || [])) list.push({ id: mp.id, label: "मॉडल सेट 2027: " + mp.title });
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
    for (const mp of (RAW_DATA.modelPapers2027 || [])) pushAll(mp.id, "मॉडल सेट 2027: " + mp.title, mp.id, mp.questions);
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
    const hd = getHomeDesign();
    const classes = getClasses();
    if (!classes.some(c => c.id === state.activeClassId)) state.activeClassId = "class10";
    const isClass10 = state.activeClassId === "class10";
    const gridCls = hd.layout === "list" ? "card-grid list-mode" : "card-grid";

    const bannerLink = safeUrl(state.homeBanner && state.homeBanner.link) || "#";
    const bannerImg = safeUrl(state.homeBanner && state.homeBanner.img);
    const bannerCap = (state.homeBanner && state.homeBanner.caption) || "";

    let html = "";

    // Class Switcher (only shown if Admin added other classes!)
    if (classes.length > 1) {
      html += `<div class="class-switcher">`;
      for (const c of classes) {
        html += `<button class="class-pill ${c.id === state.activeClassId ? "active" : ""}" data-switch-class="${esc(c.id)}">${esc(c.icon || "🎓")} ${esc(c.name)}</button>`;
      }
      html += `</div>`;
    }

    // Notice Bar
    if (hd.showNotice && state.notice && state.notice.trim()) {
      html += `<div class="notice-bar"><strong>📢 नोटिस:</strong><span>${esc(state.notice)}</span></div>`;
    }

    // Home Banner
    if (hd.showBanner) {
      if (bannerImg) {
        html += `<a class="home-banner" href="${esc(bannerLink)}" ${bannerLink !== "#" ? 'target="_blank" rel="noopener"' : ""}>
          <img src="${esc(bannerImg)}" alt="ज्ञानालय बैनर" />
          ${bannerCap ? `<div class="home-banner-cap">${esc(bannerCap)}</div>` : ""}
        </a>`;
      } else {
        html += `<a class="home-banner" href="${esc(bannerLink)}" ${bannerLink !== "#" ? 'target="_blank" rel="noopener"' : ""}>
          <div class="home-banner-fallback">
            <div>
              <h2>${esc(hd.heroTitle)}</h2>
              <p>${esc(hd.heroSubtitle)}</p>
            </div>
            <span class="btn btn-dark btn-sm">▶ Join</span>
          </div>
        </a>`;
      }
    }

    // Quick Actions
    if (hd.showQuick) {
      html += `<div class="quick-grid">
        <div class="quick-card" data-action="dailyQuiz"><span class="q-ico">⚡</span><span class="q-lbl">आज का क्विज़</span></div>
        <div class="quick-card" data-nav="search"><span class="q-ico">🔍</span><span class="q-lbl">प्रश्न खोज</span></div>
        <div class="quick-card" data-nav="bookmarks"><span class="q-ico">🔖</span><span class="q-lbl">बुकमार्क (${state.bookmarks.length})</span></div>
        <div class="quick-card" data-nav="history"><span class="q-ico">📊</span><span class="q-lbl">रिज़ल्ट इतिहास</span></div>
      </div>`;
    }

    if (isClass10) {
      // 0) मॉडल सेट 2027 (अलग सेक्शन — Home पर!)
      if (!h["sec_model2027"] && Array.isArray(RAW_DATA.modelPapers2027) && RAW_DATA.modelPapers2027.length > 0) {
        const mps = RAW_DATA.modelPapers2027.filter(m => !h[m.id]);
        if (mps.length > 0) {
          html += `<div class="sec-head"><h2>मॉडल सेट 2027 (Model Paper 2027)</h2><span class="sec-count">${mps.length} विषय</span></div>`;
          html += `<div class="${gridCls}">`;
          for (const mp of mps) {
            const cnt = getMergedQuestions(mp.id, mp.questions).length;
            html += `<div class="cat-card" data-start-set="${esc(mp.id)}">
              <div class="cat-ico">${esc(mp.icon || "★")}</div>
              <div class="cat-body"><div class="cat-title">${esc(mp.title)}</div><div class="cat-sub">${esc(mp.subtitle || "मॉडल सेट 2027")}</div></div>
              <div class="cat-meta">${cnt} प्रश्न →</div>
            </div>`;
          }
          html += `</div>`;
        }
      }

      // 1) विषयवार सिटींग सेट (NO "2020–2026" in card subtitles!)
      if (!h["sec_sittings"]) {
        const subs = getSittingSubjects().filter(s => !h["sub_" + s.id]);
        html += `<div class="sec-head"><h2>विषयवार सिटींग सेट</h2><span class="sec-count">${subs.length} विषय</span></div>`;
        html += `<div class="${gridCls}">`;
        for (const s of subs) {
          const sets = (RAW_DATA.sittings && RAW_DATA.sittings[s.id]) || [];
          const totalQ = sets.reduce((sum, st) => sum + getMergedQuestions(st.id, st.questions).length, 0);
          html += `<div class="cat-card" data-open-subject="${esc(s.id)}">
            <div class="cat-ico">${esc(s.icon || "📚")}</div>
            <div class="cat-body"><div class="cat-title">${esc(s.label)}</div><div class="cat-sub">${esc(s.en)} • प्रथम एवं द्वितीय पाली</div></div>
            <div class="cat-meta">${sets.length} सेट • ${totalQ} प्रश्न →</div>
          </div>`;
        }
        html += `</div>`;
      }

      // 2) MATH 10TH NCERT OBJECTIVE (14 अध्याय)
      if (!h["sec_math_ncert"]) {
        const chs = (RAW_DATA.mathChapters || []).filter(c => !h[c.id]);
        html += `<div class="sec-head"><h2>MATH 10TH NCERT OBJECTIVE</h2><span class="sec-count">${chs.length} अध्याय</span></div>`;
        html += `<div class="${gridCls}">`;
        for (const c of chs) {
          const cnt = getMergedQuestions(c.id, c.questions).length;
          html += `<div class="cat-card" data-start-set="${esc(c.id)}">
            <div class="cat-ico">${esc(c.num)}</div>
            <div class="cat-body"><div class="cat-title">${esc(c.title)}</div><div class="cat-sub">${esc(c.subtitle || "NCERT Objective")}</div></div>
            <div class="cat-meta">${cnt} प्रश्न →</div>
          </div>`;
        }
        html += `</div>`;
      }

      // 3) हिंदी व्याकरण (9 टॉपिक)
      if (!h["sec_vyakaran"]) {
        const topics = (RAW_DATA.vyakaran || []).filter(t => !h[t.id]);
        html += `<div class="sec-head"><h2>हिंदी व्याकरण</h2><span class="sec-count">${topics.length} टॉपिक</span></div>`;
        html += `<div class="${gridCls}">`;
        for (const t of topics) {
          const cnt = getMergedQuestions(t.id, t.questions).length;
          html += `<div class="cat-card" data-start-set="${esc(t.id)}">
            <div class="cat-ico">अ</div>
            <div class="cat-body"><div class="cat-title">${esc(t.title)}</div><div class="cat-sub">${esc(t.subtitle || "व्याकरण अभ्यास")}</div></div>
            <div class="cat-meta">${cnt} प्रश्न →</div>
          </div>`;
        }
        html += `</div>`;
      }

      // 4) Question Bank (Subjective)
      if (!h["sec_bank"]) {
        const bSubs = getBankSubjects().filter(s => !h["bank_" + s.id]);
        html += `<div class="sec-head"><h2>Question Bank (Subjective)</h2><span class="sec-count">${bSubs.length} विषय</span></div>`;
        html += `<div class="${gridCls}">`;
        for (const s of bSubs) {
          const cnt = getMergedBankItems(s.id).length;
          html += `<div class="cat-card" data-open-bank="${esc(s.id)}">
            <div class="cat-ico">📘</div>
            <div class="cat-body"><div class="cat-title">${esc(s.label)}</div><div class="cat-sub">लघु एवं दीर्घ उत्तरीय प्रश्न</div></div>
            <div class="cat-meta">${cnt} प्रश्न-उत्तर →</div>
          </div>`;
        }
        html += `</div>`;
      }
    }

    // 5) Custom Sections for active Class (created by Admin!)
    const activeClassObj = classes.find(c => c.id === state.activeClassId) || classes[0];
    const visibleCustom = (state.customSections || []).filter(cs => {
      if (h[cs.id]) return false;
      const cid = cs.classId || "class10";
      return cid === state.activeClassId;
    });
    if (visibleCustom.length > 0) {
      html += `<div class="sec-head"><h2>${isClass10 ? "विशेष अभ्यास सेट" : esc(activeClassObj.name) + " — अभ्यास सेट"}</h2><span class="sec-count">${visibleCustom.length}</span></div>`;
      html += `<div class="${gridCls}">`;
      for (const cs of visibleCustom) {
        const cnt = getMergedQuestions(cs.id, cs.questions || []).length;
        html += `<div class="cat-card" data-start-set="${esc(cs.id)}">
          <div class="cat-ico">${esc(cs.icon || "★")}</div>
          <div class="cat-body"><div class="cat-title">${esc(cs.title)}</div><div class="cat-sub">${esc(cs.subtitle || "विशेष क्विज़ सेट")}</div></div>
          <div class="cat-meta">${cnt} प्रश्न →</div>
        </div>`;
      }
      html += `</div>`;
    } else if (!isClass10) {
      html += `<div class="panel-card" style="text-align:center;margin-top:14px;">
        <p style="color:var(--text-muted);font-size:0.9rem;">${esc(activeClassObj.name)} में अभी कोई सेक्शन/प्रश्न नहीं जोड़ा गया है।<br/>एडमिन पैनल → <strong>वर्ग व सेक्शन</strong> से इस वर्ग के सेट जोड़ें।</p>
      </div>`;
    }

    if (hd.showFooter) {
      html += `<div class="footer-info">
        <strong>ज्ञानालय</strong> • QuizbyBhaiya (by Raushan Bhaiya)<br/>
        <a href="https://instagram.com/bhaiya_raushan" target="_blank" rel="noopener">Instagram: @bhaiya_raushan</a> •
        <a href="https://youtube.com/@MidnightStudyy" target="_blank" rel="noopener">YouTube: @MidnightStudyy</a>
      </div>`;
    }

    root.innerHTML = html;
    bindHomeEvents(root);
  }

  function bindHomeEvents(root) {
    root.querySelectorAll("[data-switch-class]").forEach(el => {
      el.addEventListener("click", () => {
        state.activeClassId = el.dataset.switchClass;
        renderHome(root);
      });
    });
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

  function saveActiveTest() {
    if (!state.test || state.test.finished) { clearActiveTest(); return; }
    const t = state.test;
    lsSet(LS.activeTest, {
      subject: t.subject,
      sitting: t.sitting,
      questions: t.questions,
      idx: t.idx,
      answers: t.answers,
      totalSec: t.totalSec,
      endsAt: t.endsAt,
      startedAt: t.startedAt
    });
  }

  function clearActiveTest() {
    try { localStorage.removeItem(LS.activeTest); } catch (_) {}
  }

  function attachTestTimer() {
    if (state.test && state.test.timerId) clearInterval(state.test.timerId);
    state.test.timerId = setInterval(() => {
      if (!state.test || state.test.finished) return;
      state.test.leftSec = Math.max(0, Math.ceil((state.test.endsAt - Date.now()) / 1000));
      const tEl = document.getElementById("testTimer");
      if (tEl) {
        const m = Math.floor(state.test.leftSec / 60);
        const s = state.test.leftSec % 60;
        tEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
        tEl.classList.toggle("low", state.test.leftSec <= 60);
      }
      if (state.test.leftSec <= 0) finishTest();
    }, 1000);
  }

  function resumeActiveTestIfAny() {
    const saved = lsGet(LS.activeTest, null);
    if (!saved || !Array.isArray(saved.questions) || !saved.questions.length) return false;
    const leftSec = Math.max(0, Math.ceil(((saved.endsAt || 0) - Date.now()) / 1000));
    state.test = {
      subject: saved.subject || "Quiz",
      sitting: saved.sitting || "",
      questions: saved.questions,
      idx: Math.min(Math.max(0, Number(saved.idx) || 0), saved.questions.length - 1),
      answers: saved.answers || {},
      totalSec: saved.totalSec || 2700,
      endsAt: saved.endsAt || (Date.now() + leftSec * 1000),
      leftSec,
      startedAt: saved.startedAt || Date.now(),
      finished: false,
      timerId: null
    };
    const ov = document.getElementById("testOverlay");
    ov.classList.remove("hidden");
    if (leftSec <= 0) {
      finishTest();
    } else {
      renderTestQuestion();
      attachTestTimer();
      toast("पिछला टेस्ट वहीं से जारी किया गया!", 2600);
    }
    return true;
  }

  function startCustomTest(subjectTitle, sittingLabel, rawQs) {
    // Filter valid questions and clone (NO explanations for Objective!)
    let qs = rawQs.map(q => ({
      q: q.q,
      o: (q.o || ["","","",""]).slice(0, 4),
      a: Number(q.a),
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
    const now = Date.now();
    state.test = {
      subject: subjectTitle,
      sitting: sittingLabel,
      questions: qs,
      idx: 0,
      answers: {},
      totalSec: mins * 60,
      endsAt: now + mins * 60 * 1000,
      leftSec: mins * 60,
      startedAt: now,
      finished: false,
      timerId: null
    };
    saveActiveTest();

    const ov = document.getElementById("testOverlay");
    ov.classList.remove("hidden");
    renderTestQuestion();
    attachTestTimer();
  }

  function closeTest() {
    if (state.test && state.test.timerId) clearInterval(state.test.timerId);
    state.test = null;
    clearActiveTest();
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
      state.bookmarks.unshift({ q: qObj.q, o: qObj.o, a: qObj.a, source: qObj.source });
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
          : `<div class="ad-fallback-txt">🎓<br/>${esc(adLbl)}<span class="ad-handle">@bhaiya_raushan</span></div>`}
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
        : (isRight ? "✅ सही उत्तर!" : `❌ गलत उत्तर! सही उत्तर: (${OPT_LETTERS[q.a]}) ${q.o[q.a]}`);
      expHtml = `<div class="exp-box ${hasKey && !isRight ? "wrong-exp" : ""}"><strong>${esc(head)}</strong></div>`;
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
        saveActiveTest();
        renderTestQuestion();
      };
    });
    document.getElementById("bmToggleBtn").onclick = () => { toggleBookmark(q); renderTestQuestion(); };
    document.getElementById("prevQBtn").onclick = () => { if (t.idx > 0) { t.idx--; saveActiveTest(); renderTestQuestion(); } };
    document.getElementById("nextQBtn").onclick = () => {
      if (t.idx < t.questions.length - 1) { t.idx++; saveActiveTest(); renderTestQuestion(); }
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
      b.onclick = () => { t.idx = Number(b.dataset.jump); saveActiveTest(); closeModal(); renderTestQuestion(); };
    });
    document.getElementById("palSubmitBtn").onclick = () => { closeModal(); finishTest(); };
  }

  function finishTest() {
    const t = state.test;
    if (!t || t.finished) return;
    t.finished = true;
    clearActiveTest();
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
    showModal(`<h3>🔒 एडमिन लॉग-इन</h3>
      <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:12px;">कृपया अपना एडमिन पासवर्ड दर्ज करें।</p>
      <div class="field">
        <label>एडमिन पासवर्ड</label>
        <input id="adminPwdInp" class="input" type="password" placeholder="पासवर्ड डालें..." autocomplete="current-password" />
      </div>
      <div id="adminPwdErr" class="login-err"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द करें</button>
        <button class="btn btn-primary btn-sm" id="adminLoginGo">खोलें →</button>
      </div>`);
    const go = async () => {
      const val = document.getElementById("adminPwdInp").value;
      if (!val) {
        document.getElementById("adminPwdErr").textContent = "कृपया पासवर्ड डालें।";
        return;
      }
      const hash = await sha256Hex(val);
      const savedHash = lsGet(LS.adminHash, null);
      const expected = String(savedHash || CFG.adminPasswordSha256 || "").trim().toLowerCase();

      if (expected && hash.toLowerCase() === expected) {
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
      { id: "objedit",     label: "✏️ Objective एडिट/डिलीट" },
      { id: "questions",   label: "➕ प्रश्न / अपलोड" },
      { id: "sections",    label: "🗂 वर्ग व सेक्शन" },
      { id: "design",      label: "🎨 होम पेज डिज़ाइन" },
      { id: "bank",        label: "📘 Q.Bank एडिट/डिलीट" },
      { id: "settings",    label: "⏱ टेस्ट सेटिंग्स" },
      { id: "ticker",      label: "📢 टिकर और नोटिस" },
      { id: "banners",     label: "🖼 बैनर व विज्ञापन" },
      { id: "leaderboard", label: "🏆 लीडरबोर्ड" },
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
    const tabWrap = document.createElement("div");
    content.innerHTML = syncStatusBannerHtml();
    content.appendChild(tabWrap);
    content.querySelectorAll("[data-goto-fb]").forEach(b => {
      b.onclick = () => { state.adminTab = "dashboard"; renderAdmin(); };
    });
    switch (state.adminTab) {
      case "dashboard":   renderAdminDashboard(tabWrap); break;
      case "objedit":     renderAdminObjectiveEdit(tabWrap); break;
      case "design":      renderAdminHomeDesign(tabWrap); break;
      case "settings":    renderAdminSettings(tabWrap); break;
      case "ticker":      renderAdminTicker(tabWrap); break;
      case "banners":     renderAdminBanners(tabWrap); break;
      case "leaderboard": renderAdminLeaderboard(tabWrap); break;
      case "questions":   renderAdminQuestions(tabWrap); break;
      case "sections":    renderAdminSections(tabWrap); break;
      case "bank":        renderAdminBank(tabWrap); break;
      case "export":      renderAdminExport(tabWrap); break;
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
          ? `<p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:10px;">सभी छात्रों के फ़ोन में बदलाव लाइव दिखाने के लिए ये 3 चरण पूरे करें:</p>
             <ol style="font-size:0.86rem;line-height:1.8;padding-left:18px;color:var(--text);">
               <li>Firebase Console में <strong>Realtime Database</strong> और <strong>Authentication → Email/Password</strong> चालू करें और अपना Admin Email जोड़ें।</li>
               <li><code>config.js</code> में अपनी <code>firebaseConfig</code> values, <code>adminEmail</code> भरें और <code>firebaseEnabled: true</code> करें।</li>
               <li><code>rules.json</code> में <code>YOUR_ADMIN_EMAIL@example.com</code> बदलकर Firebase <strong>Realtime Database → Rules</strong> में Publish करें।</li>
             </ol>`
          : (fbAdminUser
            ? `<p style="color:var(--green);font-weight:700;margin-bottom:10px;">✅ लॉग-इन: ${esc(fbAdminUser.email)} (सभी बदलाव लाइव सिंक होंगे)</p>
               <div style="display:flex;flex-wrap:wrap;gap:8px;">
                 <button class="btn btn-primary btn-sm" id="fbPushAllBtn">☁️ सभी लोकल बदलाव Firebase पर भेजें</button>
                 <button class="btn btn-danger btn-sm" id="fbLogoutBtn">Firebase लॉग-आउट</button>
               </div>`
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
        .then(() => { toast("🟢 Firebase Admin लॉग-इन सफल! अब हर बदलाव सभी को दिखेगा।", 3500); renderAdmin(); })
        .catch(err => toast("लॉग-इन त्रुटि: " + err.message));
    };
    const fbOut = document.getElementById("fbLogoutBtn");
    if (fbOut) fbOut.onclick = () => fbAuth.signOut().then(() => renderAdmin());
    const fbPush = document.getElementById("fbPushAllBtn");
    if (fbPush) fbPush.onclick = async () => {
      const lbObj = {};
      state.leaderboard.forEach((r, idx) => {
        const k = r._key || ("row_" + Date.now() + "_" + idx);
        const clean = Object.assign({}, r); delete clean._key;
        lbObj[k] = clean;
      });
      const r1 = await fbSave("settings", state.settings);
      await fbSave("ticker", state.ticker);
      await fbSave("notice", state.notice);
      await fbSave("homeBanner", state.homeBanner);
      await fbSave("testAd", state.testAd);
      await fbSave("hiddenSections", state.hiddenSections);
      await fbSave("customSections", state.customSections);
      await fbSave("customQuestions", state.customQuestions);
      await fbSave("questionOverrides", state.questionOverrides);
      await fbSave("bankOverrides", state.bankOverrides);
      if (state.leaderboard.length) await fbSave("leaderboard", lbObj);
      reportSave(r1, "सभी लोकल डेटा");
    };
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
      const res = await fbSave("settings", state.settings);
      reportSave(res, "टेस्ट सेटिंग्स");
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
      const r1 = await fbSave("ticker", state.ticker);
      const r2 = await fbSave("notice", state.notice);
      reportSave(r1.ok ? r2 : r1, "टिकर और नोटिस");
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
      const res = await fbSave("homeBanner", state.homeBanner);
      reportSave(res, "होम बैनर");
      renderAdminBanners(el);
    });
    document.getElementById("hbSaveBtn").onclick = async () => {
      state.homeBanner = Object.assign({}, state.homeBanner, { link: document.getElementById("hbLink").value.trim(), caption: document.getElementById("hbCap").value.trim() });
      lsSet(LS.homeBanner, state.homeBanner);
      const res = await fbSave("homeBanner", state.homeBanner);
      reportSave(res, "होम बैनर लिंक");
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
      const res = await fbSave("testAd", state.testAd);
      reportSave(res, "टेस्ट विज्ञापन");
      renderAdminBanners(el);
    });
    document.getElementById("taSaveBtn").onclick = async () => {
      state.testAd = Object.assign({}, state.testAd, { link: document.getElementById("taLink").value.trim(), label: document.getElementById("taLbl").value.trim() });
      lsSet(LS.testAd, state.testAd);
      const res = await fbSave("testAd", state.testAd);
      reportSave(res, "टेस्ट विज्ञापन लिंक");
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

    const syncLb = async (label = "लीडरबोर्ड") => {
      sortLeaderboard();
      lsSet(LS.leaderboard, state.leaderboard);
      let res = { ok: false, mode: fbConnected ? "auth" : "local", error: "" };
      if (fbConnected && fbDb) {
        const obj = {};
        state.leaderboard.forEach((r, idx) => {
          const k = r._key || ("row_" + Date.now() + "_" + idx);
          const clean = Object.assign({}, r); delete clean._key;
          obj[k] = clean;
        });
        res = await fbSave("leaderboard", obj);
      }
      reportSave(res, label);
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
        await syncLb(idx >= 0 ? "लीडरबोर्ड एडिट" : "नई लीडरबोर्ड एंट्री");
      };
    };

    document.getElementById("lbAddBtn").onclick = () => openLbForm(-1);
    el.querySelectorAll("[data-lb-edit]").forEach(b => b.onclick = () => openLbForm(Number(b.dataset.lbEdit)));
    el.querySelectorAll("[data-lb-del]").forEach(b => b.onclick = async () => {
      if (!confirm("यह एंट्री डिलीट करें?")) return;
      state.leaderboard.splice(Number(b.dataset.lbDel), 1);
      await syncLb("लीडरबोर्ड डिलीट");
    });
    document.getElementById("lbResetBtn").onclick = async () => {
      if (!confirm("पूरा लीडरबोर्ड साफ़ कर दें?")) return;
      state.leaderboard = [];
      lsSet(LS.leaderboard, []);
      const res = await fbSave("leaderboard", null);
      reportSave(res, "लीडरबोर्ड रीसेट");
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

  function renderAdminObjectiveEdit(el) {
    const targets = getAllSetTargets();
    if (!targets.some(t => t.id === state.adminObjSetId) && targets.length) {
      state.adminObjSetId = targets[0].id;
    }
    const rawInfo = getRawSetBase(state.adminObjSetId);
    const items = getMergedQuestions(state.adminObjSetId, rawInfo.base, true);
    const q = state.adminObjQuery.trim().toLowerCase();
    const filtered = items.filter(it => {
      if (state.adminObjFilter === "edited" && !it._edited) return false;
      if (state.adminObjFilter === "deleted" && !it._deleted) return false;
      if (q && !(String(it.q).toLowerCase().includes(q) || (it.o || []).some(o => String(o).toLowerCase().includes(q)) || String(it._num) === q)) return false;
      return true;
    }).slice(0, 80);

    const editedCnt = items.filter(x => x._edited).length;
    const delCnt = items.filter(x => x._deleted).length;

    el.innerHTML = `<div class="panel-card">
      <h3>✏️ Objective प्रश्न एडिट / डिलीट (${items.length} प्रश्न)</h3>
      <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">किसी भी सेट के गलत प्रश्न, चारों विकल्प या सही उत्तर को तुरंत सुधारें। हर बदलाव Firebase से सभी छात्रों के फ़ोन में तुरंत अपडेट होगा।</p>
      <div class="grid-2" style="margin-bottom:10px;">
        <select id="aoSetSel" class="select">${targets.map(t => `<option value="${esc(t.id)}" ${t.id === state.adminObjSetId ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select>
        <input id="aoSearch" class="input" placeholder="प्रश्न नंबर या शब्द खोजें..." value="${esc(state.adminObjQuery)}" />
      </div>
      <div class="filter-pills">
        <button class="fpill ${state.adminObjFilter === "all" ? "active" : ""}" data-aof="all">सभी (${items.length})</button>
        <button class="fpill ${state.adminObjFilter === "edited" ? "active" : ""}" data-aof="edited">एडिटेड (${editedCnt})</button>
        <button class="fpill ${state.adminObjFilter === "deleted" ? "active" : ""}" data-aof="deleted">डिलीटेड (${delCnt})</button>
      </div>
      ${filtered.map(it => {
        const hasKey = it.a >= 0 && it.a <= 3;
        const ansTxt = hasKey ? `(${OPT_LETTERS[it.a]}) ${it.o[it.a] || ""}` : "उत्तर-कुंजी सेट नहीं";
        return `<div class="bank-card" style="${it._deleted ? "opacity:0.52;border-style:dashed;" : ""}">
          <div class="bank-card-meta">
            <span class="tag">#${it._num}</span>
            <span class="tag tag-gray">${it._source === "base" ? "पुराना प्रश्न" : "नया जोड़ा हुआ"}</span>
            ${it._edited ? `<span class="tag">एडिटेड</span>` : ""}
            ${it._deleted ? `<span class="tag" style="background:#7f1d1d;color:#fff;">डिलीटेड</span>` : ""}
          </div>
          <div class="bank-q">${esc(it.q)}</div>
          <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:4px;">
            ${(it.o || []).map((opt, oi) => `<span style="margin-right:10px;${oi === it.a ? "color:var(--green);font-weight:700;" : ""}"><strong>(${OPT_LETTERS[oi]})</strong> ${esc(opt)}</span>`).join("")}
          </div>
          <div style="font-size:0.82rem;font-weight:700;color:${hasKey ? "var(--green)" : "var(--amber)"};margin-bottom:8px;">सही उत्तर: ${esc(ansTxt)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" data-ao-edit="${esc(it._qKey)}">✏️ एडिट / उत्तर बदलें</button>
            ${it._deleted
              ? `<button class="btn btn-success btn-sm" data-ao-restore="${esc(it._qKey)}">↩ रीस्टोर</button>`
              : `<button class="btn btn-danger btn-sm" data-ao-del="${esc(it._qKey)}">🗑 डिलीट</button>`}
            ${it._edited ? `<button class="btn btn-dark btn-sm" data-ao-reset="${esc(it._qKey)}">मूल रूप लाएँ</button>` : ""}
          </div>
        </div>`;
      }).join("") || `<p style="color:var(--text-muted);">इस फ़िल्टर में कोई प्रश्न नहीं मिला।</p>`}
    </div>`;

    const saveQOv = async (label = "Objective प्रश्न") => {
      lsSet(LS.questionOverrides, state.questionOverrides);
      const res = await fbSave("questionOverrides", state.questionOverrides);
      reportSave(res, label);
    };

    document.getElementById("aoSetSel").onchange = e => {
      state.adminObjSetId = e.target.value; state.adminObjQuery = ""; state.adminObjFilter = "all"; renderAdminObjectiveEdit(el);
    };
    document.getElementById("aoSearch").addEventListener("input", e => {
      state.adminObjQuery = e.target.value; renderAdminObjectiveEdit(el);
    });
    el.querySelectorAll("[data-aof]").forEach(b => {
      b.onclick = () => { state.adminObjFilter = b.dataset.aof; renderAdminObjectiveEdit(el); };
    });

    el.querySelectorAll("[data-ao-edit]").forEach(btn => {
      btn.onclick = () => {
        const key = btn.dataset.aoEdit;
        const item = items.find(x => x._qKey === key);
        if (!item) return;
        const curAns = (item.a >= 0 && item.a <= 3) ? item.a : 0;
        showModal(`<h3>✏️ Objective प्रश्न सुधारें (#${item._num})</h3>
          <div class="field"><label>प्रश्न</label><textarea id="aoeQ" class="textarea">${esc(item.q)}</textarea></div>
          <div class="grid-2">
            <div class="field"><label>विकल्प A</label><input id="aoeA" class="input" value="${esc((item.o && item.o[0]) || "")}" /></div>
            <div class="field"><label>विकल्प B</label><input id="aoeB" class="input" value="${esc((item.o && item.o[1]) || "")}" /></div>
            <div class="field"><label>विकल्प C</label><input id="aoeC" class="input" value="${esc((item.o && item.o[2]) || "")}" /></div>
            <div class="field"><label>विकल्प D</label><input id="aoeD" class="input" value="${esc((item.o && item.o[3]) || "")}" /></div>
          </div>
          <div class="field"><label>सही विकल्प चुनें</label>
            <select id="aoeAns" class="select">
              <option value="0" ${curAns === 0 ? "selected" : ""}>(A) ${esc((item.o && item.o[0]) || "")}</option>
              <option value="1" ${curAns === 1 ? "selected" : ""}>(B) ${esc((item.o && item.o[1]) || "")}</option>
              <option value="2" ${curAns === 2 ? "selected" : ""}>(C) ${esc((item.o && item.o[2]) || "")}</option>
              <option value="3" ${curAns === 3 ? "selected" : ""}>(D) ${esc((item.o && item.o[3]) || "")}</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button class="btn btn-outline btn-sm" id="closeModalBtn">रद्द</button>
            <button class="btn btn-primary btn-sm" id="aoeSave">अपडेट करें</button>
          </div>`);
        document.getElementById("aoeSave").onclick = async () => {
          const qTxt = document.getElementById("aoeQ").value.trim();
          const opts = ["aoeA","aoeB","aoeC","aoeD"].map(id => document.getElementById(id).value.trim());
          if (!qTxt) { toast("प्रश्न खाली नहीं हो सकता!"); return; }
          if (!state.questionOverrides.edited) state.questionOverrides.edited = {};
          state.questionOverrides.edited[key] = {
            q: qTxt, o: opts, a: Number(document.getElementById("aoeAns").value)
          };
          await saveQOv("Objective प्रश्न सुधार");
          closeModal();
          renderAdminObjectiveEdit(el);
        };
      };
    });

    el.querySelectorAll("[data-ao-del]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह प्रश्न छात्रों से हटाकर डिलीट करें?")) return;
        if (!state.questionOverrides.deleted) state.questionOverrides.deleted = {};
        state.questionOverrides.deleted[btn.dataset.aoDel] = true;
        await saveQOv("Objective प्रश्न डिलीट");
        renderAdminObjectiveEdit(el);
      };
    });
    el.querySelectorAll("[data-ao-restore]").forEach(btn => {
      btn.onclick = async () => {
        if (state.questionOverrides.deleted) delete state.questionOverrides.deleted[btn.dataset.aoRestore];
        await saveQOv("Objective प्रश्न रीस्टोर");
        renderAdminObjectiveEdit(el);
      };
    });
    el.querySelectorAll("[data-ao-reset]").forEach(btn => {
      btn.onclick = async () => {
        if (state.questionOverrides.edited) delete state.questionOverrides.edited[btn.dataset.aoReset];
        await saveQOv("मूल प्रश्न वापस");
        renderAdminObjectiveEdit(el);
      };
    });
  }

  function renderAdminHomeDesign(el) {
    const hd = getHomeDesign();
    el.innerHTML = `<div class="panel-card">
      <h3>🎨 होम पेज डिज़ाइन कंट्रोल (सभी छात्रों को दिखेगा)</h3>
      <div class="grid-2">
        <div class="field"><label>कार्ड लेआउट</label>
          <select id="hdLayout" class="select">
            <option value="grid" ${hd.layout === "grid" ? "selected" : ""}>ग्रिड कार्ड (Grid)</option>
            <option value="list" ${hd.layout === "list" ? "selected" : ""}>कॉम्पैक्ट लिस्ट (List)</option>
          </select>
        </div>
        <div class="field"><label>काला-लाल-सफ़ेद थीम स्टाइल</label>
          <select id="hdAccent" class="select">
            <option value="default" ${hd.accent === "default" ? "selected" : ""}>क्लासिक लाल (Default)</option>
            <option value="royal" ${hd.accent === "royal" ? "selected" : ""}>रॉयल रेड</option>
            <option value="crimson" ${hd.accent === "crimson" ? "selected" : ""}>डार्क क्रिमसन</option>
            <option value="highcontrast" ${hd.accent === "highcontrast" ? "selected" : ""}>हाई कॉन्ट्रास्ट व्हाइट बॉर्डर</option>
          </select>
        </div>
      </div>
      <div class="field"><label>हीरो बैनर शीर्षक (जब फ़ोटो न लगी हो)</label><input id="hdHeroTitle" class="input" value="${esc(hd.heroTitle)}" /></div>
      <div class="field"><label>हीरो बैनर उप-शीर्षक</label><input id="hdHeroSub" class="input" value="${esc(hd.heroSubtitle)}" /></div>
      <div class="toggle-row"><span><strong>टिकर पट्टी दिखाएँ</strong> (Top Ticker)</span><input id="hdTicker" type="checkbox" ${hd.showTicker ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <div class="toggle-row"><span><strong>नोटिस बॉक्स दिखाएँ</strong> (Notice)</span><input id="hdNotice" type="checkbox" ${hd.showNotice ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <div class="toggle-row"><span><strong>होम बैनर दिखाएँ</strong> (Banner)</span><input id="hdBanner" type="checkbox" ${hd.showBanner ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <div class="toggle-row"><span><strong>क्विक बटन दिखाएँ</strong> (आज का क्विज़ / खोज / बुकमार्क / इतिहास)</span><input id="hdQuick" type="checkbox" ${hd.showQuick ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <div class="toggle-row"><span><strong>फ़ूटर सोशल लिंक दिखाएँ</strong></span><input id="hdFooter" type="checkbox" ${hd.showFooter ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--red);" /></div>
      <button class="btn btn-primary" id="hdSaveBtn" style="margin-top:14px;">डिज़ाइन सेव करें</button>
    </div>`;

    document.getElementById("hdSaveBtn").onclick = async () => {
      state.settings.homeDesign = {
        layout: document.getElementById("hdLayout").value,
        accent: document.getElementById("hdAccent").value,
        heroTitle: document.getElementById("hdHeroTitle").value.trim() || "ज्ञानालय • Class 10 Mission Board",
        heroSubtitle: document.getElementById("hdHeroSub").value.trim() || "by Raushan Bhaiya",
        showTicker: document.getElementById("hdTicker").checked,
        showNotice: document.getElementById("hdNotice").checked,
        showBanner: document.getElementById("hdBanner").checked,
        showQuick: document.getElementById("hdQuick").checked,
        showFooter: document.getElementById("hdFooter").checked
      };
      lsSet(LS.settings, state.settings);
      applyHomeDesign();
      const res = await fbSave("settings", state.settings);
      reportSave(res, "होम पेज डिज़ाइन");
    };
  }

  function renderAdminQuestions(el) {
    const targets = getAllSetTargets();
    const optsHtml = targets.map(t => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join("");
    el.innerHTML = `
      <div class="panel-card">
        <h3>नया Objective प्रश्न जोड़ें</h3>
        <div class="field"><label>लक्ष्य सेट / अध्याय / वर्ग सेट चुनें</label><select id="aqTarget" class="select">${optsHtml}</select></div>
        <div class="field"><label>प्रश्न</label><textarea id="aqText" class="textarea" placeholder="प्रश्न लिखें..."></textarea></div>
        <div class="grid-2">
          <div class="field"><label>विकल्प A</label><input id="aqA" class="input" /></div>
          <div class="field"><label>विकल्प B</label><input id="aqB" class="input" /></div>
          <div class="field"><label>विकल्प C</label><input id="aqC" class="input" /></div>
          <div class="field"><label>विकल्प D</label><input id="aqD" class="input" /></div>
        </div>
        <div class="field"><label>सही विकल्प</label><select id="aqAns" class="select"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></div>
        <button class="btn btn-primary" id="aqSaveBtn">➕ प्रश्न जोड़ें</button>
      </div>
      <div class="panel-card">
        <h3>एक साथ अपलोड (Bulk Upload — JSON)</h3>
        <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">फ़ॉर्मेट: <code>[{"q":"प्रश्न?","o":["A","B","C","D"],"a":0}]</code></p>
        <div class="field"><label>लक्ष्य सेट / अध्याय</label><select id="bulkTarget" class="select">${optsHtml}</select></div>
        <div class="field"><label>JSON फ़ाइल चुनें (या नीचे पेस्ट करें)</label><input id="bulkFile" class="input" type="file" accept=".json,.txt" /></div>
        <textarea id="bulkTxt" class="textarea" style="min-height:110px;" placeholder='[{"q":"2+2=?","o":["2","3","4","5"],"a":2}]'></textarea>
        <button class="btn btn-primary btn-sm" id="bulkSaveBtn" style="margin-top:8px;">एक साथ अपलोड करें</button>
      </div>`;

    document.getElementById("aqSaveBtn").onclick = async () => {
      const tid = document.getElementById("aqTarget").value;
      const q = document.getElementById("aqText").value.trim();
      const o = ["aqA","aqB","aqC","aqD"].map(id => document.getElementById(id).value.trim());
      if (!q || o.some(x => !x)) { toast("प्रश्न और चारों विकल्प भरें!"); return; }
      const item = { q, o, a: Number(document.getElementById("aqAns").value), exp: "" };
      if (!state.customQuestions[tid]) state.customQuestions[tid] = [];
      state.customQuestions[tid].push(item);
      lsSet(LS.customQuestions, state.customQuestions);
      const res = await fbSave("customQuestions/" + tid, state.customQuestions[tid]);
      reportSave(res, "नया प्रश्न");
      document.getElementById("aqText").value = "";
      ["aqA","aqB","aqC","aqD"].forEach(id => document.getElementById(id).value = "");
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
              a: Number(item.a) || 0, exp: ""
            });
          }
        });
        lsSet(LS.customQuestions, state.customQuestions);
        const res = await fbSave("customQuestions/" + tid, state.customQuestions[tid]);
        reportSave(res, `${arr.length} प्रश्न`);
      } catch (err) {
        toast("JSON त्रुटि: " + err.message);
      }
    };
  }

  function renderAdminSections(el) {
    const h = state.hiddenSections || {};
    const classes = getClasses();
    const toggles = [
      { id: "sec_model2027", label: "मॉडल सेट 2027 (पूरा सेक्शन)" },
      { id: "sec_sittings", label: "विषयवार सिटींग सेट (पूरा सेक्शन)" },
      { id: "sec_math_ncert", label: "MATH 10TH NCERT OBJECTIVE (पूरा सेक्शन)" },
      { id: "sec_vyakaran", label: "हिंदी व्याकरण (पूरा सेक्शन)" },
      { id: "sec_bank", label: "Question Bank Subjective (पूरा सेक्शन)" }
    ];
    getSittingSubjects().forEach(s => toggles.push({ id: "sub_" + s.id, label: "सिटींग विषय: " + s.label }));
    (state.customSections || []).forEach(cs => {
      const cObj = classes.find(c => c.id === (cs.classId || "class10"));
      toggles.push({ id: cs.id, label: `[${cObj ? cObj.name : "Class 10"}] ${cs.title}`, custom: true });
    });

    el.innerHTML = `
      <div class="panel-card">
        <h3>🎓 अन्य वर्ग (Class) जोड़ें या हटाएँ</h3>
        <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">जब आप कोई नया वर्ग जोड़ेंगे (जैसे Class 9 या Class 12), तो होम पेज पर अपने-आप वर्ग चुनने की पट्टी दिख जाएगी।</p>
        <div class="grid-2" style="margin-bottom:10px;">
          <div class="field"><label>वर्ग का नाम</label><input id="newClsName" class="input" placeholder="जैसे: Class 9 या Class 12" /></div>
          <div class="field"><label>आइकन (Emoji)</label><input id="newClsIcon" class="input" value="📚" maxlength="4" /></div>
        </div>
        <button class="btn btn-primary btn-sm" id="addClsBtn">➕ नया वर्ग जोड़ें</button>
        <div style="margin-top:12px;">
          ${classes.map(c => `<div class="toggle-row">
            <span>${esc(c.icon || "🎓")} <strong>${esc(c.name)}</strong> ${c.isDefault ? '<span class="tag">डिफ़ॉल्ट</span>' : ""}</span>
            ${c.isDefault ? "" : `<button class="btn btn-danger btn-sm" data-del-cls="${esc(c.id)}">🗑 हटाएँ</button>`}
          </div>`).join("")}
        </div>
      </div>
      <div class="panel-card">
        <h3>➕ नया सेक्शन / सेट बनाएँ</h3>
        <div class="grid-2">
          <div class="field"><label>किस वर्ग (Class) के लिए?</label>
            <select id="csClassId" class="select">${classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select>
          </div>
          <div class="field"><label>आइकन</label><input id="csIcon" class="input" value="★" maxlength="4" /></div>
          <div class="field"><label>सेक्शन का नाम</label><input id="csTitle" class="input" placeholder="जैसे: विज्ञान अध्याय 1" /></div>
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

    document.getElementById("addClsBtn").onclick = async () => {
      const name = document.getElementById("newClsName").value.trim();
      if (!name) { toast("वर्ग का नाम लिखें (जैसे Class 9)"); return; }
      const id = "cls_" + Date.now();
      const extra = Array.isArray(state.settings.classes) ? state.settings.classes.slice() : [];
      extra.push({ id, name, icon: document.getElementById("newClsIcon").value.trim() || "📚" });
      state.settings.classes = extra;
      lsSet(LS.settings, state.settings);
      const res = await fbSave("settings", state.settings);
      reportSave(res, "नया वर्ग (" + name + ")");
      renderAdminSections(el);
    };
    el.querySelectorAll("[data-del-cls]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह वर्ग हटाएँ? (इसके जुड़े कस्टम सेक्शन भी होम से हटेंगे)")) return;
        const cid = btn.dataset.delCls;
        state.settings.classes = (state.settings.classes || []).filter(c => c.id !== cid);
        state.customSections = (state.customSections || []).filter(cs => cs.classId !== cid);
        if (state.activeClassId === cid) state.activeClassId = "class10";
        lsSet(LS.settings, state.settings);
        lsSet(LS.customSections, state.customSections);
        const res = await fbSave("settings", state.settings);
        await fbSave("customSections", state.customSections);
        reportSave(res, "वर्ग हटाना");
        renderAdminSections(el);
      };
    });

    document.getElementById("csAddBtn").onclick = async () => {
      const title = document.getElementById("csTitle").value.trim();
      if (!title) { toast("सेक्शन का नाम लिखें"); return; }
      const id = "custom_" + Date.now();
      const classId = document.getElementById("csClassId").value || "class10";
      const icon = document.getElementById("csIcon").value.trim() || "★";
      state.customSections.push({ id, classId, icon, title, subtitle: document.getElementById("csSub").value.trim() || "अभ्यास सेट", questions: [] });
      lsSet(LS.customSections, state.customSections);
      const res = await fbSave("customSections", state.customSections);
      reportSave(res, "नया सेक्शन");
      renderAdminSections(el);
    };
    el.querySelectorAll("[data-hide-sec]").forEach(cb => {
      cb.addEventListener("change", async () => {
        if (cb.checked) state.hiddenSections[cb.dataset.hideSec] = true;
        else delete state.hiddenSections[cb.dataset.hideSec];
        lsSet(LS.hiddenSections, state.hiddenSections);
        const res = await fbSave("hiddenSections", state.hiddenSections);
        reportSave(res, cb.checked ? "सेक्शन छिपाना" : "सेक्शन दिखाना");
      });
    });
    el.querySelectorAll("[data-del-cs]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह कस्टम सेक्शन हटाएँ?")) return;
        state.customSections = state.customSections.filter(c => c.id !== btn.dataset.delCs);
        lsSet(LS.customSections, state.customSections);
        const res = await fbSave("customSections", state.customSections);
        reportSave(res, "सेक्शन हटाना");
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

    const saveOv = async (label = "Question Bank बदलाव") => {
      lsSet(LS.bankOverrides, state.bankOverrides);
      const res = await fbSave("bankOverrides", state.bankOverrides);
      reportSave(res, label);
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
        await saveOv("नया Subjective प्रश्न"); closeModal(); renderAdminBank(el);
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
          await saveOv("Question Bank एडिट"); closeModal(); renderAdminBank(el);
        };
      };
    });

    el.querySelectorAll("[data-ab-del]").forEach(btn => {
      btn.onclick = async () => {
        if (!confirm("यह प्रश्न छात्रों से छिपाकर डिलीट करें?")) return;
        state.bankOverrides.deleted[btn.dataset.abDel] = true;
        await saveOv("Question Bank डिलीट"); renderAdminBank(el);
      };
    });
    el.querySelectorAll("[data-ab-restore]").forEach(btn => {
      btn.onclick = async () => {
        delete state.bankOverrides.deleted[btn.dataset.abRestore];
        await saveOv("Question Bank रीस्टोर"); renderAdminBank(el);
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
        <div class="field"><label>नया पासवर्ड</label><input id="newAdminPwd" class="input" type="password" placeholder="नया पासवर्ड लिखें..." autocomplete="new-password" /></div>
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
      (merged.modelPapers2027 || []).forEach(m => { m.questions = getMergedQuestions(m.id, m.questions); m.count = m.questions.length; });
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
    resumeActiveTestIfAny();
  }

  function boot() {
    applyTheme(lsGet(LS.theme, "dark"));
    applyHomeDesign();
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
