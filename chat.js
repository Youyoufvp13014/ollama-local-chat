"use strict";

/* =========================================================
   5. CONNEXION À OLLAMA
   ========================================================= */
function setStatus(ok, text) {
  const pill = $("#pill");
  pill.className = "pill " + (ok === true ? "on" : ok === false ? "off" : "");
  $("#statusText").textContent = text;
}

async function refreshModels(silent) {
  setStatus(null, "Connexion…");
  try {
    const res = await fetch(base() + "/api/tags", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    // Les plus gros modèles d'abord (les plus "puissants" en tête de liste).
    state.models = (data.models || [])
      .map(m => ({ name: m.name, size: m.size || 0 }))
      .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));

    if (!state.models.length) {
      state.model = null;
      setStatus(false, "Aucun modèle installé");
      renderModelSelect();
      if (!silent) toast("Installe un modèle : ollama pull qwen3:8b");
      return;
    }
    if (!state.models.some(m => m.name === state.model)) state.model = state.models[0].name;
    renderModelSelect();
    setStatus(true, "Ollama connecté · " + state.models.length + " modèle" + (state.models.length > 1 ? "s" : ""));
    save();
  } catch (err) {
    state.models = [];
    renderModelSelect();
    setStatus(false, "Ollama hors ligne");
    if (!silent) toast("Ollama injoignable — est-il lancé ?");
  }
}

/* =========================================================
   6. ENVOI + STREAMING
   ========================================================= */
function buildMessages(conv) {
  const msgs = [];
  if (state.settings.system.trim()) {
    msgs.push({ role: "system", content: state.settings.system.trim() });
  }
  conv.messages.forEach(m => {
    if (!m.content || !m.content.trim()) return;   // ignore les messages vides
    msgs.push({ role: m.role, content: m.content });
  });
  return msgs;
}

async function send() {
  if (busy) return;
  const input = $("#input");
  const text = input.value.trim();
  if (!text) return;

  if (!state.model) {
    toast("Aucun modèle disponible. Lance : ollama pull qwen3:8b");
    return;
  }

  let conv = currentConv();
  if (!conv) conv = newConv();

  conv.messages.push({ role: "user", content: text });
  if (conv.messages.filter(m => m.role === "user").length === 1) {
    conv.title = text.replace(/\s+/g, " ").slice(0, 46) + (text.length > 46 ? "…" : "");
  }
  input.value = "";
  autoGrow();
  save();
  renderSidebar();

  // Affiche le message utilisateur sans tout redessiner
  if ($(".hero")) chatInner.innerHTML = "";
  chatInner.appendChild(buildMessageEl(conv.messages[conv.messages.length - 1]));
  scrollToBottom(true);

  await streamReply(conv);
}

async function streamReply(conv) {
  busy = true;
  setSendingState(true);

  const bot = { role: "assistant", content: "" };
  conv.messages.push(bot);

  // Élément d'affichage
  const el = buildMessageEl(bot);
  const contentEl = el.querySelector(".content");
  contentEl.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
  chatInner.appendChild(el);
  scrollToBottom(true);

  let acc = "";
  let lastPaint = 0;
  let failed = null;

  const paint = (force) => {
    const now = Date.now();
    if (!force && now - lastPaint < 55) return;
    lastPaint = now;
    contentEl.innerHTML = renderMarkdown(acc) + (force ? "" : '<span class="caret"></span>');
  };

  const controller = new AbortController();
  abortRef = controller;

  try {
    const res = await fetch(base() + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: state.model,
        messages: buildMessages(conv).filter(m => m.content.trim()),
        stream: true,
        options: { temperature: Number(state.settings.temperature) }
      })
    });

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 400);
      throw new Error("HTTP " + res.status + (detail ? " — " + detail : ""));
    }
    if (!res.body) throw new Error("Réponse vide du serveur");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let json;
        try { json = JSON.parse(line); } catch { continue; }
        if (json.error) throw new Error(json.error);
        if (json.message && json.message.content) {
          acc += json.message.content;
          paint(false);
          scrollToBottom(false);
        }
      }
    }
    paint(true);
  } catch (err) {
    if (err.name === "AbortError") {
      if (!acc) acc = "_(génération interrompue)_";
      else acc += "\n\n_(interrompu)_";
      paint(true);
    } else {
      failed = err;
      contentEl.innerHTML =
        '<div class="err"><strong>Impossible de joindre Ollama.</strong><br>' + esc(err.message) +
        "<br><br>Vérifie que :<br>" +
        "1. Ollama est lancé (<code>ollama serve</code> ou l'appli dans la barre des tâches)<br>" +
        "2. Cette page est ouverte via <code>http://localhost:3000</code> et non par double-clic<br>" +
        "3. L'adresse configurée est bien <code>" + esc(base()) + "</code><br>" +
        "4. Le modèle <code>" + esc(state.model || "—") + "</code> est installé (<code>ollama list</code>)</div>";
    }
  } finally {
    if (!failed) {
      bot.content = acc;
      if (!acc) contentEl.innerHTML = "_(réponse vide)_";
    } else {
      // On retire le message vide pour pouvoir réessayer proprement
      conv.messages.pop();
    }
    busy = false;
    abortRef = null;
    setSendingState(false);
    save();
    scrollToBottom(false);
  }
}

function setSendingState(sending) {
  const btn = $("#send");
  if (sending) {
    btn.classList.add("stopping");
    btn.disabled = false;
    btn.title = "Arrêter";
    btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  } else {
    btn.classList.remove("stopping");
    btn.disabled = false;
    btn.title = "Envoyer";
    btn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>';
  }
}

/* =========================================================
   7. INTERACTIONS
   ========================================================= */
function autoGrow() {
  const ta = $("#input");
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight, 170) + "px";
}

function closeSidebarOnMobile() {
  if (window.innerWidth <= 820) document.body.classList.remove("side-open");
}

$("#newChat").onclick = () => {
  newConv();
  closeSidebarOnMobile();
  $("#input").focus();
};

$("#hamburger").onclick = () => document.body.classList.toggle("side-open");

$("#search").oninput = renderSidebar;

$("#send").onclick = () => {
  if (busy && abortRef) { abortRef.abort(); return; }
  send();
};

$("#input").addEventListener("input", autoGrow);
$("#input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
});

$("#modelSelect").onchange = (e) => {
  state.model = e.target.value || null;
  save();
  toast("Modèle : " + state.model);
};

$("#refresh").onclick = () => { refreshModels(false); };

$("#openSettings").onclick = (e) => {
  e.stopPropagation();
  $("#settings").classList.toggle("open");
};

$("#settings").addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("click", () => $("#settings").classList.remove("open"));

$("#sysPrompt").oninput = (e) => { state.settings.system = e.target.value; save(); };
$("#temp").oninput = (e) => {
  state.settings.temperature = Number(e.target.value);
  $("#tempVal").textContent = Number(e.target.value).toFixed(2);
  save();
};
$("#apiUrl").onchange = (e) => {
  state.settings.url = e.target.value.trim() || "http://localhost:11434";
  save();
  refreshModels(false);
};
$("#testConn").onclick = async () => { await refreshModels(false); };

// Copie des blocs de code (délégation d'événement)
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy");
  if (!btn) return;
  const code = decodeURIComponent(btn.dataset.code || "");
  try {
    await navigator.clipboard.writeText(code);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = code;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const old = btn.textContent;
  btn.textContent = "Copié !";
  setTimeout(() => { btn.textContent = old; }, 1300);
});

/* =========================================================
   8. DÉMARRAGE
   ========================================================= */
function init() {
  load();

  // Champs de réglages
  $("#sysPrompt").value = state.settings.system || "";
  $("#temp").value = state.settings.temperature;
  $("#tempVal").textContent = Number(state.settings.temperature).toFixed(2);
  $("#apiUrl").value = state.settings.url;

  if (location.protocol === "file:") $("#fileBanner").classList.add("show");

  renderSidebar();
  renderChat();
  refreshModels(true);
  autoGrow();
  $("#input").focus();

  // Re-test de la connexion quand l'onglet reprend le focus
  window.addEventListener("focus", () => { if (!state.models.length) refreshModels(true); });
}

init();
