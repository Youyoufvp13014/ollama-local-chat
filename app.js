"use strict";


/* =========================================================
   1. ÉTAT + PERSISTANCE (localStorage, aucun compte)
   ========================================================= */
const STORE_KEY = "ollama_local_ui_v1";

const state = {
  convs: [],          // [{ id, title, createdAt, messages:[{role, content}] }]
  currentId: null,
  model: null,
  models: [],         // [{ name, size }]
  settings: { url: "http://localhost:11434", system: "", temperature: 0.7 }
};

let busy = false;        // une génération est en cours ?
let abortRef = null;     // contrôleur pour le bouton "stop"

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.convs)) state.convs = d.convs;
    if (d.currentId) state.currentId = d.currentId;
    if (d.model) state.model = d.model;
    if (d.settings) state.settings = { ...state.settings, ...d.settings };
  } catch (e) { /* stockage corrompu : on repart proprement */ }
}

function save() {
  // On garde les 60 dernières conversations pour ne pas saturer le navigateur.
  const convs = state.convs.slice(0, 60);
  localStorage.setItem(STORE_KEY, JSON.stringify({
    convs, currentId: state.currentId, model: state.model, settings: state.settings
  }));
}

/* =========================================================
   2. PETITS UTILITAIRES
   ========================================================= */
const $  = (s, r = document) => r.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const base = () => (state.settings.url || "http://localhost:11434").replace(/\/+$/, "");

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* =========================================================
   4. RENDU DE L'INTERFACE
   ========================================================= */
const chatInner = $("#chatInner");
const chatEl = $("#chat");

const SUGGESTIONS = [
  "Explique-moi les bases du machine learning simplement",
  "Écris-moi une fonction Python qui trie un dictionnaire",
  "Résume ce texte en 5 points : ",
  "Donne-moi 10 idefées de noms de marque pour une app de sport"
];

function currentConv() {
  return state.convs.find(c => c.id === state.currentId) || null;
}

function newConv() {
  const conv = { id: uid(), title: "Nouvelle conversation", createdAt: Date.now(), messages: [] };
  state.convs.unshift(conv);
  state.currentId = conv.id;
  save();
  renderSidebar();
  renderChat();
  return conv;
}

function renderSidebar() {
  const list = $("#convList");
  const q = ($("#search").value || "").toLowerCase().trim();
  const filtered = q
    ? state.convs.filter(c => (c.title + " " + c.messages.map(m => m.content).join(" ")).toLowerCase().includes(q))
    : state.convs;

  list.innerHTML = "";
  if (!filtered.length) {
    list.innerHTML = '<div class="empty-side">' + (q ? "Aucun résultat" : "Aucune conversation") + "</div>";
    return;
  }

  filtered.forEach(conv => {
    const btn = document.createElement("button");
    btn.className = "conv" + (conv.id === state.currentId ? " active" : "");
    btn.innerHTML = "<span></span><span class='del' title='Supprimer'>×</span>";
    btn.firstChild.textContent = conv.title || "Sans titre";
    btn.onclick = (e) => {
      if (e.target.classList.contains("del")) {
        state.convs = state.convs.filter(c => c.id !== conv.id);
        if (state.currentId === conv.id) state.currentId = state.convs[0] ? state.convs[0].id : null;
        save(); renderSidebar(); renderChat();
        return;
      }
      state.currentId = conv.id;
      save(); renderSidebar(); renderChat();
      closeSidebarOnMobile();
    };
    list.appendChild(btn);
  });
}

function renderModelSelect() {
  const sel = $("#modelSelect");
  sel.innerHTML = "";
  if (!state.models.length) {
    const o = document.createElement("option");
    o.textContent = "Aucun modèle installé";
    o.value = "";
    sel.appendChild(o);
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  state.models.forEach(m => {
    const o = document.createElement("option");
    const gb = m.size ? (m.size / 1e9).toFixed(1) + " Go" : "";
    o.value = m.name;
    o.textContent = m.name + (gb ? "  ·  " + gb : "");
    if (m.name === state.model) o.selected = true;
    sel.appendChild(o);
  });
}

function renderChat() {
  chatInner.innerHTML = "";
  const conv = currentConv();

  if (!conv || !conv.messages.length) {
    // Écran d'accueil
    const hero = document.createElement("div");
    hero.className = "hero";
    hero.innerHTML =
      '<div class="logo"?↦</div>' +
      "<h2>Ton IA, sur ton PC</h2>" +
      "<p>Aucun compte, aucune limite, rien qui sort de ta machine. Écris ton message pour commencer.</p>" +
      '<div class="chips">' + SUGGESTIONS.map(s =>
        '<button class="chip">' + esc(s) + "</button>").join("") + "</div>";
    hero.querySelectorAll(".chip").forEach(chip => {
      chip.onclick = () => {
        const ta = $("#input");
        ta.value = chip.textContent;
        ta.focus();
        autoGrow();
      };
    });
    chatInner.appendChild(hero);
    return;
  }

  conv.messages.forEach(msg => chatInner.appendChild(buildMessageEl(msg)));
  scrollToBottom(true);
}

function buildMessageEl(msg) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + (msg.role === "user" ? "user" : "bot");

  if (msg.role === "user") {
    wrap.innerHTML = '<div class="bubble"></div>';
    wrap.querySelector(".bubble").textContent = msg.content;
  } else {
    wrap.innerHTML = '<div class="who">IA locale</div><div class="content"></div>';
    wrap.querySelector(".content").innerHTML = renderMarkdown(msg.content);
  }
  return wrap;
}

/* --- autoscroll intelligent --- */
function nearBottom() {
  return chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 130;
}
function scrollToBottom(force) {
  if (force || nearBottom()) chatEl.scrollTop = chatEl.scrollHeight;
}
