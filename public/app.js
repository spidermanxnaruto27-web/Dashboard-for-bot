(function () {
  "use strict";

  const state = {
    viewScreen: "servers", // servers | guild
    activeTab: "overview",
    viewMode: "live", // live | loading | empty | error
    range: "7d",
    selectedGuildId: localStorage.getItem("nm_guild_id") || "",
    guildFilterQuery: "",
    categoryFilter: "all",
    statusFilter: "all",
    searchQuery: "",
    overview: null,
    detail: null,
    ownerOverview: null,
    ownerSubTab: "identity",
    explorerSubTab: "channels",
    guildQuickFilter: "all",
    errorMessage: "",
    requiresAuth: false
  };

  const els = {
    authGate: document.getElementById("authGate"),
    authForm: document.getElementById("authForm"),
    authUserInput: document.getElementById("authUserInput"),
    authKeyInput: document.getElementById("authKeyInput"),
    authError: document.getElementById("authError"),
    logoutBtn: document.getElementById("logoutBtn"),
    sidebarMenuSearch: document.getElementById("sidebarMenuSearch"),
    mobileNavBtn: document.getElementById("mobileNavBtn"),
    mobileDrawer: document.getElementById("mobileDrawer"),
    brandHomeLink: document.getElementById("brandHomeLink"),
    topServersNavBtn: document.getElementById("topServersNavBtn"),
    topOwnerNavBtn: document.getElementById("topOwnerNavBtn"),
    topConsoleNavBtn: document.getElementById("topConsoleNavBtn"),
    botBrandName: document.getElementById("botBrandName"),
    heroStage: document.getElementById("heroStage"),
    heroStatBadge: document.getElementById("heroStatBadge"),
    heroSecondaryBtn: document.getElementById("heroSecondaryBtn"),
    heroOwnerBtn: document.getElementById("heroOwnerBtn"),
    heroPrimaryBtn: document.getElementById("heroPrimaryBtn"),
    quickPaletteBtn: document.getElementById("quickPaletteBtn"),
    quickArmBtn: document.getElementById("quickArmBtn"),
    quickArmLabel: document.getElementById("quickArmLabel"),
    guildSidebar: document.getElementById("guildSidebar"),
    backToServersBtn: document.getElementById("backToServersBtn"),
    sidebarGuildAvatar: document.getElementById("sidebarGuildAvatar"),
    sidebarGuildName: document.getElementById("sidebarGuildName"),
    sidebarGuildStats: document.getElementById("sidebarGuildStats"),
    sidebarCoverageBadge: document.getElementById("sidebarCoverageBadge"),
    guildSelect: document.getElementById("guildSelect"),
    pageTitle: document.getElementById("pageTitle"),
    sidebarLatency: document.getElementById("sidebarLatency"),
    sidebarUptime: document.getElementById("sidebarUptime"),
    rangeSelector: document.getElementById("rangeSelector"),
    viewStateSwitcher: document.getElementById("viewStateSwitcher"),
    refreshBtn: document.getElementById("refreshBtn"),
    mainContent: document.getElementById("mainContent"),
    toastStack: document.getElementById("toastStack"),
    consoleShell: document.getElementById("console")
  };

  const TAB_TITLES = {
    owner: "👑 Bot Owner Super Deck",
    overview: "Overview & Easy Setup",
    antinuke: "Anti-Nuke Defense",
    whitelist: "Whitelist, Owners & No-Prefix",
    automod: "AutoMod Engine",
    blacklist: "Blacklist & Quarantine",
    moderation: "Moderation Desk",
    roles: "Roles & Verification",
    giveaways: "Events & Giveaways",
    welcome: "Welcome & Goodbye",
    announce: "Announcement Composer",
    music: "Music & Voice",
    explorer: "Server Explorer",
    extra: "Extra Server Tools",
    backups: "Backups & 25 Audit Logs",
    automation: "Bot & Automation",
    settings: "Sakura Theme & Settings"
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDuration(ms) {
    const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${sec}s`;
    return `${sec}s`;
  }

  function formatTime(ts) {
    if (!ts) return "--";
    try {
      const d = new Date(ts);
      return d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "--";
    }
  }

  function toast(message, kind = "ok") {
    const div = document.createElement("div");
    div.className = `toast ${kind === "error" ? "toast-error" : "toast-ok"}`;
    div.textContent = message;
    els.toastStack.appendChild(div);
    setTimeout(() => div.remove(), 3400);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(opts.headers || {})
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && data.requiresAuth) {
      state.requiresAuth = true;
      els.authGate.classList.remove("hidden");
      throw new Error("Authentication required");
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function checkSession() {
    try {
      const sess = await fetch("/api/auth/session").then((r) => r.json());
      state.requiresAuth = Boolean(sess.requiresAuth);
      if (sess.requiresAuth) {
        els.logoutBtn.classList.remove("hidden");
        if (!sess.authenticated) {
          els.authGate.classList.remove("hidden");
          return false;
        }
      }
      els.authGate.classList.add("hidden");
      return true;
    } catch {
      return true;
    }
  }

  function getOrdinalNumber(n) {
    const num = parseInt(n, 10);
    if (isNaN(num)) return `${n}th`;
    const s = ["th", "st", "nd", "rd"];
    const v = num % 100;
    return num + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function renderDiscordMarkdown(rawText, vars = {}) {
    if (!rawText) return "";
    const serverName = vars.serverName || "Server";
    const memberCount = Number(vars.memberCount || 1);
    const username = vars.username || "Alex";
    const displayName = vars.displayName || "Alex";
    const ord = getOrdinalNumber(memberCount);

    const chanMap = vars.chanMap || {};
    const roleMap = vars.roleMap || {};

    const substituted = String(rawText)
      .replace(/<(a?):([a-zA-Z0-9_]+):(\d+)>/g, (_m, a, n, id) => `[[EM:${a ? "1" : "0"}:${n}:${id}]]`)
      .replace(/<#(\d+)>/g, (_m, cid) => `[[CH:${cid}]]`)
      .replace(/<@&(\d+)>/g, (_m, rid) => `[[RL:${rid}]]`)
      .replace(/\{[ \t]*(user|mention|member|user\.mention|member\.mention)[ \t]*\}/gi, "__DC_MENTION__")
      .replace(/\{[ \t]*(username|user\.name|user\.username|name|member\.name|user_name)[ \t]*\}/gi, username)
      .replace(/\{[ \t]*(displayname|display_name|nickname|nick|user\.displayname)[ \t]*\}/gi, displayName)
      .replace(/\{[ \t]*(tag|user\.tag|usertag)[ \t]*\}/gi, `@${username}`)
      .replace(/\{[ \t]*(user_id|userid|id|user\.id|member\.id)[ \t]*\}/gi, "123456789012345678")
      .replace(/\{[ \t]*(server|guild|server\.name|guild\.name|servername|guildname)[ \t]*\}/gi, serverName)
      .replace(/\{[ \t]*(server_id|guild_id|serverid|guildid|server\.id|guild\.id)[ \t]*\}/gi, vars.guildId || "000000000000000000")
      .replace(/\{[ \t]*(membercount|member_count|count|members|server\.count|guild\.count)[ \t]*\}/gi, String(memberCount))
      .replace(/\{[ \t]*(membercount_ordinal|member_count_ordinal|membercount_ord|ordinal|count_ordinal)[ \t]*\}/gi, ord)
      .replace(/\{[ \t]*(created|account_age|joined|join_age)[ \t]*\}/gi, "just now")
      .replace(/\{[ \t]*(created_date|account_created|joined_date|join_date|date)[ \t]*\}/gi, new Date().toLocaleDateString())
      .replace(/\{[ \t]*(time)[ \t]*\}/gi, new Date().toLocaleTimeString());

    return esc(substituted)
      .replace(/\[\[EM:([01]):([a-zA-Z0-9_]+):(\d+)\]\]/g, (_m, a, n, id) => `<img class="dc-custom-emoji" src="https://cdn.discordapp.com/emojis/${id}.${a === "1" ? "gif" : "png"}?size=48" alt=":${esc(n)}:" title=":${esc(n)}:" />`)
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#00a8fc;text-decoration:none;font-weight:500">${label}</a>`)
      .replace(/\[\[CH:(\d+)\]\]/g, (_m, cid) => `<span class="dc-mention">${esc(chanMap[cid] || `#channel-${cid.slice(-4)}`)}</span>`)
      .replace(/\[\[RL:(\d+)\]\]/g, (_m, rid) => `<span class="dc-mention">@${esc(roleMap[rid] || "Role")}</span>`)
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/__(.+?)__/g, "<u>$1</u>")
      .replace(/__DC_MENTION__/g, `<span class="dc-mention">@${esc(displayName)}</span>`)
      .replace(/(@everyone|@here)/g, `<span class="dc-mention">$1</span>`)
      .replace(/\n/g, "<br>");
  }

  function insertAtBoxCursor(box, tag) {
    if (!box || !tag) return;
    const start = typeof box.selectionStart === "number" ? box.selectionStart : box.value.length;
    const end = typeof box.selectionEnd === "number" ? box.selectionEnd : box.value.length;
    box.value = box.value.slice(0, start) + tag + box.value.slice(end);
    box.focus();
    box.selectionStart = box.selectionEnd = start + tag.length;
    box.dispatchEvent(new Event("input"));
  }

  function bindInsertChips() {
    document.querySelectorAll("[data-insert-box]").forEach((btn) => {
      btn.addEventListener("click", () => {
        insertAtBoxCursor(document.getElementById(btn.dataset.insertBox), btn.dataset.insertTag || "");
      });
    });
    document.querySelectorAll("[data-emoji-box]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openEmojiPicker(btn.dataset.emojiBox);
      });
    });
  }

  let _emojiTargetBoxId = null;

  function getSavedExternalEmojis() {
    try {
      const list = JSON.parse(localStorage.getItem("nm_saved_emojis") || "[]");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function renderSavedExternalEmojis() {
    const grid = document.getElementById("epSavedGrid");
    if (!grid) return;
    const saved = getSavedExternalEmojis();
    if (saved.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;color:var(--text-muted);font-size:12px">No imported external emojis yet.</div>`;
      return;
    }
    grid.innerHTML = saved
      .map(
        (em, idx) => `
          <button type="button" class="emoji-tile" data-pick-emoji="${esc(em.tag)}" title="${esc(em.tag)}">
            <img src="${esc(em.url)}" alt="${esc(em.name)}" loading="lazy" />
            <span class="emoji-tile-name">${esc(em.name)}</span>
            <span class="emoji-tile-rm" data-rm-saved-emoji="${idx}" title="Remove">x</span>
          </button>`
      )
      .join("");
    grid.querySelectorAll("[data-pick-emoji]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (e.target?.dataset?.rmSavedEmoji !== undefined) {
          e.stopPropagation();
          const next = getSavedExternalEmojis().filter((_x, i) => i !== Number(e.target.dataset.rmSavedEmoji));
          localStorage.setItem("nm_saved_emojis", JSON.stringify(next));
          renderSavedExternalEmojis();
          return;
        }
        if (_emojiTargetBoxId) {
          insertAtBoxCursor(document.getElementById(_emojiTargetBoxId), btn.dataset.pickEmoji);
        }
        document.getElementById("emojiPickerModal")?.classList.add("hidden");
      });
    });
  }

  async function loadServerEmojis(guildId = "") {
    const grid = document.getElementById("epGrid");
    const status = document.getElementById("epStatusText");
    if (!grid || !status) return;
    status.textContent = "Loading server emojis...";
    grid.innerHTML = "";
    try {
      const res = await api(`/api/emojis/lookup${guildId ? `?guildId=${encodeURIComponent(guildId)}` : ""}`);
      if (!res.inGuild && res.notice) {
        status.textContent = res.notice;
        grid.innerHTML = `<div style="grid-column:1/-1;color:var(--text-muted);font-size:12.5px">No server emoji list available for ID ${esc(guildId)} because the bot is not in that server.</div>`;
        return;
      }
      const list = Array.isArray(res.emojis) ? res.emojis : [];
      status.textContent = list.length
        ? `Showing ${list.length} emoji(s) from ${res.guildName || "server"} — click any emoji to insert.`
        : `No custom emojis found in ${res.guildName || "this server"}.`;
      grid.innerHTML = list
        .map(
          (em) => `
            <button type="button" class="emoji-tile" data-pick-emoji="${esc(em.tag)}" title="${esc(em.tag)}">
              <img src="${esc(em.url)}" alt="${esc(em.name)}" loading="lazy" />
              <span class="emoji-tile-name">${esc(em.name)}</span>
            </button>`
        )
        .join("");
      grid.querySelectorAll("[data-pick-emoji]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (_emojiTargetBoxId) {
            insertAtBoxCursor(document.getElementById(_emojiTargetBoxId), btn.dataset.pickEmoji);
          }
          document.getElementById("emojiPickerModal")?.classList.add("hidden");
        });
      });
    } catch (err) {
      status.textContent = err.message || "Failed to load emojis.";
    }
  }

  function openEmojiPicker(targetBoxId) {
    _emojiTargetBoxId = targetBoxId;
    const modal = document.getElementById("emojiPickerModal");
    const sel = document.getElementById("epGuildSelect");
    const idInput = document.getElementById("epServerIdInput");
    if (!modal || !sel) return;
    const guilds = state.overview?.guilds || [];
    sel.innerHTML =
      `<option value="">All Bot Servers</option>` +
      guilds.map((g) => `<option value="${esc(g.id)}">${esc(g.name)} (${esc(g.id)})</option>`).join("");
    const currentGuildId = state.detail?.guild?.id || "";
    if (currentGuildId && guilds.some((g) => g.id === currentGuildId)) {
      sel.value = currentGuildId;
      if (idInput) idInput.value = currentGuildId;
    }
    renderSavedExternalEmojis();
    modal.classList.remove("hidden");
    loadServerEmojis(sel.value);
  }

  document.getElementById("epCloseBtn")?.addEventListener("click", () => {
    document.getElementById("emojiPickerModal")?.classList.add("hidden");
  });
  document.getElementById("epGuildSelect")?.addEventListener("change", (e) => {
    const idInput = document.getElementById("epServerIdInput");
    if (idInput) idInput.value = e.target.value;
    loadServerEmojis(e.target.value);
  });
  document.getElementById("epLoadBtn")?.addEventListener("click", () => {
    const rawId = document.getElementById("epServerIdInput")?.value.trim() || "";
    loadServerEmojis(rawId);
  });
  document.getElementById("epImportBtn")?.addEventListener("click", () => {
    const input = document.getElementById("epImportInput");
    const raw = (input?.value || "").trim();
    if (!raw) return toast("Paste <:name:id>, <a:name:id>, Emoji ID, or emoji URL.", "error");
    const found = [];
    for (const m of raw.matchAll(/<(a?):([a-zA-Z0-9_]+):(\d{17,20})>/g)) {
      found.push({ id: m[3], name: m[2], animated: Boolean(m[1]), tag: m[0], url: `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? "gif" : "png"}?size=64` });
    }
    for (const m of raw.matchAll(/cdn\.discordapp\.com\/emojis\/(\d{17,20})\.(gif|png|webp)/gi)) {
      const anim = m[2].toLowerCase() === "gif";
      if (!found.some((x) => x.id === m[1])) {
        found.push({ id: m[1], name: `emoji_${m[1].slice(-4)}`, animated: anim, tag: `<${anim ? "a" : ""}:emoji_${m[1].slice(-4)}:${m[1]}>`, url: `https://cdn.discordapp.com/emojis/${m[1]}.${anim ? "gif" : "png"}?size=64` });
      }
    }
    if (found.length === 0 && /^\d{17,20}$/.test(raw)) {
      found.push({ id: raw, name: `emoji_${raw.slice(-4)}`, animated: false, tag: `<:emoji_${raw.slice(-4)}:${raw}>`, url: `https://cdn.discordapp.com/emojis/${raw}.png?size=64` });
    }
    if (found.length === 0) return toast("No valid Discord emoji tag, ID, or URL found.", "error");
    const existing = getSavedExternalEmojis();
    const merged = [...found.filter((f) => !existing.some((e) => e.id === f.id)), ...existing].slice(0, 60);
    localStorage.setItem("nm_saved_emojis", JSON.stringify(merged));
    if (input) input.value = "";
    renderSavedExternalEmojis();
    toast(`Imported ${found.length} external emoji(s). Click to insert!`);
  });

  function bindColorSync(hexInputId, pickerId, onSync) {
    const hexEl = document.getElementById(hexInputId);
    const pickEl = document.getElementById(pickerId);
    if (!hexEl || !pickEl) return;
    pickEl.addEventListener("input", () => {
      hexEl.value = pickEl.value.toUpperCase();
      onSync();
    });
    hexEl.addEventListener("input", () => {
      if (/^#[0-9a-f]{6}$/i.test(hexEl.value.trim())) {
        pickEl.value = hexEl.value.trim();
      }
      onSync();
    });
    document.querySelectorAll(`[data-swatch-for="${hexInputId}"]`).forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = btn.dataset.swatchColor;
        hexEl.value = c;
        pickEl.value = c;
        onSync();
      });
    });
  }

  function formatResolvedMember(id, d) {
    const m = d.resolvedUsers?.[id] || (d.members || []).find((x) => x.id === id);
    if (!m) {
      return { id, displayName: `User ${id.slice(-4)}`, tag: `@${id}`, avatar: null, bot: false };
    }
    return m;
  }

  function attachMemberAutocomplete(inputId, dropdownId, d, onPick) {
    const input = document.getElementById(inputId);
    const dd = document.getElementById(dropdownId);
    if (!input || !dd) return;

    let timer = null;
    const renderOptions = (list) => {
      if (!list || list.length === 0) {
        dd.innerHTML = `<div style="padding:10px;font-size:13px;color:var(--text-secondary)">No matching server members found. You can also enter a 17-20 digit ID.</div>`;
        dd.classList.remove("hidden");
        return;
      }
      dd.innerHTML = list
        .slice(0, 25)
        .map(
          (m) => `
          <button type="button" class="member-option" data-pick-uid="${esc(m.id)}">
            <div class="member-option-left">
              <div class="member-option-avatar">
                ${m.avatar ? `<img src="${esc(m.avatar)}" alt="" />` : esc((m.displayName || "U").slice(0, 2).toUpperCase())}
              </div>
              <div class="member-option-meta">
                <div class="member-option-name">
                  <span>${esc(m.displayName)}</span>
                  ${m.bot ? `<span class="badge badge-accent">BOT</span>` : ""}
                  ${m.isOwner ? `<span class="badge badge-warn">OWNER</span>` : ""}
                </div>
                <div class="member-option-sub">${esc(m.tag)} · ID ${esc(m.id)}</div>
              </div>
            </div>
            <span class="badge badge-neutral">${esc(m.highestRole || "Member")}</span>
          </button>`
        )
        .join("");
      dd.classList.remove("hidden");

      dd.querySelectorAll("[data-pick-uid]").forEach((btn) => {
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const chosen = list.find((item) => item.id === btn.dataset.pickUid);
          if (!chosen) return;
          input.value = chosen.id;
          dd.classList.add("hidden");
          if (typeof onPick === "function") onPick(chosen);
        });
      });
    };

    const runFilter = () => {
      const q = input.value.trim().toLowerCase();
      const cached = d.members || [];
      const localMatches = !q
        ? cached
        : cached.filter(
            (m) =>
              m.displayName.toLowerCase().includes(q) ||
              m.username.toLowerCase().includes(q) ||
              (m.globalName || "").toLowerCase().includes(q) ||
              m.tag.toLowerCase().includes(q) ||
              m.id.includes(q)
          );
      renderOptions(localMatches);

      clearTimeout(timer);
      if (q.length >= 1) {
        timer = setTimeout(async () => {
          try {
            const res = await api(`/api/guild/${d.guild.id}/members?q=${encodeURIComponent(q)}&limit=25`);
            if (document.activeElement === input && Array.isArray(res.members)) {
              renderOptions(res.members);
            }
          } catch {}
        }, 180);
      }
    };

    input.addEventListener("focus", runFilter);
    input.addEventListener("input", runFilter);
    input.addEventListener("blur", () => {
      setTimeout(() => dd.classList.add("hidden"), 150);
    });
  }

  function buildDiscordPreviewHtml({
    channelLabel = "#general",
    embed = true,
    outerMsg = "",
    authorName = "",
    authorAvatar = null,
    title = "",
    body = "",
    accentColor = "#FAB4CC",
    thumbnailSrc = null,
    thumbnailFallback = "",
    imageUrl = "",
    footer = "",
    buttonLabel = "",
    botName = "𝒁𝒐𝒚𝒂",
    botAvatar = null,
    vars = {}
  }) {
    const safeColor = /^#[0-9a-f]{6}$/i.test(String(accentColor || "").trim()) ? String(accentColor).trim() : "#FAB4CC";
    const formattedOuter = outerMsg ? renderDiscordMarkdown(outerMsg, vars) : "";
    const outerHtml = formattedOuter ? `<div class="dc-outer-msg">${formattedOuter}</div>` : "";
    const formattedTitle = title ? renderDiscordMarkdown(title, vars) : "";
    const formattedBody = renderDiscordMarkdown(body, vars);
    const formattedFooter = footer ? renderDiscordMarkdown(footer, vars) : "";
    const validBanner = /^https?:\/\/.+/i.test(String(imageUrl || "").trim()) ? String(imageUrl).trim() : "";

    const headerHtml = `
      <div class="dc-preview-caption">
        <span>DISCORD LIVE PREVIEW</span>
        <span class="mono">${esc(channelLabel)}</span>
      </div>
      <div class="dc-msg-header">
        <div class="dc-bot-avatar">
          ${botAvatar ? `<img src="${esc(botAvatar)}" alt="" />` : esc((botName || "N").slice(0, 1).toUpperCase())}
        </div>
        <span class="dc-bot-name">${esc(botName || "𝒁𝒐𝒚𝒂")}</span>
        <span class="dc-app-tag">APP</span>
        <span class="dc-msg-ts">Today</span>
      </div>
    `;

    if (!embed) {
      return `
        <div class="discord-preview-shell">
          ${headerHtml}
          ${outerHtml}
          <div class="dc-v2-body">
            ${formattedTitle ? `<div class="dc-v2-title">${formattedTitle}</div>` : ""}
            ${formattedBody || `<span style="color:var(--text-muted)">Empty message</span>`}
          </div>
        </div>
      `;
    }

    const authorHtml = authorName
      ? `
        <div class="dc-embed-author">
          <div class="dc-embed-author-avatar">
            ${authorAvatar ? `<img src="${esc(authorAvatar)}" alt="" />` : esc(String(authorName).slice(0, 1).toUpperCase())}
          </div>
          <span class="dc-embed-author-name">${esc(authorName)}</span>
        </div>
      `
      : "";

    const showThumb = Boolean(thumbnailSrc || thumbnailFallback);
    return `
      <div class="discord-preview-shell">
        ${headerHtml}
        ${outerHtml}
        <div class="dc-v2-card" style="border-left-color:${esc(safeColor)}">
          ${authorHtml}
          <div class="dc-v2-top">
            <div class="dc-v2-text-col">
              ${formattedTitle ? `<div class="dc-v2-title">${formattedTitle}</div>` : ""}
              <div class="dc-v2-body">${formattedBody || `<span style="color:var(--text-muted)">Message preview appears here as you type.</span>`}</div>
            </div>
            ${
              showThumb
                ? `<div class="dc-v2-thumb">${thumbnailSrc ? `<img src="${esc(thumbnailSrc)}" alt="" />` : esc(thumbnailFallback)}</div>`
                : ""
            }
          </div>
          ${validBanner ? `<img class="dc-v2-banner" src="${esc(validBanner)}" alt="Banner Preview" />` : ""}
          ${
            formattedFooter
              ? `<div class="dc-v2-divider"></div><div class="dc-v2-footer">${formattedFooter}</div>`
              : ""
          }
          ${buttonLabel ? `<div class="dc-v2-btn">${esc(buttonLabel)}</div>` : ""}
        </div>
      </div>
    `;
  }

  function showServersDirectory({ scroll = false } = {}) {
    state.viewScreen = "servers";
    state.viewMode = "live";
    syncSegmentedUI(els.viewStateSwitcher, "state", "live");
    els.mobileDrawer?.classList.add("hidden");
    updateChrome();
    renderCurrentTab();
    if (scroll && els.consoleShell) {
      els.consoleShell.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function enterServer(guildId, tabName = "overview", { scroll = true } = {}) {
    const fallbackGuild = guildId || state.selectedGuildId || state.overview?.guilds?.[0]?.id || "";
    state.viewScreen = "guild";
    state.activeTab = tabName || "overview";
    state.viewMode = "live";
    syncSegmentedUI(els.viewStateSwitcher, "state", "live");
    els.mobileDrawer?.classList.add("hidden");

    const needsFetch = Boolean(fallbackGuild && fallbackGuild !== state.selectedGuildId);
    if (fallbackGuild) {
      state.selectedGuildId = fallbackGuild;
      localStorage.setItem("nm_guild_id", fallbackGuild);
    }

    updateChrome();
    if (needsFetch) {
      loadDashboardData();
    } else {
      renderCurrentTab();
    }
    if (scroll && els.consoleShell) {
      els.consoleShell.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function switchTab(tabName, { scroll = false } = {}) {
    state.viewScreen = "guild";
    state.activeTab = tabName;
    els.mobileDrawer?.classList.add("hidden");
    updateChrome();
    renderCurrentTab();
    if (scroll && els.consoleShell) {
      els.consoleShell.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function loadDashboardData({ silent = false, poll = false } = {}) {
    if (!silent && state.viewMode === "live") {
      renderLoading();
    }
    try {
      const params = new URLSearchParams({
        guildId: state.selectedGuildId || "",
        range: state.range,
        category: state.categoryFilter,
        status: state.statusFilter,
        search: state.searchQuery
      });
      const data = await api(`/api/overview?${params.toString()}`);
      state.overview = data;
      state.detail = data.detail || null;
      if (data.selectedGuildId) {
        state.selectedGuildId = data.selectedGuildId;
        localStorage.setItem("nm_guild_id", data.selectedGuildId);
      }
      state.errorMessage = "";
      updateChrome();

      const activeEl = document.activeElement;
      const isEditing =
        poll &&
        activeEl &&
        els.mainContent?.contains(activeEl) &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(activeEl.tagName);
      const modalOpen = !document.getElementById("emojiPickerModal")?.classList.contains("hidden");
      const isLiveTelemetryTab =
        state.viewScreen === "guild" && ["overview", "backups"].includes(state.activeTab);

      if (!poll || (!isEditing && !modalOpen && isLiveTelemetryTab)) {
        renderCurrentTab();
      }
    } catch (err) {
      if (err.message === "Authentication required") return;
      state.errorMessage = err.message || "Unable to connect to telemetry endpoint.";
      renderCurrentTab();
    }
  }

  function updateChrome() {
    const inGuild = state.viewScreen === "guild";
    els.heroStage?.classList.toggle("hidden", inGuild);
    els.consoleShell?.classList.toggle("in-guild", inGuild);
    els.guildSidebar?.classList.toggle("hidden", !inGuild);

    els.topServersNavBtn?.classList.toggle("active", !inGuild);
    els.topOwnerNavBtn?.classList.toggle("active", inGuild && state.activeTab === "owner");
    els.topConsoleNavBtn?.classList.toggle("active", inGuild && state.activeTab !== "owner");
    els.rangeSelector?.classList.toggle("hidden", !inGuild || state.activeTab !== "overview");

    document.querySelectorAll(".side-nav-item").forEach((n) => {
      n.classList.toggle("active", inGuild && n.dataset.tab === state.activeTab);
    });
    const drawerServersBtn = els.mobileDrawer?.querySelector('[data-screen="servers"]');
    if (drawerServersBtn) drawerServersBtn.classList.toggle("active", !inGuild);
    const drawerOwnerBtn = els.mobileDrawer?.querySelector('[data-screen="owner"]');
    if (drawerOwnerBtn) drawerOwnerBtn.classList.toggle("active", inGuild && state.activeTab === "owner");

    els.pageTitle.textContent = inGuild ? (TAB_TITLES[state.activeTab] || "Overview") : "All Shared Servers";
    const ov = state.overview;
    if (!ov) return;

    els.botBrandName.textContent = ov.bot?.name || "𝒁𝒐𝒚𝒂";
    els.sidebarLatency.textContent = `${ov.bot?.wsPing ?? "--"}ms`;
    els.sidebarUptime.textContent = `Uptime ${formatDuration(ov.bot?.uptimeMs || 0)}`;

    const gCount = ov.bot?.guildsCount || 0;
    const cov = state.detail?.coverage?.percentage ?? 0;
    els.heroStatBadge.textContent = `${gCount} ${gCount === 1 ? "Server" : "Servers"} Connected  ·  ${cov}% Coverage`;

    const guilds = ov.guilds || [];
    if (guilds.length === 0) {
      els.guildSelect.innerHTML = `<option value="">No servers available</option>`;
      if (els.topConsoleNavBtn) els.topConsoleNavBtn.textContent = "Server Console";
      if (els.sidebarGuildName) els.sidebarGuildName.textContent = "No Server";
      if (els.sidebarGuildStats) els.sidebarGuildStats.textContent = "0 members";
      if (els.sidebarCoverageBadge) els.sidebarCoverageBadge.textContent = "0% Coverage";
      if (els.sidebarGuildAvatar) els.sidebarGuildAvatar.textContent = "--";
    } else {
      els.guildSelect.innerHTML = guilds
        .map(
          (g) =>
            `<option value="${esc(g.id)}" ${g.id === state.selectedGuildId ? "selected" : ""}>${esc(g.name)} (${g.memberCount})</option>`
        )
        .join("");

      const activeG = guilds.find((g) => g.id === state.selectedGuildId) || guilds[0];
      if (activeG) {
        if (els.topConsoleNavBtn) els.topConsoleNavBtn.textContent = activeG.name;
        if (els.sidebarGuildName) els.sidebarGuildName.textContent = activeG.name;
        if (els.sidebarGuildStats) {
          els.sidebarGuildStats.textContent = `${activeG.memberCount} members · ${activeG.channelCount} ch`;
        }
        if (els.sidebarCoverageBadge) {
          els.sidebarCoverageBadge.textContent = `${state.detail?.coverage?.percentage ?? activeG.coveragePct ?? 0}% Coverage`;
        }
        if (els.sidebarGuildAvatar) {
          els.sidebarGuildAvatar.innerHTML = activeG.icon
            ? `<img src="${esc(activeG.icon)}" alt="" />`
            : esc(activeG.name.slice(0, 2).toUpperCase());
        }
      }
    }
  }

  function renderLoading() {
    els.mainContent.innerHTML = `
      <div class="kpi-grid">
        <div class="card kpi-card kpi-hero">
          <div class="skeleton-block" style="height:14px;width:45%"></div>
          <div class="skeleton-block" style="height:38px;width:55%"></div>
          <div class="skeleton-block" style="height:12px;width:75%"></div>
        </div>
        ${[0, 1, 2]
          .map(
            () => `
          <div class="card kpi-card">
            <div class="skeleton-block" style="height:14px;width:50%"></div>
            <div class="skeleton-block" style="height:28px;width:42%"></div>
            <div class="skeleton-block" style="height:12px;width:70%"></div>
          </div>`
          )
          .join("")}
      </div>
      <div class="charts-grid">
        <div class="card">
          <div class="skeleton-block" style="height:16px;width:36%;margin-bottom:16px"></div>
          <div class="skeleton-block" style="height:210px;width:100%"></div>
        </div>
        <div class="card">
          <div class="skeleton-block" style="height:16px;width:46%;margin-bottom:16px"></div>
          <div class="skeleton-block" style="height:210px;width:100%"></div>
        </div>
      </div>
      <div class="card">
        <div class="skeleton-block" style="height:16px;width:30%;margin-bottom:16px"></div>
        ${[0, 1, 2, 3].map(() => `<div class="skeleton-block" style="height:34px;width:100%;margin-bottom:10px"></div>`).join("")}
      </div>
    `;
  }

  function renderEmptyState(title = "No Server or Telemetry Found", desc = "No security events or active server configurations match this view yet.", ctaLabel = "Reload Data") {
    els.mainContent.innerHTML = `
      <div class="state-panel">
        <h2 class="state-title">${esc(title)}</h2>
        <p class="state-desc">${esc(desc)}</p>
        <button id="emptyCtaBtn" type="button" class="btn btn-primary">${esc(ctaLabel)}</button>
      </div>
    `;
    document.getElementById("emptyCtaBtn")?.addEventListener("click", () => {
      state.viewMode = "live";
      state.categoryFilter = "all";
      state.statusFilter = "all";
      state.searchQuery = "";
      syncSegmentedUI(els.viewStateSwitcher, "state", "live");
      loadDashboardData();
    });
  }

  function renderErrorState(message) {
    els.mainContent.innerHTML = `
      <div class="state-panel is-error">
        <h2 class="state-title">Telemetry Connection Error</h2>
        <p class="state-desc">${esc(message || "Failed to fetch live bot state from the dashboard API.")}</p>
        <div class="action-strip">
          <button id="retryConnBtn" type="button" class="btn btn-primary">Retry Connection</button>
          <button id="resetModeBtn" type="button" class="btn btn-secondary">Return to Live View</button>
        </div>
      </div>
    `;
    document.getElementById("retryConnBtn")?.addEventListener("click", () => {
      state.viewMode = "live";
      syncSegmentedUI(els.viewStateSwitcher, "state", "live");
      loadDashboardData();
    });
    document.getElementById("resetModeBtn")?.addEventListener("click", () => {
      state.viewMode = "live";
      syncSegmentedUI(els.viewStateSwitcher, "state", "live");
      renderCurrentTab();
    });
  }

  function renderCurrentTab() {
    if (state.viewMode === "loading") return renderLoading();
    if (state.viewMode === "empty") {
      return renderEmptyState(
        "No Telemetry Records",
        "This server has no recorded incidents or filtered matches in the selected window.",
        "Return to Live Data"
      );
    }
    if (state.viewMode === "error") {
      return renderErrorState("Gateway or API endpoint returned an error response (503 Service Unavailable).");
    }
    if (state.errorMessage && !state.overview) {
      return renderErrorState(state.errorMessage);
    }
    if (!state.overview) return renderLoading();

    if (state.viewScreen === "servers") {
      return renderServersDirectory();
    }

    const guilds = state.overview.guilds || [];
    if (guilds.length === 0 && !["overview", "owner", "settings"].includes(state.activeTab)) {
      return renderEmptyState(
        "No Connected Discord Servers",
        "Invite the bot to a server and refresh to configure Anti-Nuke, AutoMod, Audio, and Backups."
      );
    }

    switch (state.activeTab) {
      case "owner":
        return window.ZoyaOwnerSuite?.renderOwnerDeck ? window.ZoyaOwnerSuite.renderOwnerDeck() : renderLoading();
      case "overview":
        return renderOverview();
      case "antinuke":
        return renderAntiNuke();
      case "whitelist":
        return renderWhitelist();
      case "automod":
        return renderAutoMod();
      case "blacklist":
        return window.ZoyaOwnerSuite?.renderBlacklist ? window.ZoyaOwnerSuite.renderBlacklist() : renderLoading();
      case "moderation":
        return renderModeration();
      case "roles":
        return renderRolesVerify();
      case "giveaways":
        return window.ZoyaOwnerSuite?.renderGiveaways ? window.ZoyaOwnerSuite.renderGiveaways() : renderLoading();
      case "welcome":
        return renderWelcomeStudio();
      case "announce":
        return renderAnnounce();
      case "music":
        return renderMusic();
      case "explorer":
        return window.ZoyaOwnerSuite?.renderExplorer ? window.ZoyaOwnerSuite.renderExplorer() : renderLoading();
      case "extra":
        return renderExtra();
      case "backups":
        return renderBackups();
      case "automation":
        return renderAutomation();
      case "settings":
        return renderWebsiteSettings();
      default:
        return renderOverview();
    }
  }

  function renderServersDirectory() {
    const ov = state.overview;
    const guilds = ov.guilds || [];
    const totalMembers = guilds.reduce((sum, g) => sum + Number(g.memberCount || 0), 0);
    const armedCount = guilds.filter((g) => g.antinukeEnabled).length;
    const musicLiveCount = guilds.filter((g) => g.musicActive).length;
    const q = (state.guildFilterQuery || "").trim().toLowerCase();
    const qf = state.guildQuickFilter || "all";
    const visibleGuilds = guilds.filter((g) => {
      if (q && !g.name.toLowerCase().includes(q) && !g.id.includes(q)) return false;
      if (qf === "unarmed") return !g.antinukeEnabled;
      if (qf === "music") return Boolean(g.musicActive || g.is247);
      if (qf === "locked") return Boolean(g.isLockedDown);
      return true;
    });

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🌸 All Connected Discord Servers (${guilds.length})</h2>
            <p class="card-subtitle">
              ${totalMembers.toLocaleString("en-US")} members · ${armedCount}/${guilds.length} Anti-Nuke armed · ${musicLiveCount} active music sessions
            </p>
          </div>
          <div class="action-strip">
            <input id="serverSearchInput" class="input-control" style="width:230px" placeholder="Search server name or ID..." value="${esc(state.guildFilterQuery)}" />
            <button id="dirOwnerDeckBtn" type="button" class="btn btn-primary btn-sm">👑 Bot Owner Deck</button>
          </div>
        </div>

        <div class="table-toolbar" style="margin-bottom:0">
          <div class="filter-pills" id="guildQuickFilterPills">
            <button type="button" class="pill-btn ${qf === "all" ? "active" : ""}" data-gqf="all">All (${guilds.length})</button>
            <button type="button" class="pill-btn ${qf === "unarmed" ? "active" : ""}" data-gqf="unarmed">Needs Protection (${guilds.filter((g) => !g.antinukeEnabled).length})</button>
            <button type="button" class="pill-btn ${qf === "music" ? "active" : ""}" data-gqf="music">Music / 24-7 (${guilds.filter((g) => g.musicActive || g.is247).length})</button>
            <button type="button" class="pill-btn ${qf === "locked" ? "active" : ""}" data-gqf="locked">Locked (${guilds.filter((g) => g.isLockedDown).length})</button>
          </div>
          <div class="action-strip">
            <button id="dirArmAllBtn" type="button" class="btn btn-secondary btn-sm">Arm Security (All Servers)</button>
            <button id="dirBroadcastBtn" type="button" class="btn btn-secondary btn-sm">Global Broadcast</button>
          </div>
        </div>
      </section>

      ${
        guilds.length === 0
          ? `<div class="state-panel">
               <h2 class="state-title">No Shared Servers Yet</h2>
               <p class="state-desc">Invite the bot to any Discord server and refresh to view and configure it here.</p>
             </div>`
          : visibleGuilds.length === 0
          ? `<div class="state-panel">
               <h2 class="state-title">No Matching Servers</h2>
               <p class="state-desc">No shared servers match this filter.</p>
             </div>`
          : `<section class="server-grid" aria-label="Shared Servers List">
               ${visibleGuilds
                 .map((g) => {
                   const cov = Number(g.coveragePct || 0);
                   const isSelected = g.id === state.selectedGuildId;
                   return `
                 <article class="server-card" data-open-guild="${esc(g.id)}" tabindex="0" role="button" aria-label="Open console for ${esc(g.name)}">
                   <div class="server-card-top">
                     <div class="server-avatar-lg">
                       ${g.icon ? `<img src="${esc(g.icon)}" alt="" />` : esc(g.name.slice(0, 2).toUpperCase())}
                     </div>
                     <div class="server-card-info">
                       <div class="server-card-name">${esc(g.name)}</div>
                       <div class="server-card-id mono">ID ${esc(g.id)}${g.ownerTag ? ` · ${esc(g.ownerTag)}` : ""}</div>
                     </div>
                     ${
                       g.isLockedDown
                         ? `<span class="badge badge-down">LOCKDOWN</span>`
                         : `<span class="badge ${cov >= 85 ? "badge-up" : "badge-accent"}">${cov}%</span>`
                     }
                   </div>

                   <div class="server-metrics-row">
                     <div class="server-metric-cell">
                       <span class="server-metric-val">${Number(g.memberCount || 0).toLocaleString("en-US")}</span>
                       <span class="server-metric-lbl">Members</span>
                     </div>
                     <div class="server-metric-cell">
                       <span class="server-metric-val">${Number(g.channelCount || 0)}</span>
                       <span class="server-metric-lbl">Channels</span>
                     </div>
                     <div class="server-metric-cell">
                       <span class="server-metric-val">${Number(g.logsCount || 0)}/25</span>
                       <span class="server-metric-lbl">Audit Logs</span>
                     </div>
                   </div>

                   <div class="server-card-foot" style="flex-wrap:wrap">
                     <div class="action-strip" style="gap:6px">
                       <span class="badge ${g.antinukeEnabled ? "badge-accent" : "badge-neutral"}">Anti-Nuke ${g.antinukeEnabled ? "ON" : "OFF"}</span>
                       <span class="badge ${g.automodEnabled ? "badge-up" : "badge-neutral"}">AutoMod ${g.automodEnabled ? "ON" : "OFF"}</span>
                       ${g.musicActive ? `<span class="badge badge-accent">MUSIC LIVE</span>` : ""}
                     </div>
                     <div class="action-strip" style="gap:6px">
                       <button type="button" class="btn btn-secondary btn-sm" data-quick-arm-guild="${esc(g.id)}" title="1-Click Arm Anti-Nuke, AutoMod & Logs">Quick Arm</button>
                       <span class="btn ${isSelected ? "btn-white" : "btn-secondary"} btn-sm">Open</span>
                     </div>
                   </div>
                 </article>`;
                 })
                 .join("")}
             </section>`
      }
    `;

    document.getElementById("dirOwnerDeckBtn")?.addEventListener("click", () => {
      state.ownerSubTab = "identity";
      enterServer(state.selectedGuildId || guilds[0]?.id, "owner", { scroll: false });
    });
    document.getElementById("dirBroadcastBtn")?.addEventListener("click", () => {
      state.ownerSubTab = "broadcast";
      enterServer(state.selectedGuildId || guilds[0]?.id, "owner", { scroll: false });
    });
    document.getElementById("dirArmAllBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("dirArmAllBtn");
      btn.disabled = true;
      btn.textContent = "Arming All...";
      try {
        const res = await api("/api/owner/bulk-action", { method: "POST", body: { action: "arm_all", preset: "balanced" } });
        toast(res.message || "Armed protection across all servers.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "Arm Security (All Servers)";
      }
    });

    document.getElementById("guildQuickFilterPills")?.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        state.guildQuickFilter = b.dataset.gqf;
        renderServersDirectory();
      });
    });

    document.getElementById("serverSearchInput")?.addEventListener("input", (e) => {
      state.guildFilterQuery = e.target.value;
      const needle = state.guildFilterQuery.trim().toLowerCase();
      document.querySelectorAll("[data-open-guild]").forEach((card) => {
        const gObj = guilds.find((item) => item.id === card.dataset.openGuild);
        const hay = `${gObj?.name || ""} ${gObj?.id || ""} ${gObj?.ownerTag || ""}`.toLowerCase();
        card.style.display = !needle || hay.includes(needle) ? "" : "none";
      });
    });

    document.querySelectorAll("[data-quick-arm-guild]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        btn.disabled = true;
        btn.textContent = "Arming...";
        try {
          const r = await api(`/api/owner/guild/${btn.dataset.quickArmGuild}/action`, { method: "POST", body: { action: "quick_setup" } });
          toast(r.message || "Quick setup complete.");
          loadDashboardData({ silent: true });
        } catch (err) {
          toast(err.message, "error");
          btn.disabled = false;
          btn.textContent = "Quick Arm";
        }
      });
    });

    document.querySelectorAll("[data-open-guild]").forEach((card) => {
      const openFn = () => enterServer(card.dataset.openGuild, "overview", { scroll: false });
      card.addEventListener("click", openFn);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openFn();
        }
      });
    });
  }

  function renderOverview() {
    const ov = state.overview;
    const d = state.detail;
    const hero = ov.kpis.hero;
    const supporting = ov.kpis.supporting || [];
    const trend = ov.trendSeries || [];
    const breakdown = ov.categoryBreakdown || [];
    const events = ov.events || [];
    const maxBar = Math.max(1, ...breakdown.map((b) => b.count));
    const logsCount = d ? Object.values(d.logs || {}).filter(Boolean).length : 0;

    els.mainContent.innerHTML = `
      ${
        d
          ? `<div class="breadcrumb-bar">
               <div class="breadcrumb-trail">
                 <button type="button" class="breadcrumb-link" id="ovBackAllBtn">All Servers</button>
                 <span>›</span>
                 <strong>${esc(d.guild.name)}</strong>
                 <span class="mono" style="color:var(--text-muted)">(${esc(d.guild.id)})</span>
               </div>
               <div class="action-strip">
                 <button type="button" class="btn btn-primary btn-sm" id="ovQuickSetupBtn">🌸 1-Click Protect Server</button>
                 <button type="button" class="btn ${d.guild.isLockedDown ? "btn-secondary" : "btn-danger"} btn-sm" id="ovLockdownBtn">${d.guild.isLockedDown ? "Lift Lockdown" : "Emergency Lockdown"}</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="ovDeployLogsBtn">Deploy 25 Logs (${logsCount}/25)</button>
               </div>
             </div>`
          : ""
      }

      <section class="kpi-grid" aria-label="Key Performance Indicators">
        <div class="card kpi-card kpi-hero">
          <div class="kpi-label">
            <span>${esc(hero.label)}</span>
            <span class="badge badge-accent">${esc(hero.subValue)}</span>
          </div>
          <div class="kpi-value">${esc(hero.value)}</div>
          <div class="kpi-meta">
            <span class="${hero.trend === "up" ? "delta-up" : "delta-down"}">${esc(hero.comparison)}</span>
            <span class="kpi-sub">Target 100%</span>
          </div>
        </div>
        ${supporting
          .map(
            (k) => `
          <div class="card kpi-card">
            <div class="kpi-label"><span>${esc(k.label)}</span></div>
            <div class="kpi-value">${esc(k.value)}</div>
            <div class="kpi-meta">
              <span class="${k.trend === "up" ? "delta-up" : "delta-down"}">${esc(k.comparison)}</span>
              <span class="kpi-sub">${esc(k.subValue)}</span>
            </div>
          </div>`
          )
          .join("")}
      </section>

      ${
        d
          ? `<section class="card">
               <div class="card-header" style="margin-bottom:12px">
                 <div>
                   <h2 class="card-title">Easy Quick Jump &amp; Live Status</h2>
                   <p class="card-subtitle">Jump directly to any server module or Bot Owner global control</p>
                 </div>
                 <button type="button" class="btn btn-secondary btn-sm" data-ov-jump="owner">👑 Bot Owner Deck</button>
               </div>
               <div class="quick-wizard-grid">
                 <button type="button" class="quick-action-tile" data-ov-jump="antinuke">
                   <div class="quick-action-head"><span>Anti-Nuke Defense</span><span class="badge ${d.antinuke?.enabled ? "badge-up" : "badge-neutral"}">${d.antinuke?.enabled ? "ARMED" : "OFF"}</span></div>
                   <div class="quick-action-desc">39 security sentries &amp; auto-recovery</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="automod">
                   <div class="quick-action-head"><span>AutoMod Shield</span><span class="badge ${d.automod?.config?.enabled ? "badge-up" : "badge-neutral"}">${d.automod?.config?.enabled ? "ON" : "OFF"}</span></div>
                   <div class="quick-action-desc">Spam, invite, scam link &amp; mention guard</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="blacklist">
                   <div class="quick-action-head"><span>Blacklist &amp; Words</span><span class="badge badge-accent">${(d.blacklist?.users?.length || 0) + (d.blacklist?.words?.length || 0)} Rules</span></div>
                   <div class="quick-action-desc">Blocked users, words &amp; quarantine</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="music">
                   <div class="quick-action-head"><span>Music &amp; Voice</span><span class="badge ${d.music?.playing ? "badge-accent" : "badge-neutral"}">${d.music?.playing ? "PLAYING" : "IDLE"}</span></div>
                   <div class="quick-action-desc">Stream music, DSP filters &amp; Owner VC</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="giveaways">
                   <div class="quick-action-head"><span>Events &amp; Giveaways</span><span class="badge badge-accent">${(d.giveaways || []).filter((g) => !g.ended).length} Live</span></div>
                   <div class="quick-action-desc">Launch giveaways, temp roles &amp; warnings</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="explorer">
                   <div class="quick-action-head"><span>Server Explorer</span><span class="badge badge-neutral">${d.channels?.length || 0} Ch · ${d.roles?.length || 0} Roles</span></div>
                   <div class="quick-action-desc">Browse &amp; edit channels, roles &amp; members</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="welcome">
                   <div class="quick-action-head"><span>Welcome &amp; Bye</span><span class="badge ${d.automation?.welcome?.enabled ? "badge-up" : "badge-neutral"}">${d.automation?.welcome?.enabled ? "ACTIVE" : "OFF"}</span></div>
                   <div class="quick-action-desc">Edit join/leave cards with live preview</div>
                 </button>
                 <button type="button" class="quick-action-tile" data-ov-jump="backups">
                   <div class="quick-action-head"><span>Backups &amp; 25 Logs</span><span class="badge badge-accent">${d.backups?.length || 0} Snaps</span></div>
                   <div class="quick-action-desc">Full server snapshots &amp; ${logsCount}/25 log feeds</div>
                 </button>
               </div>
             </section>`
          : ""
      }

      <section class="charts-grid" aria-label="Telemetry Charts">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Security Activity Trend</h2>
              <p class="card-subtitle">${state.range === "24h" ? "Two-hour intervals across past 24 hours" : "Daily intercepted events and recoveries across past 7 days"}</p>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-line" style="background:var(--accent)"></span>Intercepted</span>
              <span class="legend-item"><span class="legend-line" style="background:var(--text-muted)"></span>Recovered</span>
            </div>
          </div>
          <div id="lineChartContainer" class="line-chart-wrap"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Events by Module</h2>
              <p class="card-subtitle">Cumulative telemetry distribution</p>
            </div>
          </div>
          <div class="bar-list">
            ${breakdown
              .map((b, idx) => {
                const pct = Math.round((b.count / maxBar) * 100);
                return `
                  <div class="bar-row">
                    <div class="bar-head">
                      <span class="bar-label">${esc(b.label)}</span>
                      <span class="bar-count">${b.count}</span>
                    </div>
                    <div class="bar-track">
                      <div class="bar-fill ${idx > 1 ? "muted" : ""}" style="width:${b.count > 0 ? Math.max(4, pct) : 0}%"></div>
                    </div>
                  </div>`;
              })
              .join("")}
          </div>
        </div>
      </section>

      <section class="card" aria-label="Audit and Security Ledger">
        <div class="card-header">
          <div>
            <h2 class="card-title">Audit &amp; Security Ledger</h2>
            <p class="card-subtitle">Live enforcement, snapshot, and moderation records</p>
          </div>
        </div>

        <div class="table-toolbar">
          <div class="filter-pills" id="catFilterPills">
            ${["all", "antinuke", "automod", "moderation", "backup", "system"]
              .map(
                (c) =>
                  `<button type="button" class="pill-btn ${state.categoryFilter === c ? "active" : ""}" data-cat="${c}">${
                    c === "all" ? "All" : c === "antinuke" ? "Anti-Nuke" : c === "automod" ? "AutoMod" : c.charAt(0).toUpperCase() + c.slice(1)
                  }</button>`
              )
              .join("")}
          </div>
          <input id="eventSearchInput" class="input-control search-input" type="search" placeholder="Search event, target, or operator" value="${esc(state.searchQuery)}" />
        </div>

        ${
          events.length === 0
            ? `<div class="state-panel" style="padding:32px 16px;border-style:dashed">
                <div class="state-title" style="font-size:14px">No Matching Audit Events</div>
                <p class="state-desc" style="margin-bottom:4px">Security actions, Anti-Nuke blocks, AutoMod filters, and snapshot updates appear here automatically.</p>
               </div>`
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Server</th>
                      <th>Module</th>
                      <th>Event</th>
                      <th>Target</th>
                      <th>Operator</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .map((ev) => {
                        const st = ev.status.toLowerCase();
                        const badgeCls =
                          st === "blocked" || st === "failed"
                            ? "badge-down"
                            : st === "restored" || st === "delivered"
                              ? "badge-up"
                              : st === "armed"
                                ? "badge-accent"
                                : "badge-neutral";
                        return `
                          <tr>
                            <td class="mono">${esc(formatTime(ev.timestamp))}</td>
                            <td>${esc(ev.guildName)}</td>
                            <td class="mono">${esc(ev.category)}</td>
                            <td class="td-strong">${esc(ev.action)}</td>
                            <td class="mono">${esc(ev.target)}</td>
                            <td>${esc(ev.operator)}</td>
                            <td><span class="badge ${badgeCls}">${esc(ev.status)}</span></td>
                          </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </section>
    `;

    drawLineChart(document.getElementById("lineChartContainer"), trend);

    document.getElementById("ovBackAllBtn")?.addEventListener("click", () => showServersDirectory({ scroll: false }));
    document.querySelectorAll("[data-ov-jump]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.ovJump, { scroll: false }));
    });
    document.getElementById("ovQuickSetupBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("ovQuickSetupBtn");
      btn.disabled = true;
      btn.textContent = "Arming...";
      try {
        const res = await api(`/api/guild/${d.guild.id}/quick-setup`, {
          method: "POST",
          body: { preset: "balanced", deployRoles: true, deployLogs: true, prefixPack: true }
        });
        toast(res.message || "Server fully armed.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "🌸 1-Click Protect Server";
      }
    });
    document.getElementById("ovLockdownBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/lockdown`, { method: "POST", body: { enable: !d.guild.isLockedDown } });
        toast(d.guild.isLockedDown ? "Lockdown lifted." : "Emergency lockdown active.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });
    document.getElementById("ovDeployLogsBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("ovDeployLogsBtn");
      btn.disabled = true;
      btn.textContent = "Deploying Logs...";
      try {
        const res = await api(`/api/guild/${d.guild.id}/logs/auto-deploy`, { method: "POST", body: {} });
        toast(res.message || "Deployed 25 log channels.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
      }
    });

    document.getElementById("catFilterPills")?.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.categoryFilter = btn.dataset.cat;
        loadDashboardData({ silent: true });
      });
    });

    const searchInput = document.getElementById("eventSearchInput");
    let searchTimer = null;
    searchInput?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadDashboardData({ silent: true }), 220);
    });
  }

  function drawLineChart(container, series) {
    if (!container) return;
    if (!series || series.length === 0) {
      container.innerHTML = `<div class="state-panel" style="height:100%;justify-content:center">No time-series data available</div>`;
      return;
    }

    const W = 720;
    const H = 220;
    const padL = 36;
    const padR = 16;
    const padT = 14;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxVal = Math.max(4, ...series.map((d) => Math.max(d.blocked || 0, d.recovered || d.restored || 0)));
    const yTicks = 4;

    const xFor = (i) => padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
    const yFor = (v) => padT + plotH - (v / maxVal) * plotH;

    const blockedPts = series.map((d, i) => [xFor(i), yFor(d.blocked || 0)]);
    const restoredPts = series.map((d, i) => [xFor(i), yFor(d.restored || 0)]);

    const toPath = (pts) => pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

    let gridLines = "";
    for (let t = 0; t <= yTicks; t++) {
      const val = Math.round((maxVal * t) / yTicks);
      const y = yFor(val);
      gridLines += `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 3" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#656775" font-size="10" font-family="JetBrains Mono, monospace">${val}</text>
      `;
    }

    let xLabels = "";
    const step = series.length > 8 ? 2 : 1;
    series.forEach((d, i) => {
      if (i % step === 0 || i === series.length - 1) {
        xLabels += `<text x="${xFor(i)}" y="${H - 6}" text-anchor="middle" fill="#656775" font-size="10" font-family="JetBrains Mono, monospace">${esc(d.label)}</text>`;
      }
    });

    const cs = getComputedStyle(document.documentElement);
    const accentStroke = cs.getPropertyValue("--accent").trim() || "#ff9ec6";
    const mutedStroke = cs.getPropertyValue("--text-muted").trim() || "#b08b9d";
    const bgFill = cs.getPropertyValue("--bg-panel").trim() || "#170d14";

    const dotsBlocked = blockedPts
      .map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${esc(bgFill)}" stroke="${esc(accentStroke)}" stroke-width="1.8" />`)
      .join("");
    const dotsRestored = restoredPts
      .map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.5" fill="${esc(bgFill)}" stroke="${esc(mutedStroke)}" stroke-width="1.5" />`)
      .join("");

    const hoverCols = series
      .map((d, i) => {
        const colW = plotW / Math.max(1, series.length);
        const rx = Math.max(padL, xFor(i) - colW / 2);
        return `<rect class="chart-hover-col" data-idx="${i}" x="${rx}" y="${padT}" width="${colW}" height="${plotH}" fill="transparent" />`;
      })
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="line-chart-svg" preserveAspectRatio="none">
        ${gridLines}
        ${xLabels}
        <path d="${toPath(restoredPts)}" fill="none" stroke="${esc(mutedStroke)}" stroke-width="1.6" />
        <path d="${toPath(blockedPts)}" fill="none" stroke="${esc(accentStroke)}" stroke-width="2.2" />
        ${dotsRestored}
        ${dotsBlocked}
        <line id="chartHoverGuide" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="rgba(255,255,255,0.16)" stroke-width="1" visibility="hidden" />
        ${hoverCols}
      </svg>
      <div id="chartTooltip" class="chart-tooltip hidden"></div>
    `;

    const guide = container.querySelector("#chartHoverGuide");
    const tooltip = container.querySelector("#chartTooltip");

    container.querySelectorAll(".chart-hover-col").forEach((col) => {
      col.addEventListener("mouseenter", () => {
        const idx = Number(col.dataset.idx);
        const item = series[idx];
        const cx = xFor(idx);
        guide.setAttribute("x1", cx);
        guide.setAttribute("x2", cx);
        guide.setAttribute("visibility", "visible");

        tooltip.innerHTML = `
          <div class="chart-tooltip-title">${esc(item.label)}</div>
          <div class="chart-tooltip-row"><span>Intercepted</span><span>${item.blocked}</span></div>
          <div class="chart-tooltip-row"><span>Recovered</span><span>${item.restored}</span></div>
        `;
        tooltip.classList.remove("hidden");
        const pct = (cx / W) * 100;
        tooltip.style.left = pct > 68 ? "auto" : `calc(${pct}% + 12px)`;
        tooltip.style.right = pct > 68 ? `calc(${100 - pct}% + 12px)` : "auto";
        tooltip.style.top = "12px";
      });
    });

    container.addEventListener("mouseleave", () => {
      guide?.setAttribute("visibility", "hidden");
      tooltip?.classList.add("hidden");
    });
  }

  function renderAntiNuke() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server from the console bar to configure Anti-Nuke protections.");
    const an = d.antinuke;
    const textChannels = d.channels.filter((c) => c.type === "text");

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Anti-Nuke Defense Matrix</h2>
            <p class="card-subtitle">${esc(d.guild.name)} — ${an.enabled ? "Armed and enforcing real-time intercepts" : "Currently disarmed"}</p>
          </div>
          <div class="action-strip">
            <span class="badge ${an.enabled ? "badge-accent" : "badge-neutral"}">${an.enabled ? "ARMED" : "DISARMED"}</span>
            <button id="anToggleMaster" type="button" class="btn ${an.enabled ? "btn-danger" : "btn-primary"}">
              ${an.enabled ? "Disarm Anti-Nuke" : "Arm Anti-Nuke"}
            </button>
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label class="field-label" for="anPunishment">Enforcement Action</label>
            <select id="anPunishment" class="select-control">
              <option value="ban" ${an.punishment === "ban" ? "selected" : ""}>Role Strip + Ban + 7d Purge</option>
              <option value="kick" ${an.punishment === "kick" ? "selected" : ""}>Role Strip + Kick</option>
              <option value="timeout" ${an.punishment === "timeout" ? "selected" : ""}>Role Strip + 28d Timeout</option>
              <option value="quarantine" ${an.punishment === "quarantine" ? "selected" : ""}>Role Strip + Quarantine Cage</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="anPreset">Sensitivity Preset</label>
            <select id="anPreset" class="select-control">
              <option value="strict" ${an.preset === "strict" ? "selected" : ""}>Instant Zero-Tolerance (1 action)</option>
              <option value="balanced" ${an.preset === "balanced" ? "selected" : ""}>Balanced Guard (2 actions / 10s)</option>
              <option value="relaxed" ${an.preset === "relaxed" ? "selected" : ""}>Relaxed Staff (3 actions / 10s)</option>
              <option value="custom" ${an.preset === "custom" ? "selected" : ""}>Custom Thresholds</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="anChannelThresh">Channel Threshold</label>
            <input id="anChannelThresh" type="number" min="1" max="10" class="input-control mono" value="${an.limits.channelThreshold}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="anRoleThresh">Role Threshold</label>
            <input id="anRoleThresh" type="number" min="1" max="10" class="input-control mono" value="${an.limits.roleThreshold}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="anWindowSec">Rate Window (sec)</label>
            <input id="anWindowSec" type="number" min="3" max="60" class="input-control mono" value="${an.limits.timeWindowSec}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="anLogChannel">Audit Log Channel</label>
            <select id="anLogChannel" class="select-control">
              <option value="">None / Auto-detect</option>
              ${textChannels
                .map((c) => `<option value="${esc(c.id)}" ${an.logChannel === c.id ? "selected" : ""}>#${esc(c.name)}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="action-strip" style="margin-top:18px;padding-top:16px;border-top:1px solid var(--border-hairline)">
          <button id="anSavePolicyBtn" type="button" class="btn btn-primary">Save Policy</button>
          <button id="anRepairRolesBtn" type="button" class="btn btn-secondary">Sync 6 Branded Security Roles</button>
          <button id="anLockdownBtn" type="button" class="btn ${d.guild.isLockedDown ? "btn-secondary" : "btn-danger"}">
            ${d.guild.isLockedDown ? "Lift Emergency Lockdown" : "Activate Emergency Lockdown"}
          </button>
          <span class="badge ${d.everyoneRiskyPerms.length === 0 ? "badge-up" : "badge-down"}">
            @everyone: ${d.everyoneRiskyPerms.length === 0 ? "Clean" : d.everyoneRiskyPerms.join(", ")}
          </span>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">14 Sentry Vectors</h2>
            <p class="card-subtitle">Toggle individual protection layers</p>
          </div>
        </div>
        <div class="shield-grid">
          ${an.shieldDefs
            .map(
              (s) => `
            <div class="shield-item">
              <div class="shield-info">
                <div class="shield-title">${esc(s.label.replace(/`/g, ""))}</div>
                <div class="shield-desc">${esc(s.desc)}</div>
              </div>
              <label class="switch">
                <input type="checkbox" data-an-shield="${esc(s.key)}" ${an.shields[s.key] ? "checked" : ""} />
                <span class="switch-slider"></span>
              </label>
            </div>`
            )
            .join("")}
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">6 Security Defense Roles</h2>
              <p class="card-subtitle">Bot-branded permission hierarchy</p>
            </div>
          </div>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Purpose</th>
                  <th>Perms</th>
                  <th>Members</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                ${an.securityRoles
                  .map(
                    (r) => `
                  <tr>
                    <td class="td-strong">${esc(r.name || `${r.target} (Pending)`)}</td>
                    <td>${esc(r.label)}</td>
                    <td class="mono">${r.permissionCount}</td>
                    <td class="mono">${r.members}</td>
                    <td><span class="badge ${r.deployed ? "badge-up" : "badge-warn"}">${r.deployed ? "Deployed" : "Pending"}</span></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Trusted Whitelist &amp; Extra Owners</h2>
              <p class="card-subtitle">${an.whitelist.length} Whitelisted Users/Bots · ${an.extraOwners.length} Designated Extra Owners</p>
            </div>
            <button id="openWhitelistTabBtn" type="button" class="btn btn-primary btn-sm">Open Whitelist &amp; Member Search</button>
          </div>

          <div class="wl-user-list">
            ${
              an.extraOwners.length === 0 && an.whitelist.length === 0
                ? `<div class="kpi-sub">No extra owners or whitelisted entries yet. Click above to search Discord members by name and whitelist cleanly.</div>`
                : [...an.extraOwners.slice(0, 3).map((id) => ({ id, kind: "Extra Owner" })), ...an.whitelist.slice(0, 4).map((id) => ({ id, kind: "Whitelist" }))]
                    .map(({ id, kind }) => {
                      const info = formatResolvedMember(id, d);
                      return `
                      <div class="wl-user-row">
                        <div class="member-option-left">
                          <div class="member-option-avatar">${info.avatar ? `<img src="${esc(info.avatar)}" alt="" />` : esc((info.displayName || "U").slice(0, 2).toUpperCase())}</div>
                          <div class="member-option-meta">
                            <div class="member-option-name">${esc(info.displayName)} ${info.bot ? `<span class="badge badge-accent">BOT</span>` : ""}</div>
                            <div class="member-option-sub">${esc(info.tag)} · ID ${esc(info.id)}</div>
                          </div>
                        </div>
                        <span class="badge ${kind === "Extra Owner" ? "badge-warn" : "badge-up"}">${esc(kind)}</span>
                      </div>`;
                    })
                    .join("")
            }
          </div>
        </div>
      </section>
    `;

    document.getElementById("anToggleMaster")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/antinuke`, {
          method: "POST",
          body: { enabled: !an.enabled }
        });
        toast(`Anti-Nuke ${!an.enabled ? "armed" : "disarmed"}.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("anPreset")?.addEventListener("change", (e) => {
      const p = an.presets[e.target.value];
      if (p) {
        document.getElementById("anChannelThresh").value = p.channelThreshold;
        document.getElementById("anRoleThresh").value = p.roleThreshold;
        document.getElementById("anWindowSec").value = p.timeWindowSec;
      }
    });

    document.getElementById("anSavePolicyBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/antinuke`, {
          method: "POST",
          body: {
            punishment: document.getElementById("anPunishment").value,
            logChannel: document.getElementById("anLogChannel").value || null,
            limits: {
              channelThreshold: Number(document.getElementById("anChannelThresh").value) || 1,
              roleThreshold: Number(document.getElementById("anRoleThresh").value) || 1,
              timeWindowSec: Number(document.getElementById("anWindowSec").value) || 10
            }
          }
        });
        toast("Anti-Nuke policy saved.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("anRepairRolesBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/antinuke/repair-roles`, { method: "POST" });
        toast("Synced 6 security roles and hardened @everyone.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("anLockdownBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/lockdown`, {
          method: "POST",
          body: { enable: !d.guild.isLockedDown }
        });
        toast(d.guild.isLockedDown ? "Emergency lockdown lifted." : "Emergency lockdown activated.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-an-shield]").forEach((chk) => {
      chk.addEventListener("change", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/antinuke`, {
            method: "POST",
            body: { shields: { [chk.dataset.anShield]: chk.checked } }
          });
          toast(`Updated shield: ${chk.dataset.anShield}`);
          loadDashboardData({ silent: true });
        } catch (e) {
          chk.checked = !chk.checked;
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("openWhitelistTabBtn")?.addEventListener("click", () => switchTab("whitelist", { scroll: false }));
  }

  function renderWhitelist() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to search members and manage Whitelist access.");
    const an = d.antinuke;
    const members = d.members || [];

    const renderAccessRows = (ids, rmAttr, emptyText) => {
      if (!ids || ids.length === 0) {
        return `<div style="color:var(--text-secondary);font-size:13.5px;padding:8px 0">${esc(emptyText)}</div>`;
      }
      return `<div class="wl-user-list">
        ${ids
          .map((uid) => {
            const info = formatResolvedMember(uid, d);
            return `
            <div class="wl-user-row">
              <div class="member-option-left">
                <div class="member-option-avatar">
                  ${info.avatar ? `<img src="${esc(info.avatar)}" alt="" />` : esc((info.displayName || "U").slice(0, 2).toUpperCase())}
                </div>
                <div class="member-option-meta">
                  <div class="member-option-name">
                    <span>${esc(info.displayName)}</span>
                    ${info.bot ? `<span class="badge badge-accent">BOT</span>` : ""}
                  </div>
                  <div class="member-option-sub">${esc(info.tag)} · ID ${esc(info.id)}</div>
                </div>
              </div>
              <button type="button" class="btn btn-danger btn-sm" ${rmAttr}="${esc(uid)}">Remove</button>
            </div>`;
          })
          .join("")}
      </div>`;
    };

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Discord Member Lookup &amp; Access Grant</h2>
            <p class="card-subtitle">Type any username or prefix (for example: "de" to find devil) to inspect full IDs and grant access</p>
          </div>
          <button id="wlSyncMembersBtn" type="button" class="btn btn-secondary btn-sm">Sync All Server Members</button>
        </div>

        <div class="action-strip" style="align-items:flex-start">
          <div class="member-picker-wrap" style="flex:1;min-width:260px">
            <input id="addWhitelistId" class="input-control" autocomplete="off" placeholder="Search member by name, tag, or paste 17-20 digit ID (e.g. de)..." />
            <div id="wlMemberDropdown" class="member-dropdown hidden"></div>
          </div>
          <button id="addWhitelistBtn" type="button" class="btn btn-primary">Add to Whitelist</button>
          <button id="addExtraOwnerBtn" type="button" class="btn btn-secondary">Add Extra Owner</button>
          <button id="addServerNoPrefixBtn" type="button" class="btn btn-secondary">+ No-Prefix VIP</button>
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Security Whitelist (${an.whitelist.length})</h2>
              <p class="card-subtitle">Bypass Anti-Nuke containment checks for trusted staff and partner bots</p>
            </div>
          </div>
          ${renderAccessRows(an.whitelist, "data-rm-wl", "No whitelisted users or bots configured.")}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Extra Owners (${an.extraOwners.length})</h2>
              <p class="card-subtitle">Full Anti-Nuke immunity and console bypass privileges</p>
            </div>
          </div>
          ${renderAccessRows(an.extraOwners, "data-rm-eo", "No designated extra owners.")}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Server No-Prefix VIPs (${(d.noPrefixUsers || []).length})</h2>
            <p class="card-subtitle">Members who can run commands without typing prefix in ${esc(d.guild.name)} (Bot Owner control)</p>
          </div>
          <button id="openOwnerNpBtn" type="button" class="btn btn-secondary btn-sm">Manage Global No-Prefix VIPs</button>
        </div>
        ${renderAccessRows(d.noPrefixUsers || [], "data-rm-srvnp", "No server-only No-Prefix VIPs added yet.")}
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">All Server Members &amp; Full Discord IDs (${members.length})</h2>
            <p class="card-subtitle">Browse or filter every member in ${esc(d.guild.name)} with one-click Whitelist and Extra Owner actions</p>
          </div>
          <input id="wlRosterFilter" class="input-control" style="width:260px" placeholder="Filter roster by name or ID..." />
        </div>

        <div class="table-scroll" style="max-height:420px">
          ${
            members.length === 0
              ? `<div style="color:var(--text-secondary);font-size:13.5px">No members cached yet. Click "Sync All Server Members" above to fetch them.</div>`
              : `<table class="data-table">
                  <thead>
                    <tr><th>Member</th><th>Username</th><th>Full Discord ID</th><th>Type / Role</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    ${members
                      .map((m) => {
                        const inWl = an.whitelist.includes(m.id);
                        const inEo = an.extraOwners.includes(m.id);
                        return `
                        <tr data-wl-member-row="${esc(`${m.displayName} ${m.username} ${m.globalName} ${m.tag} ${m.id}`.toLowerCase())}">
                          <td class="td-strong">
                            <div class="member-option-left">
                              <div class="member-option-avatar" style="width:28px;height:28px;font-size:11px">
                                ${m.avatar ? `<img src="${esc(m.avatar)}" alt="" />` : esc((m.displayName || "U").slice(0, 2).toUpperCase())}
                              </div>
                              <span>${esc(m.displayName)}</span>
                            </div>
                          </td>
                          <td class="mono">${esc(m.tag)}</td>
                          <td class="mono td-strong">${esc(m.id)}</td>
                          <td>
                            <span class="badge ${m.bot ? "badge-accent" : "badge-neutral"}">${m.bot ? "BOT" : "USER"}</span>
                            ${m.highestRole ? `<span class="badge badge-neutral">${esc(m.highestRole)}</span>` : ""}
                          </td>
                          <td>
                            <div class="action-strip">
                              <button type="button" class="btn ${inWl ? "btn-danger" : "btn-secondary"} btn-sm" data-quick-wl="${esc(m.id)}">${inWl ? "Remove WL" : "+ Whitelist"}</button>
                              <button type="button" class="btn ${inEo ? "btn-danger" : "btn-secondary"} btn-sm" data-quick-eo="${esc(m.id)}">${inEo ? "Remove EO" : "+ Extra Owner"}</button>
                            </div>
                          </td>
                        </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </section>
    `;

    attachMemberAutocomplete("addWhitelistId", "wlMemberDropdown", d);

    const updateAccess = async (kind, id, remove = false) => {
      if (!/^\d{17,20}$/.test(id)) return toast("Select a member from the dropdown or enter a valid 17-20 digit ID.", "error");
      try {
        if (kind === "wl") {
          const next = remove ? an.whitelist.filter((x) => x !== id) : [...new Set([...an.whitelist, id])];
          await api(`/api/guild/${d.guild.id}/antinuke`, { method: "POST", body: { whitelist: next } });
        } else {
          const next = remove ? an.extraOwners.filter((x) => x !== id) : [...new Set([...an.extraOwners, id])];
          await api(`/api/guild/${d.guild.id}/antinuke`, { method: "POST", body: { extraOwners: next } });
        }
        toast("Access permissions updated.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    };

    document.getElementById("addWhitelistBtn")?.addEventListener("click", () => {
      updateAccess("wl", document.getElementById("addWhitelistId").value.trim(), false);
    });
    document.getElementById("addExtraOwnerBtn")?.addEventListener("click", () => {
      updateAccess("eo", document.getElementById("addWhitelistId").value.trim(), false);
    });
    document.getElementById("addServerNoPrefixBtn")?.addEventListener("click", async () => {
      const targetId = document.getElementById("addWhitelistId").value.trim();
      if (!/^\d{17,20}$/.test(targetId)) return toast("Select a member or enter a valid Discord ID.", "error");
      try {
        await api(`/api/guild/${d.guild.id}/noprefix`, { method: "POST", body: { action: "add", targetId } });
        toast("Server No-Prefix VIP granted.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });
    document.getElementById("openOwnerNpBtn")?.addEventListener("click", () => {
      state.ownerSubTab = "access";
      switchTab("owner", { scroll: false });
    });
    document.querySelectorAll("[data-rm-srvnp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/noprefix`, { method: "POST", body: { action: "remove", targetId: btn.dataset.rmSrvnp } });
          toast("Server No-Prefix VIP removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-rm-wl]").forEach((btn) => {
      btn.addEventListener("click", () => updateAccess("wl", btn.dataset.rmWl, true));
    });
    document.querySelectorAll("[data-rm-eo]").forEach((btn) => {
      btn.addEventListener("click", () => updateAccess("eo", btn.dataset.rmEo, true));
    });

    document.querySelectorAll("[data-quick-wl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = btn.dataset.quickWl;
        updateAccess("wl", uid, an.whitelist.includes(uid));
      });
    });
    document.querySelectorAll("[data-quick-eo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = btn.dataset.quickEo;
        updateAccess("eo", uid, an.extraOwners.includes(uid));
      });
    });

    document.getElementById("wlSyncMembersBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("wlSyncMembersBtn");
      btn.disabled = true;
      btn.textContent = "Syncing...";
      try {
        const r = await api(`/api/guild/${d.guild.id}/members?sync=1&limit=200`);
        toast(`Synced ${r.totalCached || 0} cached server members.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "Sync All Server Members";
      }
    });

    document.getElementById("wlRosterFilter")?.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("[data-wl-member-row]").forEach((row) => {
        row.style.display = !q || row.dataset.wlMemberRow.includes(q) ? "" : "none";
      });
    });
  }

  function renderAutoMod() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to configure AutoMod filters.");
    const am = d.automod.config;
    const bypass = d.automod.bypass || { roles: [], channels: [] };
    const editableRoles = d.roles.filter((r) => !r.managed);
    const textChannels = d.channels.filter((c) => c.type === "text");
    const roleMap = Object.fromEntries(d.roles.map((r) => [r.id, r.name]));
    const chanMap = Object.fromEntries(d.channels.map((c) => [c.id, `#${c.name}`]));
    const logAm = d.logs.automod || "";

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">AutoMod Protection Engine</h2>
            <p class="card-subtitle">${esc(d.guild.name)} — Automated message inspection and sanction rules</p>
          </div>
          <div class="action-strip">
            <span class="badge ${am.enabled ? "badge-accent" : "badge-neutral"}">${am.enabled ? "ARMED" : "DISARMED"}</span>
            <button id="amToggleMaster" type="button" class="btn ${am.enabled ? "btn-danger" : "btn-primary"}">
              ${am.enabled ? "Disable AutoMod" : "Enable AutoMod"}
            </button>
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label class="field-label" for="amAction">Primary Action</label>
            <select id="amAction" class="select-control">
              <option value="warn" ${am.action === "warn" ? "selected" : ""}>Warn &amp; Escalate</option>
              <option value="timeout" ${am.action === "timeout" ? "selected" : ""}>Direct Timeout</option>
              <option value="kick" ${am.action === "kick" ? "selected" : ""}>Direct Kick</option>
              <option value="ban" ${am.action === "ban" ? "selected" : ""}>Direct Ban</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="amEscAction">Escalation Action</label>
            <select id="amEscAction" class="select-control">
              <option value="timeout" ${am.escalationAction === "timeout" ? "selected" : ""}>Timeout</option>
              <option value="kick" ${am.escalationAction === "kick" ? "selected" : ""}>Kick</option>
              <option value="ban" ${am.escalationAction === "ban" ? "selected" : ""}>Ban</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="amWarnLimit">Warn Threshold</label>
            <input id="amWarnLimit" type="number" min="0" max="5" class="input-control mono" value="${am.warnLimit}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="amTimeoutMins">Timeout Duration (min)</label>
            <input id="amTimeoutMins" type="number" min="1" max="40320" class="input-control mono" value="${am.timeoutDuration}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="amMaxMentions">Max Mentions</label>
            <input id="amMaxMentions" type="number" min="1" max="20" class="input-control mono" value="${am.maxMentions}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="amSpamThresh">Spam Threshold (5s)</label>
            <input id="amSpamThresh" type="number" min="2" max="15" class="input-control mono" value="${am.spamThreshold}" />
          </div>

          <div class="field-group">
            <label class="field-label" for="amLogChannel">AutoMod Log Channel</label>
            <select id="amLogChannel" class="select-control">
              <option value="">None</option>
              ${textChannels
                .map((c) => `<option value="${esc(c.id)}" ${logAm === c.id ? "selected" : ""}>#${esc(c.name)}</option>`)
                .join("")}
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="amHoneypot">Honeypot Trap Channel</label>
            <select id="amHoneypot" class="select-control">
              <option value="">Disabled</option>
              ${textChannels
                .map((c) => `<option value="${esc(c.id)}" ${am.honeypotChannelId === c.id ? "selected" : ""}>#${esc(c.name)}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="action-strip" style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border-hairline)">
          <button id="amSaveBtn" type="button" class="btn btn-primary">Save AutoMod Settings</button>
          <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
            <input id="amDelMsg" type="checkbox" ${am.deleteMessage ? "checked" : ""} /> Delete violating message
          </label>
          <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
            <input id="amDmNotify" type="checkbox" ${am.dmNotify ? "checked" : ""} /> Notify offender via DM
          </label>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Automated Content Filters</h2>
            <p class="card-subtitle">Real-time scanners applied across server text channels</p>
          </div>
        </div>
        <div class="shield-grid">
          ${d.automod.featureDefs
            .filter((f) => f.key !== "enabled")
            .map(
              (f) => `
            <div class="shield-item">
              <div class="shield-info">
                <div class="shield-title">${esc(f.label)}</div>
                <div class="shield-desc">${esc(f.desc)}</div>
              </div>
              <label class="switch">
                <input type="checkbox" data-am-shield="${esc(f.key)}" ${am[f.key] ? "checked" : ""} />
                <span class="switch-slider"></span>
              </label>
            </div>`
            )
            .join("")}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">AutoMod Bypass Registry</h2>
            <p class="card-subtitle">Exempt trusted staff roles and specific channels from automated filters</p>
          </div>
          <span class="badge badge-neutral">${(bypass.roles || []).length} Roles · ${(bypass.channels || []).length} Channels</span>
        </div>

        <div class="split-grid">
          <div class="field-group">
            <label class="field-label" for="amBypassRoleSel">Exempted Roles</label>
            <div class="action-strip">
              <select id="amBypassRoleSel" class="select-control" style="flex:1">
                <option value="">Select role to exempt</option>
                ${editableRoles.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}
              </select>
              <button id="amAddBypassRoleBtn" type="button" class="btn btn-secondary">Add Role</button>
            </div>
            <div class="chip-list">
              ${
                !(bypass.roles || []).length
                  ? `<span style="color:var(--text-muted);font-size:12px">No bypassed roles configured.</span>`
                  : bypass.roles
                      .map(
                        (rid) =>
                          `<span class="chip">${esc(roleMap[rid] || rid)} <button type="button" class="chip-remove" data-rm-bypass-role="${esc(rid)}">x</button></span>`
                      )
                      .join("")
              }
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="amBypassChanSel">Exempted Channels</label>
            <div class="action-strip">
              <select id="amBypassChanSel" class="select-control" style="flex:1">
                <option value="">Select text channel to exempt</option>
                ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
              </select>
              <button id="amAddBypassChanBtn" type="button" class="btn btn-secondary">Add Channel</button>
            </div>
            <div class="chip-list">
              ${
                !(bypass.channels || []).length
                  ? `<span style="color:var(--text-muted);font-size:12px">No bypassed channels configured.</span>`
                  : bypass.channels
                      .map(
                        (cid) =>
                          `<span class="chip">${esc(chanMap[cid] || cid)} <button type="button" class="chip-remove" data-rm-bypass-chan="${esc(cid)}">x</button></span>`
                      )
                      .join("")
              }
            </div>
          </div>
        </div>
      </section>
    `;

    document.getElementById("amToggleMaster")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/automod`, {
          method: "POST",
          body: { automod: { enabled: !am.enabled } }
        });
        toast(`AutoMod ${!am.enabled ? "enabled" : "disabled"}.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("amSaveBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/automod`, {
          method: "POST",
          body: {
            logChannel: document.getElementById("amLogChannel").value || null,
            automod: {
              action: document.getElementById("amAction").value,
              escalationAction: document.getElementById("amEscAction").value,
              warnLimit: Number(document.getElementById("amWarnLimit").value) || 0,
              timeoutDuration: Number(document.getElementById("amTimeoutMins").value) || 10,
              maxMentions: Number(document.getElementById("amMaxMentions").value) || 5,
              spamThreshold: Number(document.getElementById("amSpamThresh").value) || 5,
              honeypotChannelId: document.getElementById("amHoneypot").value || null,
              deleteMessage: document.getElementById("amDelMsg").checked,
              dmNotify: document.getElementById("amDmNotify").checked
            }
          }
        });
        toast("AutoMod policy saved.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-am-shield]").forEach((chk) => {
      chk.addEventListener("change", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/automod`, {
            method: "POST",
            body: { automod: { [chk.dataset.amShield]: chk.checked } }
          });
          toast(`Updated filter: ${chk.dataset.amShield}`);
          loadDashboardData({ silent: true });
        } catch (e) {
          chk.checked = !chk.checked;
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("amAddBypassRoleBtn")?.addEventListener("click", async () => {
      const rid = document.getElementById("amBypassRoleSel").value;
      if (!rid) return toast("Select a role first.", "error");
      try {
        const nextRoles = [...new Set([...(bypass.roles || []), rid])];
        await api(`/api/guild/${d.guild.id}/automod`, {
          method: "POST",
          body: { bypass: { roles: nextRoles } }
        });
        toast("Role added to AutoMod bypass.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("amAddBypassChanBtn")?.addEventListener("click", async () => {
      const cid = document.getElementById("amBypassChanSel").value;
      if (!cid) return toast("Select a text channel first.", "error");
      try {
        const nextChans = [...new Set([...(bypass.channels || []), cid])];
        await api(`/api/guild/${d.guild.id}/automod`, {
          method: "POST",
          body: { bypass: { channels: nextChans } }
        });
        toast("Channel added to AutoMod bypass.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-rm-bypass-role]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const nextRoles = (bypass.roles || []).filter((id) => id !== btn.dataset.rmBypassRole);
          await api(`/api/guild/${d.guild.id}/automod`, {
            method: "POST",
            body: { bypass: { roles: nextRoles } }
          });
          toast("Role bypass removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-rm-bypass-chan]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const nextChans = (bypass.channels || []).filter((id) => id !== btn.dataset.rmBypassChan);
          await api(`/api/guild/${d.guild.id}/automod`, {
            method: "POST",
            body: { bypass: { channels: nextChans } }
          });
          toast("Channel bypass removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderModeration() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to execute moderation controls.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const bl = d.blacklist || { users: [], words: [] };
    const modEvents = (state.overview?.events || []).filter((ev) => ev.guildId === d.guild.id && ev.category === "moderation").slice(0, 15);

    els.mainContent.innerHTML = `
      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Live Member Sanction Desk</h2>
              <p class="card-subtitle">Type any member name or paste ID to ban, kick, timeout, clear warnings, or DM</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group" style="grid-column:span 2">
              <label class="field-label" for="modTargetId">Target Member (Type name or Discord ID)</label>
              <div class="member-picker-wrap">
                <input id="modTargetId" class="input-control" autocomplete="off" placeholder="Search member by name or paste 17-20 digit ID..." />
                <div id="modMemberDropdown" class="member-dropdown hidden"></div>
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="modAction">Action Type</label>
              <select id="modAction" class="select-control">
                <option value="timeout">Timeout Member</option>
                <option value="kick">Kick Member</option>
                <option value="ban">Ban Member</option>
                <option value="unban">Unban User ID</option>
                <option value="clearwarnings">Clear Warnings</option>
                <option value="dm">Send Staff DM Card</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="modDuration">Timeout Duration (Min)</label>
              <input id="modDuration" type="number" min="1" max="40320" class="input-control mono" value="10" />
            </div>
          </div>

          <div class="field-group" style="margin-top:12px">
            <label class="field-label" for="modReason">Reason or Direct Message Content</label>
            <textarea id="modReason" class="textarea-control" placeholder="Audit reason (or body text when sending a Staff DM card)"></textarea>
          </div>

          <div class="action-strip" style="margin-top:14px">
            <button id="modExecuteBtn" type="button" class="btn btn-primary">Execute Moderation Action</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Channel Bulk Purge</h2>
              <p class="card-subtitle">Delete up to 100 recent messages in a channel immediately</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="modPurgeChan">Target Text Channel</label>
              <select id="modPurgeChan" class="select-control">
                ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="modPurgeAmount">Message Count (1-100)</label>
              <input id="modPurgeAmount" type="number" min="1" max="100" class="input-control mono" value="25" />
            </div>
          </div>

          <div class="action-strip" style="margin-top:14px">
            <button id="modPurgeBtn" type="button" class="btn btn-danger">Purge Channel Messages</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Global Blacklist Registry</h2>
            <p class="card-subtitle">Block specific user IDs and high-risk keywords across bot modules</p>
          </div>
          <span class="badge badge-neutral">${bl.users.length} Users · ${bl.words.length} Words</span>
        </div>

        <div class="split-grid">
          <div class="field-group">
            <label class="field-label" for="blUserInput">Blacklist Member (Search name or ID)</label>
            <div class="action-strip" style="align-items:flex-start">
              <div class="member-picker-wrap" style="flex:1">
                <input id="blUserInput" class="input-control" autocomplete="off" placeholder="Search member or paste Discord user ID..." />
                <div id="blMemberDropdown" class="member-dropdown hidden"></div>
              </div>
              <button id="blAddUserBtn" type="button" class="btn btn-danger">Block User</button>
            </div>
            <div class="chip-list">
              ${
                !bl.users.length
                  ? `<span style="color:var(--text-secondary);font-size:13px">No blacklisted users.</span>`
                  : bl.users
                      .map((uid) => {
                        const info = formatResolvedMember(uid, d);
                        return `<span class="chip">${esc(info.displayName)} (${esc(uid)}) <button type="button" class="chip-remove" data-rm-bl-user="${esc(uid)}">x</button></span>`;
                      })
                      .join("")
              }
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="blWordInput">Blacklisted Keyword / Phrase</label>
            <div class="action-strip">
              <input id="blWordInput" class="input-control" style="flex:1" placeholder="Keyword or phrase to block" />
              <button id="blAddWordBtn" type="button" class="btn btn-secondary">Block Keyword</button>
            </div>
            <div class="chip-list">
              ${
                !bl.words.length
                  ? `<span style="color:var(--text-secondary);font-size:13px">No blacklisted keywords.</span>`
                  : bl.words
                      .map((w) => `<span class="chip">${esc(w)} <button type="button" class="chip-remove" data-rm-bl-word="${esc(w)}">x</button></span>`)
                      .join("")
              }
            </div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Recent Moderation Audit Log (${modEvents.length})</h2>
            <p class="card-subtitle">Latest bans, kicks, timeouts, purges, and role strips recorded in ${esc(d.guild.name)}</p>
          </div>
        </div>

        <div class="table-scroll">
          ${
            modEvents.length === 0
              ? `<div style="color:var(--text-secondary);font-size:13.5px">No recent moderation events recorded yet.</div>`
              : `<table class="data-table">
                  <thead><tr><th>Time</th><th>Action</th><th>Target</th><th>Operator</th><th>Status</th></tr></thead>
                  <tbody>
                    ${modEvents
                      .map(
                        (ev) => `
                      <tr>
                        <td class="mono">${esc(formatTime(ev.timestamp))}</td>
                        <td class="td-strong">${esc(ev.action)}</td>
                        <td class="mono">${esc(ev.target)}</td>
                        <td>${esc(ev.operator)}</td>
                        <td><span class="badge badge-neutral">${esc(ev.status)}</span></td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </section>
    `;

    attachMemberAutocomplete("modTargetId", "modMemberDropdown", d);
    attachMemberAutocomplete("blUserInput", "blMemberDropdown", d);

    document.getElementById("modExecuteBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("modExecuteBtn");
      const targetId = document.getElementById("modTargetId").value.trim();
      const action = document.getElementById("modAction").value;
      const durationMin = Number(document.getElementById("modDuration").value) || 10;
      const textVal = document.getElementById("modReason").value.trim();
      btn.disabled = true;
      try {
        const res = await api(`/api/guild/${d.guild.id}/moderation/action`, {
          method: "POST",
          body: {
            action,
            targetId,
            durationMin,
            reason: action === "dm" ? undefined : textVal,
            message: action === "dm" ? textVal : undefined
          }
        });
        toast(res.message || "Moderation action executed.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById("modPurgeBtn")?.addEventListener("click", async () => {
      const channelId = document.getElementById("modPurgeChan").value;
      const amount = Number(document.getElementById("modPurgeAmount").value) || 25;
      try {
        const res = await api(`/api/guild/${d.guild.id}/moderation/action`, {
          method: "POST",
          body: { action: "purge", channelId, amount }
        });
        toast(res.message || "Messages purged.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("blAddUserBtn")?.addEventListener("click", async () => {
      const value = document.getElementById("blUserInput").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "add_user", value } });
        toast("User blacklisted.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("blAddWordBtn")?.addEventListener("click", async () => {
      const value = document.getElementById("blWordInput").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "add_word", value } });
        toast("Keyword blocked.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-rm-bl-user]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "remove_user", value: btn.dataset.rmBlUser } });
          toast("User removed from blacklist.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-rm-bl-word]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "remove_word", value: btn.dataset.rmBlWord } });
          toast("Keyword unblocked.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderRolesVerify() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to manage roles, delegation, and verification.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const editableRoles = d.roles.filter((r) => !r.managed);
    const roleMap = Object.fromEntries(d.roles.map((r) => [r.id, r.name]));
    const cmRoles = d.custommod?.roles || [];
    const ver = d.verification || { enabled: false, channelId: null, roleId: null };
    const permKeys = ["ban", "kick", "timeout", "clear", "warn", "vcmod"];
    const swatches = ["#FFFFFF", "#FAB4CC", "#D9467A", "#34D399", "#60A5FA", "#FBBF24", "#F87171"];

    els.mainContent.innerHTML = `
      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Provision New Server Role</h2>
              <p class="card-subtitle">Create a new hoisted or mentionable role with custom accent color</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="modRoleName">Role Name</label>
              <input id="modRoleName" class="input-control" placeholder="e.g. Senior Staff" maxlength="64" />
            </div>

            <div class="field-group">
              <label class="field-label" for="modRoleColor">Role Color</label>
              <div class="color-picker-wrap">
                <input id="modRoleColorPicker" type="color" class="color-picker" value="#FAB4CC" aria-label="Pick Role Color" />
                <input id="modRoleColor" class="input-control mono" value="#FAB4CC" maxlength="7" />
              </div>
              <div class="color-swatches">
                ${swatches
                  .map(
                    (sw) =>
                      `<button type="button" class="swatch-dot" style="background:${sw}" data-swatch-for="modRoleColor" data-swatch-color="${sw}" title="${sw}"></button>`
                  )
                  .join("")}
              </div>
            </div>
          </div>

          <div class="action-strip" style="margin-top:14px;justify-content:space-between">
            <div class="action-strip">
              <label class="action-strip" style="gap:6px;cursor:pointer;font-size:13px;color:var(--text-secondary)">
                <input id="modRoleHoist" type="checkbox" /> Display separately (Hoist)
              </label>
              <label class="action-strip" style="gap:6px;cursor:pointer;font-size:13px;color:var(--text-secondary)">
                <input id="modRoleMention" type="checkbox" /> Mentionable
              </label>
            </div>
            <button id="modCreateRoleBtn" type="button" class="btn btn-primary">Create Role</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Custom Mod Role Delegation</h2>
              <p class="card-subtitle">Delegate granular bot commands without granting Discord Admin</p>
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="cmRoleSel">Staff Role</label>
            <select id="cmRoleSel" class="select-control">
              <option value="">Select role</option>
              ${editableRoles.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}
            </select>
          </div>

          <div class="action-strip" style="margin-top:12px">
            ${permKeys
              .map(
                (p) => `
              <label class="action-strip" style="gap:5px;cursor:pointer;font-size:13px;color:var(--text-secondary)">
                <input type="checkbox" data-cm-perm="${esc(p)}" /> <span class="mono">${esc(p)}</span>
              </label>`
              )
              .join("")}
          </div>

          <div class="action-strip" style="margin-top:12px">
            <button id="cmAssignBtn" type="button" class="btn btn-primary">Assign Role Permissions</button>
          </div>

          <div class="table-scroll" style="margin-top:14px">
            ${
              cmRoles.length === 0
                ? `<div style="color:var(--text-secondary);font-size:13px">No custom mod delegations configured.</div>`
                : `<table class="data-table">
                    <thead><tr><th>Role</th><th>Capabilities</th><th>Action</th></tr></thead>
                    <tbody>
                      ${cmRoles
                        .map(
                          (entry) => `
                        <tr>
                          <td class="td-strong">${esc(roleMap[entry.roleId] || entry.roleId)}</td>
                          <td class="mono">${esc((entry.permissions || []).join(", "))}</td>
                          <td><button type="button" class="btn btn-danger btn-sm" data-rm-cm="${esc(entry.roleId)}">Revoke</button></td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>`
            }
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Member Verification Gate</h2>
            <p class="card-subtitle">Deploy an interactive V2 onboarding card that grants a verified role on click</p>
          </div>
          <div class="action-strip">
            <span class="badge ${ver.enabled ? "badge-up" : "badge-neutral"}">${ver.enabled ? "ACTIVE" : "DISABLED"}</span>
            ${ver.enabled ? `<button id="verifyDisableBtn" type="button" class="btn btn-danger btn-sm">Disable Gate</button>` : ""}
          </div>
        </div>

        <div class="preview-split">
          <div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="verifyChanSel">Target Verification Channel</label>
                <select id="verifyChanSel" class="select-control">
                  <option value="">Select text channel</option>
                  ${textChannels.map((c) => `<option value="${esc(c.id)}" ${ver.channelId === c.id ? "selected" : ""}>#${esc(c.name)}</option>`).join("")}
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="verifyRoleSel">Role Granted Upon Verification</label>
                <select id="verifyRoleSel" class="select-control">
                  <option value="">Select verified role</option>
                  ${editableRoles.map((r) => `<option value="${esc(r.id)}" ${ver.roleId === r.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="verifyTitle">Panel Title (Optional)</label>
                <input id="verifyTitle" class="input-control" placeholder="${esc(d.guild.name)} Verification Gate" />
              </div>
            </div>

            <div class="field-group" style="margin-top:12px">
              <label class="field-label" for="verifyDesc">Panel Description (Optional)</label>
              <textarea id="verifyDesc" class="textarea-control" placeholder="Click Verify below to confirm membership and unlock channels."></textarea>
            </div>

            <div class="action-strip" style="margin-top:14px">
              <button id="verifyDeployBtn" type="button" class="btn btn-primary">Deploy Verification Gate</button>
            </div>
          </div>

          <div id="verifyLivePreview"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Full Server Roles Permission Matrix (${d.roles.length})</h2>
            <p class="card-subtitle">Audit elevated permissions, strip high-risk flags from roles, or clean up unused roles</p>
          </div>
        </div>

        <div class="table-scroll" style="max-height:420px">
          ${
            d.roles.length === 0
              ? `<div style="color:var(--text-secondary);font-size:13.5px">No custom roles found in server.</div>`
              : `<table class="data-table">
                  <thead><tr><th>Role</th><th>Members</th><th>Perms</th><th>Security Tier</th><th>Actions</th></tr></thead>
                  <tbody>
                    ${d.roles
                      .map(
                        (r) => `
                      <tr>
                        <td class="td-strong">
                          <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(r.color)};margin-right:8px"></span>
                          ${esc(r.name)}
                        </td>
                        <td class="mono">${r.members}</td>
                        <td class="mono">${r.permissionCount}</td>
                        <td>
                          ${
                            r.isAdmin
                              ? `<span class="badge badge-down">ADMIN</span>`
                              : r.hasDanger
                                ? `<span class="badge badge-warn">ELEVATED</span>`
                                : `<span class="badge badge-up">STANDARD</span>`
                          }
                          ${r.managed ? `<span class="badge badge-neutral">MANAGED</span>` : ""}
                        </td>
                        <td>
                          ${
                            r.managed
                              ? `<span class="kpi-sub">Bot Managed</span>`
                              : `<div class="action-strip">
                                   ${r.hasDanger ? `<button type="button" class="btn btn-secondary btn-sm" data-role-strip="${esc(r.id)}">Strip Danger</button>` : ""}
                                   <button type="button" class="btn btn-danger btn-sm" data-role-delete="${esc(r.id)}">Delete</button>
                                 </div>`
                          }
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </section>
    `;

    bindColorSync("modRoleColor", "modRoleColorPicker", () => {});

    document.getElementById("modCreateRoleBtn")?.addEventListener("click", async () => {
      const name = document.getElementById("modRoleName").value.trim();
      if (!name) return toast("Role name is required.", "error");
      try {
        const res = await api(`/api/guild/${d.guild.id}/moderation/action`, {
          method: "POST",
          body: {
            action: "createrole",
            name,
            color: document.getElementById("modRoleColor").value.trim(),
            hoist: document.getElementById("modRoleHoist").checked,
            mentionable: document.getElementById("modRoleMention").checked
          }
        });
        toast(res.message || "Role provisioned.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("cmAssignBtn")?.addEventListener("click", async () => {
      const roleId = document.getElementById("cmRoleSel").value;
      const permissions = Array.from(document.querySelectorAll("[data-cm-perm]:checked")).map((c) => c.dataset.cmPerm);
      if (!roleId || permissions.length === 0) return toast("Select a role and at least one capability.", "error");
      try {
        await api(`/api/guild/${d.guild.id}/custommod`, { method: "POST", body: { roleId, permissions } });
        toast("Custom mod delegation updated.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-rm-cm]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/custommod`, { method: "POST", body: { roleId: btn.dataset.rmCm, remove: true } });
          toast("Custom mod delegation revoked.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    const updateVerifyPreview = () => {
      const target = document.getElementById("verifyLivePreview");
      if (!target) return;
      const chanSel = document.getElementById("verifyChanSel");
      const chanName = chanSel?.selectedOptions?.[0]?.textContent || "#verification";
      const titleVal = document.getElementById("verifyTitle")?.value?.trim() || `${d.guild.name} • Verification Gate`;
      const descVal =
        document.getElementById("verifyDesc")?.value?.trim() ||
        `Welcome to **${d.guild.name}**.\nClick **Verify** below to unlock server channels.`;

      target.innerHTML = buildDiscordPreviewHtml({
        channelLabel: chanName.startsWith("#") ? chanName : "#verification",
        embed: true,
        title: titleVal,
        body: descVal,
        accentColor: d.guild.accentColor || "#FAB4CC",
        thumbnailSrc: d.guild.icon || null,
        thumbnailFallback: d.guild.icon ? "" : d.guild.name.slice(0, 2).toUpperCase(),
        footer: `${d.guild.name} • Member Security`,
        buttonLabel: "Verify",
        botName: d.guild.botNickname || state.overview?.bot?.name || "𝒁𝒐𝒚𝒂",
        botAvatar: d.guild.botAvatar || state.overview?.bot?.avatar || null,
        vars: { serverName: d.guild.name, memberCount: d.guild.memberCount, guildId: d.guild.id }
      });
    };

    updateVerifyPreview();
    ["verifyChanSel", "verifyTitle", "verifyDesc"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateVerifyPreview);
      document.getElementById(id)?.addEventListener("change", updateVerifyPreview);
    });

    document.getElementById("verifyDeployBtn")?.addEventListener("click", async () => {
      const channelId = document.getElementById("verifyChanSel").value;
      const roleId = document.getElementById("verifyRoleSel").value;
      const title = document.getElementById("verifyTitle").value.trim();
      const description = document.getElementById("verifyDesc").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/verify/deploy`, {
          method: "POST",
          body: { channelId, roleId, title, description }
        });
        toast("Verification gate deployed to Discord.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("verifyDisableBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/verify/deploy`, { method: "POST", body: { disable: true } });
        toast("Verification gate disabled.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-role-strip]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const r = await api(`/api/guild/${d.guild.id}/extra/role`, {
            method: "POST",
            body: { action: "strip_danger", roleId: btn.dataset.roleStrip }
          });
          toast(r.message || "Permissions stripped.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-role-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const r = await api(`/api/guild/${d.guild.id}/extra/role`, {
            method: "POST",
            body: { action: "delete", roleId: btn.dataset.roleDelete }
          });
          toast(r.message || "Role deleted.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderWelcomeStudio() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to configure Welcome and Goodbye broadcasts.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const editableRoles = d.roles.filter((r) => !r.managed);
    const chanMap = Object.fromEntries(d.channels.map((c) => [c.id, `#${c.name}`]));
    const roleMap = Object.fromEntries(d.roles.map((r) => [r.id, r.name]));
    const swatches = ["#FFFFFF", "#FAB4CC", "#D9467A", "#34D399", "#60A5FA", "#FBBF24", "#F87171"];

    const specs = [
      {
        pfx: "wel",
        cfgKey: "welcome",
        heading: "Welcome Broadcast Studio",
        subtitle: "Easy visual builder for member joins — pick a template preset, customize fields, or toggle Welcome DM",
        defaults: {
          enabled: false,
          channelId: "",
          embed: true,
          classicEmbed: false,
          authorMember: false,
          outerMessage: "",
          title: `OFFICIAL WELCOME | {server}`,
          message: "We are pleased to welcome {user} to **{server}**!\n\nYou are our **{membercount_ordinal}** member — make yourself at home, explore our channels, and connect with the community.\n\n*ONE COMMUNITY. GOOD VIBES. STRONGER TOGETHER.*\n\n— **{server} MANAGEMENT**",
          color: d.guild.accentColor || "#FAB4CC",
          thumbnail: true,
          image: "",
          footer: "`{server} • Official Welcome`",
          pingRoleId: "",
          autoDeleteSec: 0,
          buttonLabel: "",
          buttonUrl: "",
          dmEnabled: false,
          dmMessage: "Welcome to **{server}**! Check out the rules and enjoy your stay."
        },
        presets: [
          {
            label: "Official Broadcast",
            outerMessage: "",
            title: "OFFICIAL WELCOME | {server}",
            message: "We are pleased to welcome {user} to **{server}**!\n\nYou are our **{membercount_ordinal}** member — make yourself at home, explore our channels, and connect with the community.\n\n*ONE COMMUNITY. GOOD VIBES. STRONGER TOGETHER.*\n\n— **{server} MANAGEMENT**",
            footer: "`{server} • Official Welcome`",
            formatMode: "true",
            authorMember: false,
            color: "#FAB4CC",
            thumb: "member"
          },
          {
            label: "Hloo Outer Card",
            outerMessage: "***Hloo*** {user}",
            title: "",
            message: "**WELC TO {server}**",
            formatMode: "classic",
            authorMember: true,
            color: "#FAB4CC",
            thumb: "member"
          },
          {
            label: "Minimal Greet",
            outerMessage: "",
            title: "",
            message: "Welcome {user} to **{server}** — member **{membercount_ordinal}**.",
            formatMode: "true",
            authorMember: false,
            color: "#FFFFFF",
            thumb: "member"
          },
          {
            label: "Premium Card",
            outerMessage: "",
            title: "Welcome to {server}",
            message: "Hey {user},\n\nGlad to have you in **{server}**.\nYou are our **{membercount_ordinal}** member.",
            formatMode: "true",
            authorMember: false,
            color: "#FAB4CC",
            thumb: "member"
          },
          {
            label: "Plain Text",
            outerMessage: "",
            title: "",
            message: "Welcome {user} to **{server}**! Total members: **{membercount}**.",
            formatMode: "false",
            authorMember: false,
            color: "#FAB4CC",
            thumb: "none"
          },
          {
            label: "Audit Style",
            outerMessage: "",
            title: "Member Joined Server",
            message: "**Member:** {user} (`{username}`)\n**Account Created:** {created}\n**Rank:** {membercount_ordinal}",
            formatMode: "true",
            authorMember: false,
            color: "#34D399",
            thumb: "server"
          }
        ],
        raw: d.automation.welcome || {}
      },
      {
        pfx: "bye",
        cfgKey: "goodbye",
        heading: "Goodbye Broadcast Studio",
        subtitle: "Customize member departure notices with live formatting and auto-delete options",
        defaults: {
          enabled: false,
          channelId: "",
          embed: true,
          classicEmbed: false,
          authorMember: false,
          outerMessage: "",
          title: `MEMBER DEPARTURE | {server}`,
          message: "**{username}** has departed from **{server}**.\n\nThank you for being part of our community. We now have **{membercount}** members remaining.\n\n*UNTIL WE MEET AGAIN.*\n\n— **{server} MANAGEMENT**",
          color: "#F87171",
          thumbnail: true,
          image: "",
          footer: "`{server} • Membership Broadcast`",
          autoDeleteSec: 0,
          buttonLabel: "",
          buttonUrl: ""
        },
        presets: [
          {
            label: "Official Broadcast",
            outerMessage: "",
            title: "MEMBER DEPARTURE | {server}",
            message: "**{username}** has departed from **{server}**.\n\nThank you for being part of our community. We now have **{membercount}** members remaining.\n\n*UNTIL WE MEET AGAIN.*\n\n— **{server} MANAGEMENT**",
            footer: "`{server} • Membership Broadcast`",
            formatMode: "true",
            authorMember: false,
            color: "#F87171",
            thumb: "member"
          },
          {
            label: "Outer Ping Card",
            outerMessage: "Goodbye {user}",
            title: "",
            message: "**{username}** has departed from **{server}**.",
            formatMode: "classic",
            authorMember: true,
            color: "#F87171",
            thumb: "member"
          },
          {
            label: "Clean Departure",
            outerMessage: "",
            title: "Member Departed",
            message: "**{username}** has departed from **{server}**.\nMembers remaining: **{membercount}**.",
            formatMode: "true",
            authorMember: false,
            color: "#F87171",
            thumb: "member"
          },
          {
            label: "Plain Notice",
            outerMessage: "",
            title: "",
            message: "**{username}** left **{server}** ({membercount} members remaining).",
            formatMode: "false",
            authorMember: false,
            color: "#F87171",
            thumb: "none"
          },
          {
            label: "Audit Log",
            outerMessage: "",
            title: "Departure Record",
            message: "**Member:** {username} ({tag})\n**Joined:** {joined}\n**Count:** {membercount}",
            formatMode: "true",
            authorMember: false,
            color: "#FBBF24",
            thumb: "server"
          }
        ],
        raw: d.automation.goodbye || {}
      }
    ];

    const resolveThumbMode = (rawThumb) => {
      if (rawThumb === false || ["off", "none", "disable", "disabled", "false"].includes(String(rawThumb).toLowerCase())) {
        return { mode: "none", customUrl: "" };
      }
      if (/^https?:\/\/.+/i.test(String(rawThumb || ""))) {
        return { mode: "url", customUrl: String(rawThumb) };
      }
      const lower = String(rawThumb || "").toLowerCase();
      if (["server", "guild", "icon"].includes(lower)) return { mode: "server", customUrl: "" };
      if (lower === "bot") return { mode: "bot", customUrl: "" };
      return { mode: "member", customUrl: "" };
    };

    const insertTags = ["{user}", "{username}", "{displayname}", "{server}", "{membercount}", "{membercount_ordinal}", "{created}"];

    const renderStudioSection = (spec) => {
      const cfg = { ...spec.defaults, ...spec.raw };
      const isEmbed = spec.raw.embed !== undefined ? Boolean(spec.raw.embed) : Boolean(spec.defaults.embed);
      const isClassic = isEmbed && Boolean(cfg.classicEmbed || cfg.outerMessage);
      const formatValue = !isEmbed ? "false" : isClassic ? "classic" : "true";
      const { mode: thumbMode, customUrl: thumbCustomUrl } = resolveThumbMode(spec.raw.thumbnail);
      const pfx = spec.pfx;
      const safeHex = /^#[0-9a-f]{6}$/i.test(cfg.color || "") ? cfg.color : "#FAB4CC";

      return `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${esc(spec.heading)}</h2>
              <p class="card-subtitle">${esc(spec.subtitle)}</p>
            </div>
            <div class="action-strip">
              <span class="badge ${cfg.enabled ? "badge-up" : "badge-neutral"}">${cfg.enabled ? "ENABLED" : "DISABLED"}</span>
              <button id="${pfx}SaveBtn" type="button" class="btn btn-primary btn-sm">Save ${pfx === "wel" ? "Welcome" : "Goodbye"}</button>
              <button id="${pfx}TestBtn" type="button" class="btn btn-secondary btn-sm">Send Test Preview</button>
            </div>
          </div>

          <div class="preset-bar">
            <span class="preset-bar-label">QUICK PRESETS</span>
            ${spec.presets
              .map(
                (p, idx) =>
                  `<button type="button" class="preset-pill" data-preset-pfx="${pfx}" data-preset-idx="${idx}">${esc(p.label)}</button>`
              )
              .join("")}
          </div>

          <div class="preview-split">
            <div>
              <div class="form-grid">
                <div class="field-group">
                  <label class="field-label" for="${pfx}Chan">Broadcast Channel</label>
                  <select id="${pfx}Chan" class="select-control">
                    <option value="">Select text channel</option>
                    ${textChannels
                      .map((c) => `<option value="${esc(c.id)}" ${cfg.channelId === c.id ? "selected" : ""}>#${esc(c.name)}</option>`)
                      .join("")}
                  </select>
                </div>

                <div class="field-group">
                  <label class="field-label" for="${pfx}Embed">Message Format</label>
                  <select id="${pfx}Embed" class="select-control">
                    <option value="classic" ${formatValue === "classic" ? "selected" : ""}>Classic Embed (Outer Text + Author)</option>
                    <option value="true" ${formatValue === "true" ? "selected" : ""}>V2 Container Card</option>
                    <option value="false" ${formatValue === "false" ? "selected" : ""}>Plain Text Message</option>
                  </select>
                </div>

                <div class="field-group">
                  <label class="field-label" for="${pfx}AutoDel">Auto-Delete Message</label>
                  <select id="${pfx}AutoDel" class="select-control">
                    <option value="0" ${Number(cfg.autoDeleteSec || 0) === 0 ? "selected" : ""}>Keep Forever</option>
                    <option value="10" ${Number(cfg.autoDeleteSec) === 10 ? "selected" : ""}>Delete after 10s</option>
                    <option value="30" ${Number(cfg.autoDeleteSec) === 30 ? "selected" : ""}>Delete after 30s</option>
                    <option value="60" ${Number(cfg.autoDeleteSec) === 60 ? "selected" : ""}>Delete after 1m</option>
                    <option value="120" ${Number(cfg.autoDeleteSec) === 120 ? "selected" : ""}>Delete after 2m</option>
                    <option value="300" ${Number(cfg.autoDeleteSec) === 300 ? "selected" : ""}>Delete after 5m</option>
                  </select>
                </div>
              </div>

              <div class="form-grid" style="margin-top:12px">
                <div class="field-group">
                  <label class="field-label" for="${pfx}Color">Accent Color</label>
                  <div class="color-picker-wrap">
                    <input id="${pfx}ColorPicker" type="color" class="color-picker" value="${esc(safeHex)}" aria-label="Pick Accent Color" />
                    <input id="${pfx}Color" class="input-control mono" maxlength="7" value="${esc(safeHex)}" />
                  </div>
                  <div class="color-swatches">
                    ${swatches
                      .map(
                        (sw) =>
                          `<button type="button" class="swatch-dot" style="background:${sw}" data-swatch-for="${pfx}Color" data-swatch-color="${sw}" title="${sw}"></button>`
                      )
                      .join("")}
                  </div>
                </div>

                ${
                  pfx === "wel"
                    ? `<div class="field-group">
                        <label class="field-label" for="welPingRole">Ping Role on Join (Optional)</label>
                        <select id="welPingRole" class="select-control">
                          <option value="">No Role Ping</option>
                          ${editableRoles
                            .map((r) => `<option value="${esc(r.id)}" ${cfg.pingRoleId === r.id ? "selected" : ""}>${esc(r.name)}</option>`)
                            .join("")}
                        </select>
                      </div>`
                    : ""
                }
              </div>

              <div class="field-group" style="margin-top:12px">
                <div class="action-strip" style="justify-content:space-between">
                  <label class="field-label" for="${pfx}OuterMsg">Outer Message (Above Card)</label>
                  <label style="font-size:13px;font-weight:600;color:#ffffff;cursor:pointer">
                    <input id="${pfx}AuthorMember" type="checkbox" ${cfg.authorMember ? "checked" : ""} /> Member Author Row (Classic)
                  </label>
                </div>
                <input id="${pfx}OuterMsg" class="input-control" value="${esc(cfg.outerMessage || "")}" placeholder="e.g. ***Hloo*** {user} (shows outside above the card)" />
                <div class="var-chips" style="margin-top:6px">
                  <button type="button" class="var-chip" data-insert-box="${pfx}OuterMsg" data-insert-tag="***Hloo*** {user}">+ Hloo {user}</button>
                  <button type="button" class="var-chip" data-insert-box="${pfx}OuterMsg" data-insert-tag="{user}">+ {user}</button>
                  <button type="button" class="var-chip" data-insert-box="${pfx}OuterMsg" data-insert-tag="{username}">+ {username}</button>
                  <button type="button" class="var-chip" data-insert-box="${pfx}OuterMsg" data-insert-tag="{server}">+ {server}</button>
                </div>
              </div>

              <div class="field-group" style="margin-top:12px">
                <div class="action-strip" style="justify-content:space-between">
                  <label class="field-label" for="${pfx}Title">Header Title (Optional)</label>
                  <label style="font-size:13px;font-weight:600;color:#ffffff;cursor:pointer">
                    <input id="${pfx}On" type="checkbox" ${cfg.enabled ? "checked" : ""} /> Broadcast Enabled
                  </label>
                </div>
                <input id="${pfx}Title" class="input-control" value="${esc(spec.raw.title ?? spec.defaults.title)}" placeholder="Leave blank for no heading" />
              </div>

              <div class="field-group" style="margin-top:12px">
                <div class="action-strip" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
                  <label class="field-label" for="${pfx}Msg">Message Body</label>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <select id="${pfx}InsertChanSel" class="select-control" style="width:auto;min-width:155px;padding:5px 10px;font-size:12.5px">
                      <option value="">+ Insert #Channel</option>
                      ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
                    </select>
                    <select id="${pfx}InsertMaskedChanSel" class="select-control" style="width:auto;min-width:170px;padding:5px 10px;font-size:12.5px">
                      <option value="">+ Clean Link [name]</option>
                      ${textChannels.map((c) => `<option value="${esc(c.id)}" data-cname="${esc(c.name)}">[${esc(c.name)}] link</option>`).join("")}
                    </select>
                    <button type="button" class="btn btn-secondary btn-sm" data-emoji-box="${pfx}Msg">+ Server Emoji</button>
                  </div>
                </div>
                <div class="var-chips">
                  ${insertTags
                    .map(
                      (tag) =>
                        `<button type="button" class="var-chip" data-insert-box="${pfx}Msg" data-insert-tag="${esc(tag)}">+ ${esc(tag)}</button>`
                    )
                    .join("")}
                </div>
                <textarea id="${pfx}Msg" class="textarea-control" style="min-height:115px">${esc(spec.raw.message || spec.defaults.message)}</textarea>
              </div>

              <div class="form-grid" style="margin-top:12px">
                <div class="field-group">
                  <label class="field-label" for="${pfx}ThumbMode">Thumbnail Avatar</label>
                  <select id="${pfx}ThumbMode" class="select-control">
                    <option value="member" ${thumbMode === "member" ? "selected" : ""}>Member Avatar</option>
                    <option value="server" ${thumbMode === "server" ? "selected" : ""}>Server Icon</option>
                    <option value="bot" ${thumbMode === "bot" ? "selected" : ""}>Bot Avatar</option>
                    <option value="none" ${thumbMode === "none" ? "selected" : ""}>Disabled</option>
                    <option value="url" ${thumbMode === "url" ? "selected" : ""}>Custom Image URL</option>
                  </select>
                </div>

                <div class="field-group">
                  <label class="field-label" for="${pfx}ThumbUrl">Custom Thumbnail URL</label>
                  <input id="${pfx}ThumbUrl" class="input-control" value="${esc(thumbCustomUrl)}" placeholder="Used if mode = Custom URL" />
                </div>

                <div class="field-group">
                  <label class="field-label" for="${pfx}Image">Banner Image URL (Optional)</label>
                  <input id="${pfx}Image" class="input-control" value="${esc(spec.raw.image || "")}" placeholder="https://..." />
                </div>

                <div class="field-group">
                  <label class="field-label" for="${pfx}Footer">Card Footer Text (Optional)</label>
                  <input id="${pfx}Footer" class="input-control" value="${esc(spec.raw.footer ?? "")}" placeholder="Optional footer line" />
                </div>
              </div>

              <div class="studio-subcard">
                <span class="section-caption">ACTION LINK BUTTON (OPTIONAL)</span>
                <div class="form-grid">
                  <div class="field-group">
                    <label class="field-label" for="${pfx}BtnLabel">Button Label</label>
                    <input id="${pfx}BtnLabel" class="input-control" value="${esc(cfg.buttonLabel || "")}" placeholder="e.g. Server Rules" maxlength="80" />
                  </div>
                  <div class="field-group">
                    <label class="field-label" for="${pfx}BtnUrl">Destination URL</label>
                    <input id="${pfx}BtnUrl" class="input-control" value="${esc(cfg.buttonUrl || "")}" placeholder="https://discord.com/channels/..." />
                  </div>
                </div>
              </div>

              ${
                pfx === "wel"
                  ? `<div class="studio-subcard">
                      <div class="action-strip" style="justify-content:space-between;margin-bottom:8px">
                        <span class="section-caption" style="margin:0">DIRECT MESSAGE (DM) GREETING</span>
                        <label style="font-size:13px;font-weight:600;color:#ffffff;cursor:pointer">
                          <input id="welDmOn" type="checkbox" ${cfg.dmEnabled ? "checked" : ""} /> Send DM on Join
                        </label>
                      </div>
                      <textarea id="welDmMsg" class="textarea-control" style="min-height:74px" placeholder="Private welcome DM sent to new members...">${esc(cfg.dmMessage || spec.defaults.dmMessage)}</textarea>
                    </div>`
                  : ""
              }
            </div>

            <div id="${pfx}LivePreview"></div>
          </div>
        </section>
      `;
    };

    els.mainContent.innerHTML = specs.map(renderStudioSection).join("");

    const collectConfig = (spec) => {
      const pfx = spec.pfx;
      const thumbMode = document.getElementById(`${pfx}ThumbMode`).value;
      const customThumb = document.getElementById(`${pfx}ThumbUrl`).value.trim();
      let thumbnailVal = true;
      if (thumbMode === "none") thumbnailVal = false;
      else if (thumbMode === "server") thumbnailVal = "server";
      else if (thumbMode === "bot") thumbnailVal = "bot";
      else if (thumbMode === "url") thumbnailVal = customThumb || true;

      const fmtVal = document.getElementById(`${pfx}Embed`).value;
      const embedEnabled = fmtVal !== "false";
      const classicEmbed = fmtVal === "classic";
      const rawOuter = document.getElementById(`${pfx}OuterMsg`)?.value || "";
      const authorMember = Boolean(document.getElementById(`${pfx}AuthorMember`)?.checked);

      const out = {
        enabled: document.getElementById(`${pfx}On`).checked,
        channelId: document.getElementById(`${pfx}Chan`).value || null,
        embed: embedEnabled,
        classicEmbed,
        authorMember,
        outerMessage: rawOuter.trim() ? rawOuter : "",
        title: document.getElementById(`${pfx}Title`).value.trim() || null,
        message: document.getElementById(`${pfx}Msg`).value,
        color: document.getElementById(`${pfx}Color`).value.trim() || null,
        thumbnail: thumbnailVal,
        image: document.getElementById(`${pfx}Image`).value.trim() || null,
        footer: document.getElementById(`${pfx}Footer`).value.trim() || null,
        autoDeleteSec: Number(document.getElementById(`${pfx}AutoDel`)?.value || 0),
        buttonLabel: document.getElementById(`${pfx}BtnLabel`)?.value.trim() || null,
        buttonUrl: document.getElementById(`${pfx}BtnUrl`)?.value.trim() || null
      };

      if (pfx === "wel") {
        out.pingRoleId = document.getElementById("welPingRole")?.value || null;
        out.dmEnabled = Boolean(document.getElementById("welDmOn")?.checked);
        out.dmMessage = document.getElementById("welDmMsg")?.value || "";
      }
      return out;
    };

    const renderSpecPreview = (spec) => {
      const target = document.getElementById(`${spec.pfx}LivePreview`);
      if (!target) return;
      const cfg = collectConfig(spec);
      const thumbMode = document.getElementById(`${spec.pfx}ThumbMode`).value;
      let thumbSrc = null;
      let thumbFallback = "";
      if (thumbMode === "server") {
        thumbSrc = d.guild.icon || null;
        if (!thumbSrc) thumbFallback = d.guild.name.slice(0, 2).toUpperCase();
      } else if (thumbMode === "bot") {
        thumbSrc = state.overview?.bot?.avatar || null;
        if (!thumbSrc) thumbFallback = "BOT";
      } else if (thumbMode === "url") {
        const rawUrl = document.getElementById(`${spec.pfx}ThumbUrl`).value.trim();
        if (/^https?:\/\/.+/i.test(rawUrl)) thumbSrc = rawUrl;
        else thumbFallback = "IMG";
      } else if (thumbMode === "member") {
        thumbFallback = "USR";
      }

      const rolePingToken = cfg.pingRoleId ? `<@&${cfg.pingRoleId}> ` : "";
      const showAuthor = cfg.embed && cfg.authorMember && (cfg.classicEmbed || Boolean(cfg.outerMessage));
      target.innerHTML = buildDiscordPreviewHtml({
        channelLabel: chanMap[cfg.channelId] || (spec.cfgKey === "welcome" ? "#welcome" : "#goodbye"),
        embed: cfg.embed,
        outerMsg: cfg.outerMessage || "",
        authorName: showAuthor ? "Alex" : "",
        authorAvatar: null,
        title: cfg.title || "",
        body: `${rolePingToken}${cfg.message || ""}`,
        accentColor: cfg.color || d.guild.accentColor || "#FAB4CC",
        thumbnailSrc: thumbSrc,
        thumbnailFallback: thumbFallback,
        imageUrl: cfg.image || "",
        footer: cfg.footer || "",
        buttonLabel: cfg.buttonLabel || "",
        botName: d.guild.botNickname || state.overview?.bot?.name || "𝒁𝒐𝒚𝒂",
        botAvatar: d.guild.botAvatar || state.overview?.bot?.avatar || null,
        vars: {
          serverName: d.guild.name,
          memberCount: d.guild.memberCount,
          guildId: d.guild.id,
          username: "Alex",
          displayName: "Alex",
          chanMap,
          roleMap
        }
      });
    };

    specs.forEach((spec) => {
      renderSpecPreview(spec);
      bindColorSync(`${spec.pfx}Color`, `${spec.pfx}ColorPicker`, () => renderSpecPreview(spec));

      const ids = ["Chan", "Embed", "AutoDel", "On", "OuterMsg", "Title", "Msg", "ThumbMode", "ThumbUrl", "Image", "Footer", "BtnLabel", "BtnUrl"];
      if (spec.pfx === "wel") ids.push("PingRole");
      ids.forEach((suffix) => {
        const el = document.getElementById(`${spec.pfx}${suffix}`);
        el?.addEventListener("input", () => renderSpecPreview(spec));
        el?.addEventListener("change", () => renderSpecPreview(spec));
      });

      document.getElementById(`${spec.pfx}AuthorMember`)?.addEventListener("change", (e) => {
        const fmtEl = document.getElementById(`${spec.pfx}Embed`);
        if (e.target.checked && fmtEl && fmtEl.value === "true") {
          fmtEl.value = "classic";
        }
        renderSpecPreview(spec);
      });

      document.getElementById(`${spec.pfx}InsertChanSel`)?.addEventListener("change", (e) => {
        const cid = e.target.value;
        if (!cid) return;
        insertAtBoxCursor(document.getElementById(`${spec.pfx}Msg`), `<#${cid}>`);
        e.target.value = "";
      });

      document.getElementById(`${spec.pfx}InsertMaskedChanSel`)?.addEventListener("change", (e) => {
        const cid = e.target.value;
        if (!cid) return;
        const opt = e.target.selectedOptions?.[0];
        const cname = opt?.dataset?.cname || chanMap[cid]?.replace(/^#/, "") || "channel";
        insertAtBoxCursor(document.getElementById(`${spec.pfx}Msg`), `[${cname}](https://discord.com/channels/${d.guild.id}/${cid})`);
        e.target.value = "";
      });

      document.getElementById(`${spec.pfx}SaveBtn`)?.addEventListener("click", async () => {
        try {
          const payload = collectConfig(spec);
          await api(`/api/guild/${d.guild.id}/automation`, {
            method: "POST",
            body: { [spec.cfgKey]: payload }
          });
          toast(`${spec.cfgKey === "welcome" ? "Welcome" : "Goodbye"} configuration saved.`);
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });

      document.getElementById(`${spec.pfx}TestBtn`)?.addEventListener("click", async () => {
        const btn = document.getElementById(`${spec.pfx}TestBtn`);
        const cfg = collectConfig(spec);
        if (!cfg.channelId) return toast("Select a target text channel first.", "error");
        btn.disabled = true;
        try {
          const r = await api(`/api/guild/${d.guild.id}/welcome/test`, {
            method: "POST",
            body: { type: spec.cfgKey, channelId: cfg.channelId, config: cfg }
          });
          toast(`Preview dispatched to #${r.channelName || "channel"}.`);
        } catch (e) {
          toast(e.message, "error");
        } finally {
          btn.disabled = false;
        }
      });
    });

    document.querySelectorAll("[data-preset-pfx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const spec = specs.find((s) => s.pfx === btn.dataset.presetPfx);
        const preset = spec?.presets?.[Number(btn.dataset.presetIdx)];
        if (!spec || !preset) return;
        const pfx = spec.pfx;
        document.getElementById(`${pfx}OuterMsg`).value = preset.outerMessage || "";
        document.getElementById(`${pfx}AuthorMember`).checked = Boolean(preset.authorMember);
        document.getElementById(`${pfx}Title`).value = preset.title || "";
        document.getElementById(`${pfx}Msg`).value = preset.message || "";
        document.getElementById(`${pfx}Embed`).value = String(preset.formatMode ?? preset.embed ?? "true");
        document.getElementById(`${pfx}Color`).value = preset.color;
        document.getElementById(`${pfx}ColorPicker`).value = preset.color;
        document.getElementById(`${pfx}ThumbMode`).value = preset.thumb;
        if (preset.footer !== undefined) {
          document.getElementById(`${pfx}Footer`).value = preset.footer;
        }
        renderSpecPreview(spec);
        toast(`Applied "${preset.label}" preset.`);
      });
    });

    bindInsertChips();
  }

  function renderAnnounce() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to compose and post announcements.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const editableRoles = d.roles.filter((r) => !r.managed);
    const chanMap = Object.fromEntries(d.channels.map((c) => [c.id, `#${c.name}`]));
    const roleMap = Object.fromEntries(d.roles.map((r) => [r.id, r.name]));
    const swatches = ["#FFFFFF", "#FAB4CC", "#D9467A", "#34D399", "#60A5FA", "#FBBF24", "#F87171"];
    const defaultColor = /^#[0-9a-f]{6}$/i.test(d.guild.accentColor || "") ? d.guild.accentColor : "#FAB4CC";

    const formatChips = [
      ["**Bold**", "**text**"],
      ["*Italic*", "*text*"],
      ["__Underline__", "__text__"],
      ["`Code`", "`code`"],
      ["Quote", "\n> quote\n"],
      ["Bullet", "\n- item"]
    ];

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Announcement &amp; Container Composer</h2>
            <p class="card-subtitle">Type any server announcement or formatted V2 card, preview live, and post directly to ${esc(d.guild.name)}</p>
          </div>
          <div class="action-strip">
            <button id="annClearBtn" type="button" class="btn btn-secondary">Clear Draft</button>
            <button id="annSendBtn" type="button" class="btn btn-primary">Post Announcement to Server</button>
          </div>
        </div>

        <div class="preview-split">
          <div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="annChan">Target Text Channel</label>
                <select id="annChan" class="select-control">
                  <option value="">Select text channel</option>
                  ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="annMode">Post Style</label>
                <select id="annMode" class="select-control">
                  <option value="card" selected>V2 Container Card</option>
                  <option value="plain">Plain Text Message</option>
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="annPingType">Mention / Ping</label>
                <select id="annPingType" class="select-control">
                  <option value="none">No Ping</option>
                  <option value="everyone">@everyone</option>
                  <option value="here">@here</option>
                  <option value="role">Mention Role</option>
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="annPingRole">Role to Mention</label>
                <select id="annPingRole" class="select-control" disabled>
                  <option value="">Select role</option>
                  ${editableRoles.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="field-group" style="margin-top:12px">
              <div class="action-strip" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
                <label class="field-label" for="annTitle">Announcement Heading (Optional)</label>
                <div class="action-strip">
                  <button type="button" class="btn btn-secondary btn-sm" data-ann-preset="official">Official Broadcast</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-ann-preset="collab">Server Collab</button>
                </div>
              </div>
              <input id="annTitle" class="input-control" placeholder="e.g. OFFICIAL ANNOUNCEMENT | SERVER UPDATE" />
            </div>

            <div class="field-group" style="margin-top:12px">
              <div class="action-strip" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
                <label class="field-label" for="annDesc">Announcement Message</label>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <select id="annInsertChanSel" class="select-control" style="width:auto;min-width:155px;padding:5px 10px;font-size:12.5px">
                    <option value="">+ Insert #Channel</option>
                    ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
                  </select>
                  <select id="annInsertMaskedChanSel" class="select-control" style="width:auto;min-width:170px;padding:5px 10px;font-size:12.5px">
                    <option value="">+ Clean Link [name]</option>
                    ${textChannels.map((c) => `<option value="${esc(c.id)}" data-cname="${esc(c.name)}">[${esc(c.name)}] link</option>`).join("")}
                  </select>
                  <button type="button" id="annEmojiBtn" class="btn btn-secondary btn-sm" data-emoji-box="annDesc">+ Server Emoji</button>
                </div>
              </div>
              <div class="var-chips">
                ${formatChips
                  .map(
                    ([lbl, snip]) =>
                      `<button type="button" class="var-chip" data-insert-box="annDesc" data-insert-tag="${esc(snip)}">+ ${esc(lbl)}</button>`
                  )
                  .join("")}
              </div>
              <textarea id="annDesc" class="textarea-control" style="min-height:150px" placeholder="Type your server announcement message here..."></textarea>
            </div>

            <div class="form-grid" style="margin-top:12px">
              <div class="field-group">
                <label class="field-label" for="annColor">Accent Color</label>
                <div class="color-picker-wrap">
                  <input id="annColorPicker" type="color" class="color-picker" value="${esc(defaultColor)}" aria-label="Pick Card Accent Color" />
                  <input id="annColor" class="input-control mono" value="${esc(defaultColor)}" maxlength="7" />
                </div>
                <div class="color-swatches">
                  ${swatches
                    .map(
                      (sw) =>
                        `<button type="button" class="swatch-dot" style="background:${sw}" data-swatch-for="annColor" data-swatch-color="${sw}" title="${sw}"></button>`
                    )
                    .join("")}
                </div>
              </div>

              <div class="field-group">
                <label class="field-label" for="annThumbMode">Card Thumbnail</label>
                <select id="annThumbMode" class="select-control">
                  <option value="server">Server Icon</option>
                  <option value="bot">Bot Avatar</option>
                  <option value="none" selected>None</option>
                  <option value="url">Custom URL</option>
                </select>
              </div>

              <div class="field-group">
                <label class="field-label" for="annThumb">Custom Thumbnail URL</label>
                <input id="annThumb" class="input-control" placeholder="Used when Thumbnail = Custom URL" />
              </div>

              <div class="field-group">
                <label class="field-label" for="annImage">Banner Image URL (Optional)</label>
                <input id="annImage" class="input-control" placeholder="https://..." />
              </div>

              <div class="field-group">
                <label class="field-label" for="annFooter">Card Footer Text (Optional)</label>
                <input id="annFooter" class="input-control" value="${esc(`\`${d.guild.name} • Official Broadcast\``)}" placeholder="Footer text (or none)" />
              </div>

              <div class="field-group">
                <label class="field-label" for="annBtnLabel">Link Button Label (Optional)</label>
                <input id="annBtnLabel" class="input-control" placeholder="e.g. Read Rules" maxlength="80" />
              </div>

              <div class="field-group">
                <label class="field-label" for="annBtnUrl">Link Button URL (Optional)</label>
                <input id="annBtnUrl" class="input-control" placeholder="https://..." />
              </div>
            </div>
          </div>

          <div id="annLivePreview"></div>
        </div>
      </section>
    `;

    bindInsertChips();

    const updateAnnPreview = () => {
      const target = document.getElementById("annLivePreview");
      if (!target) return;
      const mode = document.getElementById("annMode").value;
      const pingType = document.getElementById("annPingType").value;
      const pingRoleSel = document.getElementById("annPingRole");
      if (pingRoleSel) pingRoleSel.disabled = pingType !== "role";

      const chanSel = document.getElementById("annChan");
      const chanName = chanSel?.selectedOptions?.[0]?.textContent || "#announcements";
      const thumbMode = document.getElementById("annThumbMode").value;
      const rawThumbUrl = document.getElementById("annThumb").value.trim();

      let thumbSrc = null;
      let thumbFallback = "";
      if (thumbMode === "server") {
        thumbSrc = d.guild.icon || null;
        if (!thumbSrc) thumbFallback = d.guild.name.slice(0, 2).toUpperCase();
      } else if (thumbMode === "bot") {
        thumbSrc = state.overview?.bot?.avatar || null;
        if (!thumbSrc) thumbFallback = "BOT";
      } else if (thumbMode === "url" && /^https?:\/\/.+/i.test(rawThumbUrl)) {
        thumbSrc = rawThumbUrl;
      }

      let pingLine = "";
      if (pingType === "everyone") pingLine = "@everyone";
      else if (pingType === "here") pingLine = "@here";
      else if (pingType === "role" && pingRoleSel?.value) {
        pingLine = `<@&${pingRoleSel.value}>`;
      }

      const rawTitle = document.getElementById("annTitle").value.trim();
      const rawBody = document.getElementById("annDesc").value.trim();
      const combinedBody = [pingLine, rawBody].filter(Boolean).join("\n\n");
      const footerInput = document.getElementById("annFooter").value.trim();

      target.innerHTML = buildDiscordPreviewHtml({
        channelLabel: chanName.startsWith("#") ? chanName : "#announcements",
        embed: mode === "card",
        title: rawTitle || (mode === "card" && !combinedBody ? "Announcement Heading" : ""),
        body: combinedBody || "Type your announcement message to preview how it appears in Discord.",
        accentColor: document.getElementById("annColor").value.trim() || defaultColor,
        thumbnailSrc: thumbSrc,
        thumbnailFallback: thumbFallback,
        imageUrl: document.getElementById("annImage").value.trim() || "",
        footer: footerInput.toLowerCase() === "none" ? "" : (footerInput || d.guild.name),
        buttonLabel: document.getElementById("annBtnLabel").value.trim() || "",
        botName: d.guild.botNickname || state.overview?.bot?.name || "𝒁𝒐𝒚𝒂",
        botAvatar: d.guild.botAvatar || state.overview?.bot?.avatar || null,
        vars: {
          serverName: d.guild.name,
          memberCount: d.guild.memberCount,
          guildId: d.guild.id,
          chanMap,
          roleMap
        }
      });
    };

    updateAnnPreview();
    bindInsertChips();
    bindColorSync("annColor", "annColorPicker", updateAnnPreview);
    document.getElementById("annInsertChanSel")?.addEventListener("change", (e) => {
      const cid = e.target.value;
      if (!cid) return;
      insertAtBoxCursor(document.getElementById("annDesc"), `<#${cid}>`);
      e.target.value = "";
    });
    document.getElementById("annInsertMaskedChanSel")?.addEventListener("change", (e) => {
      const cid = e.target.value;
      if (!cid) return;
      const opt = e.target.selectedOptions?.[0];
      const cname = opt?.dataset?.cname || chanMap[cid]?.replace(/^#/, "") || "channel";
      insertAtBoxCursor(document.getElementById("annDesc"), `[${cname}](https://discord.com/channels/${d.guild.id}/${cid})`);
      e.target.value = "";
    });
    [
      "annChan",
      "annMode",
      "annPingType",
      "annPingRole",
      "annTitle",
      "annColor",
      "annDesc",
      "annThumbMode",
      "annThumb",
      "annImage",
      "annFooter",
      "annBtnLabel"
    ].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", updateAnnPreview);
      document.getElementById(id)?.addEventListener("change", updateAnnPreview);
    });

    document.querySelectorAll("[data-ann-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.annPreset;
        if (kind === "collab") {
          document.getElementById("annTitle").value = `OFFICIAL ANNOUNCEMENT | SERVER COLLABORATION`;
          document.getElementById("annDesc").value = [
            `We are pleased to officially announce a new **Collaboration** between **${d.guild.name} × PARTNER**.`,
            "",
            "This partnership marks the beginning of a stronger connection between our communities, bringing both servers together to build a more united, active, and engaging environment.",
            "",
            "Through this collaboration, we look forward to creating new opportunities, strengthening our communities, and building something great together.",
            "",
            "This is more than just a collaboration — it's the beginning of a new chapter.",
            "",
            "*TWO COMMUNITIES. ONE CONNECTION. A STRONGER FUTURE.*",
            "",
            `— **${d.guild.name.toUpperCase()} MANAGEMENT**`
          ].join("\n");
        } else {
          document.getElementById("annTitle").value = `OFFICIAL ANNOUNCEMENT | ${d.guild.name.toUpperCase()}`;
          document.getElementById("annDesc").value = [
            `We are pleased to share an official update for **${d.guild.name}**.`,
            "",
            "Thank you for being part of our growing community and helping keep this space active, welcoming, and engaging.",
            "",
            "*ONE COMMUNITY. ONE VISION. STRONGER TOGETHER.*",
            "",
            `— **${d.guild.name.toUpperCase()} MANAGEMENT**`
          ].join("\n");
        }
        document.getElementById("annMode").value = "card";
        document.getElementById("annFooter").value = `\`${d.guild.name} • Official Broadcast\``;
        updateAnnPreview();
        toast("Applied official broadcast template.");
      });
    });

    document.getElementById("annClearBtn")?.addEventListener("click", () => {
      document.getElementById("annTitle").value = "";
      document.getElementById("annDesc").value = "";
      document.getElementById("annImage").value = "";
      document.getElementById("annThumb").value = "";
      document.getElementById("annBtnLabel").value = "";
      document.getElementById("annBtnUrl").value = "";
      document.getElementById("annPingType").value = "none";
      updateAnnPreview();
    });

    document.getElementById("annSendBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("annSendBtn");
      const channelId = document.getElementById("annChan").value;
      const mode = document.getElementById("annMode").value;
      const pingType = document.getElementById("annPingType").value;
      const pingRoleId = document.getElementById("annPingRole").value || null;
      const title = document.getElementById("annTitle").value.trim();
      const description = document.getElementById("annDesc").value.trim();
      const thumbMode = document.getElementById("annThumbMode").value;
      const customThumb = document.getElementById("annThumb").value.trim();

      if (!channelId) return toast("Select a target text channel first.", "error");
      if (!title && !description) return toast("Type a heading or announcement message.", "error");

      let thumbnailUrl = null;
      if (thumbMode === "server" || thumbMode === "bot") thumbnailUrl = thumbMode;
      else if (thumbMode === "url" && customThumb) thumbnailUrl = customThumb;

      btn.disabled = true;
      btn.textContent = "Posting...";
      try {
        const res = await api(`/api/guild/${d.guild.id}/announce`, {
          method: "POST",
          body: {
            channelId,
            mode,
            pingType,
            pingRoleId,
            title,
            description,
            hexColor: document.getElementById("annColor").value.trim(),
            imageUrl: document.getElementById("annImage").value.trim() || null,
            thumbnailUrl,
            footer: document.getElementById("annFooter").value.trim() || "none",
            buttonLabel: document.getElementById("annBtnLabel").value.trim() || null,
            buttonUrl: document.getElementById("annBtnUrl").value.trim() || null
          }
        });
        toast(`Announcement posted to #${res.channelName || "channel"}.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Post Announcement to Server";
      }
    });
  }

  function renderMusic() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to inspect active voice playback.");
    const m = d.music;
    const vcs = d.voiceChannels || [];
    const vcMeta = d.ownervc || {};
    const activeVc =
      vcs.find((v) => v.id === (state.selectedVcId || vcMeta.channelId || m.voiceChannelId)) ||
      vcs[0] ||
      null;

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Dispatch Track or Playlist</h2>
            <p class="card-subtitle">Start playback or enqueue audio directly into a server voice channel</p>
          </div>
          <span class="badge ${m.playing ? "badge-accent" : m.paused ? "badge-warn" : "badge-neutral"}">
            ${m.playing ? "STREAMING" : m.paused ? "PAUSED" : "READY"}
          </span>
        </div>

        <div class="form-grid">
          <div class="field-group" style="grid-column:span 2">
            <label class="field-label" for="musicPlayQuery">Song Name, Artist, or Playlist URL</label>
            <input id="musicPlayQuery" class="input-control" placeholder="Enter track name, YouTube link, or Spotify URL" />
          </div>

          <div class="field-group">
            <label class="field-label" for="musicPlayVc">Destination Voice Channel</label>
            <select id="musicPlayVc" class="select-control">
              ${
                vcs.length === 0
                  ? `<option value="">No voice channels found</option>`
                  : vcs
                      .map(
                        (v) =>
                          `<option value="${esc(v.id)}" ${activeVc?.id === v.id ? "selected" : ""}>${esc(v.name)} (${(v.members || []).length} active)</option>`
                      )
                      .join("")
              }
            </select>
          </div>
        </div>

        <div class="action-strip" style="margin-top:14px">
          <button id="musicPlayBtn" type="button" class="btn btn-primary" ${vcs.length === 0 ? "disabled" : ""}>Play / Enqueue Track</button>
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Active Audio Session</h2>
              <p class="card-subtitle">Engine: ${esc(m.engine)} ${m.voiceChannelName ? `· Channel: ${esc(m.voiceChannelName)}` : ""}</p>
            </div>
            <span class="badge ${m.playing ? "badge-accent" : m.paused ? "badge-warn" : "badge-neutral"}">
              ${m.playing ? "PLAYING" : m.paused ? "PAUSED" : "IDLE"}
            </span>
          </div>

          ${
            !m.active || !m.current
              ? `<div class="state-panel" style="padding:28px 16px;border-style:dashed">
                   <div class="state-title" style="font-size:14px">No Active Voice Playback</div>
                   <p class="state-desc" style="margin:0">Enter a track or playlist URL above to stream in ${esc(d.guild.name)}.</p>
                 </div>`
              : `<div>
                   <div style="font-size:17px;font-weight:600;margin-bottom:4px">${esc(m.current.title)}</div>
                   <div style="color:var(--text-secondary);font-size:13px;margin-bottom:14px">${esc(m.current.author)} · <span class="mono">${formatDuration(m.current.position)} / ${formatDuration(m.current.duration)}</span></div>

                   <div class="action-strip" style="margin-bottom:16px">
                     <button type="button" class="btn btn-primary" data-music-act="${m.paused ? "resume" : "pause"}">${m.paused ? "Resume" : "Pause"}</button>
                     <button type="button" class="btn btn-secondary" data-music-act="skip">Skip</button>
                     <button type="button" class="btn btn-secondary" data-music-act="shuffle">Shuffle</button>
                     <button type="button" class="btn btn-secondary" data-music-act="switch_direct" title="Switch playback to native Direct Opus engine if Lavalink lags">Direct Engine</button>
                     <button type="button" class="btn btn-danger" data-music-act="stop">Stop</button>
                   </div>

                   <div class="form-grid" style="margin-bottom:14px">
                     <div class="field-group">
                       <label class="field-label" for="musicSeekSec">Seek Position (Seconds)</label>
                       <div class="action-strip">
                         <input id="musicSeekSec" type="number" min="0" class="input-control mono" placeholder="e.g. 60" value="${Math.floor((m.current.position || 0) / 1000)}" />
                         <button id="musicSeekApply" type="button" class="btn btn-secondary btn-sm">Seek</button>
                       </div>
                     </div>
                   </div>

                   <div class="form-grid">
                     <div class="field-group">
                       <label class="field-label" for="musicVolRange">Volume (${m.volume}%)</label>
                       <div class="action-strip">
                         <input id="musicVolRange" type="range" min="1" max="300" class="range-slider" value="${m.volume}" />
                         <button id="musicVolApply" type="button" class="btn btn-secondary btn-sm">Apply</button>
                       </div>
                     </div>

                     <div class="field-group">
                       <label class="field-label" for="musicLoopSel">Loop Mode</label>
                       <select id="musicLoopSel" class="select-control">
                         <option value="none" ${m.loop === "none" ? "selected" : ""}>Off</option>
                         <option value="track" ${m.loop === "track" ? "selected" : ""}>Current Track</option>
                         <option value="queue" ${m.loop === "queue" ? "selected" : ""}>Entire Queue</option>
                       </select>
                     </div>
                   </div>

                   <div style="margin-top:16px">
                     <span class="section-caption">DSP AUDIO FILTERS</span>
                     <div class="filter-pills">
                       ${["clear", ...d.filtersList.filter((f) => f !== "clear")]
                         .map(
                           (f) =>
                             `<button type="button" class="pill-btn ${(m.activeFilter || "clear") === f ? "active" : ""}" data-music-filter="${esc(f)}">${esc(f)}</button>`
                         )
                         .join("")}
                     </div>
                   </div>
                 </div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Upcoming Queue (${m.queueLength || 0})</h2>
              <p class="card-subtitle">Tracks scheduled after current playback</p>
            </div>
            ${m.active ? `<button type="button" class="btn btn-secondary btn-sm" data-music-act="autoplay">Autoplay: ${m.autoplay ? "ON" : "OFF"}</button>` : ""}
          </div>

          ${
            !m.queue || m.queue.length === 0
              ? `<div class="state-panel" style="padding:28px 16px;border-style:dashed">
                   <div class="state-title" style="font-size:14px">Queue Empty</div>
                   <p class="state-desc" style="margin:0">Additional requested tracks will appear here.</p>
                 </div>`
              : `<div class="table-scroll">
                   <table class="data-table">
                     <thead><tr><th>#</th><th>Title</th><th>Artist</th><th>Length</th><th>Action</th></tr></thead>
                     <tbody>
                       ${m.queue
                         .map(
                           (t) =>
                             `<tr><td class="mono">${t.index}</td><td class="td-strong">${esc(t.title)}</td><td>${esc(t.author)}</td><td class="mono">${formatDuration(t.duration)}</td><td><button type="button" class="btn btn-danger btn-sm" data-music-rm="${t.index}">Remove</button></td></tr>`
                         )
                         .join("")}
                     </tbody>
                   </table>
                 </div>`
          }
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Owner Voice Room Controls</h2>
            <p class="card-subtitle">Lock access, toggle visibility, bulk-mute members, set bitrate, or disconnect users</p>
          </div>
          <div class="action-strip">
            <span class="badge ${vcMeta.locked ? "badge-down" : "badge-neutral"}">${vcMeta.locked ? "LOCKED" : "OPEN"}</span>
            <span class="badge ${vcMeta.hidden ? "badge-warn" : "badge-neutral"}">${vcMeta.hidden ? "HIDDEN" : "VISIBLE"}</span>
          </div>
        </div>

        ${
          !activeVc
            ? `<div class="state-panel" style="padding:28px 16px;border-style:dashed">
                 <div class="state-title" style="font-size:14px">No Voice Channels Found</div>
                 <p class="state-desc" style="margin:0">Create a voice channel in Discord to manage room permissions here.</p>
               </div>`
            : `
              <div class="form-grid">
                <div class="field-group">
                  <label class="field-label" for="vcCtrlChan">Managed Voice Channel</label>
                  <select id="vcCtrlChan" class="select-control">
                    ${vcs.map((v) => `<option value="${esc(v.id)}" ${activeVc.id === v.id ? "selected" : ""}>${esc(v.name)} (${(v.members || []).length} connected)</option>`).join("")}
                  </select>
                </div>

                <div class="field-group">
                  <label class="field-label" for="vcBitrateInput">Bitrate (8-384 kbps)</label>
                  <div class="action-strip">
                    <input id="vcBitrateInput" type="number" min="8" max="384" class="input-control mono" value="${activeVc.bitrate || 64}" />
                    <button id="vcBitrateBtn" type="button" class="btn btn-secondary">Apply Bitrate</button>
                  </div>
                </div>
              </div>

              <div class="action-strip" style="margin-top:14px;flex-wrap:wrap">
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="lock">Lock Room</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="unlock">Unlock Room</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="hide">Hide Room</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="unhide">Unhide Room</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="mute_all">Mute All</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="unmute_all">Unmute All</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="deafen_all">Deafen All</button>
                <button type="button" class="btn btn-secondary btn-sm" data-vc-act="undeafen_all">Undeafen All</button>
                <button type="button" class="btn btn-danger btn-sm" data-vc-act="clear_vc">Clear Room</button>
              </div>

              <div class="table-scroll" style="margin-top:16px">
                ${
                  (activeVc.members || []).length === 0
                    ? `<div style="color:var(--text-muted);font-size:12.5px">No members currently connected to ${esc(activeVc.name)}.</div>`
                    : `<table class="data-table">
                        <thead><tr><th>Member</th><th>User ID</th><th>Voice State</th><th>Action</th></tr></thead>
                        <tbody>
                          ${activeVc.members
                            .map(
                              (mem) => `
                            <tr>
                              <td class="td-strong">${esc(mem.tag)}</td>
                              <td class="mono">${esc(mem.id)}</td>
                              <td>
                                <span class="badge ${mem.mute ? "badge-warn" : "badge-neutral"}">${mem.mute ? "Muted" : "Live"}</span>
                                ${mem.deaf ? `<span class="badge badge-warn">Deafened</span>` : ""}
                              </td>
                              <td><button type="button" class="btn btn-danger btn-sm" data-vc-kick="${esc(mem.id)}">Disconnect</button></td>
                            </tr>`
                            )
                            .join("")}
                        </tbody>
                      </table>`
                }
              </div>
            `
        }
      </section>
    `;

    document.getElementById("musicPlayBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("musicPlayBtn");
      const query = document.getElementById("musicPlayQuery").value.trim();
      const voiceChannelId = document.getElementById("musicPlayVc").value;
      if (!query) return toast("Enter a song title or playlist URL.", "error");
      btn.disabled = true;
      btn.textContent = "Queuing...";
      try {
        const res = await api(`/api/guild/${d.guild.id}/music/play`, {
          method: "POST",
          body: { query, voiceChannelId }
        });
        toast(`Queued: ${res.queuedTitle || query}`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "Play / Enqueue Track";
      }
    });

    document.querySelectorAll("[data-music-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/music`, {
            method: "POST",
            body: { action: btn.dataset.musicAct }
          });
          toast(`Playback command sent: ${btn.dataset.musicAct}`);
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("musicSeekApply")?.addEventListener("click", async () => {
      try {
        const val = Number(document.getElementById("musicSeekSec")?.value) || 0;
        await api(`/api/guild/${d.guild.id}/music`, {
          method: "POST",
          body: { action: "seek", value: val }
        });
        toast(`Seeked to ${val}s`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-music-rm]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/music`, {
            method: "POST",
            body: { action: "remove_track", value: Number(btn.dataset.musicRm) }
          });
          toast("Removed track from queue.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("musicVolApply")?.addEventListener("click", async () => {
      try {
        const val = Number(document.getElementById("musicVolRange").value) || 100;
        await api(`/api/guild/${d.guild.id}/music`, {
          method: "POST",
          body: { action: "volume", value: val }
        });
        toast(`Volume set to ${val}%`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("musicLoopSel")?.addEventListener("change", async (e) => {
      try {
        await api(`/api/guild/${d.guild.id}/music`, {
          method: "POST",
          body: { action: "loop", value: e.target.value }
        });
        toast(`Loop mode: ${e.target.value}`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-music-filter]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/music`, {
            method: "POST",
            body: { action: "filter", value: btn.dataset.musicFilter }
          });
          toast(`Audio filter: ${btn.dataset.musicFilter}`);
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("vcCtrlChan")?.addEventListener("change", (e) => {
      state.selectedVcId = e.target.value;
      renderMusic();
    });

    document.getElementById("vcBitrateBtn")?.addEventListener("click", async () => {
      const channelId = document.getElementById("vcCtrlChan")?.value;
      const value = Number(document.getElementById("vcBitrateInput")?.value) || 64;
      try {
        await api(`/api/guild/${d.guild.id}/ownervc`, {
          method: "POST",
          body: { channelId, action: "bitrate", value }
        });
        toast(`Voice bitrate updated to ${value} kbps.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-vc-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const channelId = document.getElementById("vcCtrlChan")?.value;
        try {
          await api(`/api/guild/${d.guild.id}/ownervc`, {
            method: "POST",
            body: { channelId, action: btn.dataset.vcAct }
          });
          toast(`Voice action executed: ${btn.dataset.vcAct}`);
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-vc-kick]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const channelId = document.getElementById("vcCtrlChan")?.value;
        try {
          await api(`/api/guild/${d.guild.id}/ownervc`, {
            method: "POST",
            body: { channelId, action: "disconnect_member", targetId: btn.dataset.vcKick }
          });
          toast("Member disconnected from voice channel.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderExtra() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to access Extra bot and server utilities.");
    const bots = d.bots || [];
    const textChannels = d.channels.filter((c) => c.type === "text");
    const allChannels = d.channels || [];

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Existing Server Bots &amp; Quarantine (${bots.length})</h2>
            <p class="card-subtitle">Inspect all third-party bots in ${esc(d.guild.name)}, strip elevated roles, or kick bots directly</p>
          </div>
          <div class="action-strip">
            <input id="extraBotSearch" class="input-control" style="width:220px" placeholder="Filter bots by name or ID..." />
            <button id="extraKickSweepBtn" type="button" class="btn btn-danger btn-sm">Sweep Unwhitelisted Bots</button>
          </div>
        </div>

        <div class="table-scroll" style="max-height:380px">
          ${
            bots.length === 0
              ? `<div style="color:var(--text-secondary);font-size:13.5px">No bot accounts found in guild cache.</div>`
              : `<table class="data-table">
                  <thead>
                    <tr><th>Bot Account</th><th>Username</th><th>Full Bot ID</th><th>Role / Security</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    ${bots
                      .map(
                        (b) => `
                      <tr data-extra-bot-row="${esc(`${b.displayName} ${b.username} ${b.tag} ${b.id}`.toLowerCase())}">
                        <td class="td-strong">
                          <div class="member-option-left">
                            <div class="member-option-avatar" style="width:30px;height:30px;font-size:11px">
                              ${b.avatar ? `<img src="${esc(b.avatar)}" alt="" />` : esc((b.displayName || "B").slice(0, 2).toUpperCase())}
                            </div>
                            <span>${esc(b.displayName)}</span>
                          </div>
                        </td>
                        <td class="mono">${esc(b.tag)}</td>
                        <td class="mono td-strong">${esc(b.id)}</td>
                        <td>
                          ${b.isSelf ? `<span class="badge badge-accent">THIS BOT</span>` : ""}
                          ${b.isAdmin ? `<span class="badge badge-down">ADMIN</span>` : ""}
                          ${b.whitelisted ? `<span class="badge badge-up">WHITELISTED</span>` : `<span class="badge badge-neutral">${esc(b.highestRole || "Bot Role")}</span>`}
                        </td>
                        <td>
                          ${
                            b.isSelf
                              ? `<span class="kpi-sub">Active Controller</span>`
                              : `<div class="action-strip">
                                   <button type="button" class="btn btn-secondary btn-sm" data-strip-bot="${esc(b.id)}">Strip Roles</button>
                                   <button type="button" class="btn btn-danger btn-sm" data-kick-bot="${esc(b.id)}" ${b.kickable ? "" : "disabled"}>Kick Bot</button>
                                 </div>`
                          }
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Channel Manager &amp; Slowmode</h2>
              <p class="card-subtitle">Create new channels, adjust slowmode delay, lock chat, or remove channels</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="extraChanName">New Channel Name</label>
              <input id="extraChanName" class="input-control" placeholder="e.g. staff-lounge" maxlength="96" />
            </div>

            <div class="field-group">
              <label class="field-label" for="extraChanType">Channel Type</label>
              <select id="extraChanType" class="select-control">
                <option value="text">Text Channel</option>
                <option value="voice">Voice Channel</option>
              </select>
            </div>
          </div>

          <div class="action-strip" style="margin-top:12px;margin-bottom:18px;padding-bottom:16px;border-bottom:1px solid var(--border-hairline)">
            <button id="extraCreateChanBtn" type="button" class="btn btn-primary btn-sm">Create Channel</button>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="extraChanTarget">Select Existing Channel</label>
              <select id="extraChanTarget" class="select-control">
                ${allChannels.map((c) => `<option value="${esc(c.id)}">${c.type === "voice" ? "[VC] " : "#"}${esc(c.name)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="extraSlowmodeSec">Slowmode Seconds (0-21600)</label>
              <input id="extraSlowmodeSec" type="number" min="0" max="21600" class="input-control mono" value="5" />
            </div>
          </div>

          <div class="action-strip" style="margin-top:12px;flex-wrap:wrap">
            <button id="extraSlowmodeBtn" type="button" class="btn btn-secondary btn-sm">Apply Slowmode</button>
            <button id="extraLockChanBtn" type="button" class="btn btn-secondary btn-sm">Lock Chat</button>
            <button id="extraUnlockChanBtn" type="button" class="btn btn-secondary btn-sm">Unlock Chat</button>
            <button id="extraDeleteChanBtn" type="button" class="btn btn-danger btn-sm">Delete Channel</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Verification Level &amp; Invite Generator</h2>
              <p class="card-subtitle">Set Discord gate level and generate timed or limited-use invites</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="extraVerifLevel">Discord Verification Level</label>
              <select id="extraVerifLevel" class="select-control">
                <option value="0" ${d.guild.verificationLevel === 0 ? "selected" : ""}>0 — Unrestricted (None)</option>
                <option value="1" ${d.guild.verificationLevel === 1 ? "selected" : ""}>1 — Low (Verified Email)</option>
                <option value="2" ${d.guild.verificationLevel === 2 ? "selected" : ""}>2 — Medium (5 Min Member)</option>
                <option value="3" ${d.guild.verificationLevel === 3 ? "selected" : ""}>3 — High (10 Min Member)</option>
                <option value="4" ${d.guild.verificationLevel === 4 ? "selected" : ""}>4 — Highest (Verified Phone)</option>
              </select>
            </div>
          </div>

          <div class="action-strip" style="margin-top:12px;margin-bottom:18px;padding-bottom:16px;border-bottom:1px solid var(--border-hairline)">
            <button id="extraVerifSaveBtn" type="button" class="btn btn-primary btn-sm">Update Verification Tier</button>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="extraInvChan">Invite Destination</label>
              <select id="extraInvChan" class="select-control">
                ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="extraInvMaxUses">Max Uses (0 = Unlimited)</label>
              <input id="extraInvMaxUses" type="number" min="0" max="100" class="input-control mono" value="10" />
            </div>

            <div class="field-group">
              <label class="field-label" for="extraInvAge">Expire After</label>
              <select id="extraInvAge" class="select-control">
                <option value="1800">30 Minutes</option>
                <option value="3600">1 Hour</option>
                <option value="86400" selected>24 Hours</option>
                <option value="604800">7 Days</option>
                <option value="0">Never Expire</option>
              </select>
            </div>
          </div>

          <div class="action-strip" style="margin-top:12px">
            <button id="extraInvCreateBtn" type="button" class="btn btn-secondary btn-sm">Generate Invite Link</button>
            <span id="extraInvOutput" class="mono" style="font-size:12.5px;color:#ffffff"></span>
          </div>
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Live Server Invites</h2>
              <p class="card-subtitle">Inspect active invites and revoke unauthorized links</p>
            </div>
            <button id="extraRefreshLiveBtn" type="button" class="btn btn-secondary btn-sm">Refresh Live Data</button>
          </div>
          <div id="extraInvitesWrap" class="table-scroll" style="max-height:320px">
            <div style="color:var(--text-secondary);font-size:13px">Loading active invites...</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Banned Members Audit</h2>
              <p class="card-subtitle">Review currently banned accounts and unban directly</p>
            </div>
          </div>
          <div id="extraBansWrap" class="table-scroll" style="max-height:320px">
            <div style="color:var(--text-secondary);font-size:13px">Loading server bans...</div>
          </div>
        </div>
      </section>
    `;

    const loadExtraLive = async () => {
      const invWrap = document.getElementById("extraInvitesWrap");
      const banWrap = document.getElementById("extraBansWrap");
      if (!invWrap || !banWrap) return;
      try {
        const res = await api(`/api/guild/${d.guild.id}/extra/overview`);
        const invites = res.invites || [];
        const bans = res.bans || [];

        invWrap.innerHTML = invites.length === 0
          ? `<div style="color:var(--text-secondary);font-size:13px">No active server invite links found.</div>`
          : `<table class="data-table">
              <thead><tr><th>Code</th><th>Channel</th><th>Creator</th><th>Uses</th><th>Action</th></tr></thead>
              <tbody>
                ${invites
                  .map(
                    (inv) => `
                  <tr>
                    <td class="mono td-strong">${esc(inv.code)}</td>
                    <td>#${esc(inv.channelName)}</td>
                    <td>${esc(inv.inviterTag)}</td>
                    <td class="mono">${inv.uses}${inv.maxUses ? `/${inv.maxUses}` : ""}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-revoke-inv="${esc(inv.code)}">Revoke</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`;

        banWrap.innerHTML = bans.length === 0
          ? `<div style="color:var(--text-secondary);font-size:13px">No banned users in ${esc(d.guild.name)}.</div>`
          : `<table class="data-table">
              <thead><tr><th>User</th><th>Full User ID</th><th>Reason</th><th>Action</th></tr></thead>
              <tbody>
                ${bans
                  .map(
                    (b) => `
                  <tr>
                    <td class="td-strong">${esc(b.tag)}</td>
                    <td class="mono">${esc(b.userId)}</td>
                    <td>${esc(b.reason)}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-extra-unban="${esc(b.userId)}">Unban</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`;

        invWrap.querySelectorAll("[data-revoke-inv]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            try {
              const r = await api(`/api/guild/${d.guild.id}/extra/invite`, {
                method: "POST",
                body: { action: "revoke", code: btn.dataset.revokeInv }
              });
              toast(r.message || "Invite revoked.");
              loadExtraLive();
            } catch (e) {
              toast(e.message, "error");
            }
          });
        });

        banWrap.querySelectorAll("[data-extra-unban]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            try {
              const r = await api(`/api/guild/${d.guild.id}/moderation/action`, {
                method: "POST",
                body: { action: "unban", targetId: btn.dataset.extraUnban, reason: "Unbanned from Extra Tools" }
              });
              toast(r.message || "Member unbanned.");
              loadExtraLive();
            } catch (e) {
              toast(e.message, "error");
            }
          });
        });
      } catch (e) {
        invWrap.innerHTML = `<div style="color:var(--status-down);font-size:13px">${esc(e.message)}</div>`;
        banWrap.innerHTML = `<div style="color:var(--status-down);font-size:13px">${esc(e.message)}</div>`;
      }
    };

    loadExtraLive();

    document.getElementById("extraRefreshLiveBtn")?.addEventListener("click", loadExtraLive);

    document.getElementById("extraBotSearch")?.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("[data-extra-bot-row]").forEach((row) => {
        row.style.display = !q || row.dataset.extraBotRow.includes(q) ? "" : "none";
      });
    });

    document.querySelectorAll("[data-kick-bot]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          const r = await api(`/api/guild/${d.guild.id}/extra/kick-bot`, {
            method: "POST",
            body: { action: "kick", botId: btn.dataset.kickBot }
          });
          toast(r.message || "Bot kicked from server.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
          btn.disabled = false;
        }
      });
    });

    document.querySelectorAll("[data-strip-bot]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const r = await api(`/api/guild/${d.guild.id}/extra/kick-bot`, {
            method: "POST",
            body: { action: "strip_roles", botId: btn.dataset.stripBot }
          });
          toast(r.message || "Bot roles stripped.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("extraKickSweepBtn")?.addEventListener("click", async () => {
      try {
        const r = await api(`/api/guild/${d.guild.id}/extra/kick-bot`, {
          method: "POST",
          body: { action: "kick_unwhitelisted" }
        });
        toast(r.message || "Unwhitelisted bots swept.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("extraCreateChanBtn")?.addEventListener("click", async () => {
      const name = document.getElementById("extraChanName").value.trim();
      const type = document.getElementById("extraChanType").value;
      try {
        const r = await api(`/api/guild/${d.guild.id}/extra/channel`, {
          method: "POST",
          body: { action: "create", name, type }
        });
        toast(r.message || "Channel created.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    const runChanAction = async (action) => {
      const channelId = document.getElementById("extraChanTarget").value;
      const slowmodeSec = Number(document.getElementById("extraSlowmodeSec").value) || 0;
      try {
        const r = await api(`/api/guild/${d.guild.id}/extra/channel`, {
          method: "POST",
          body: { action, channelId, slowmodeSec }
        });
        toast(r.message || `Channel ${action} complete.`);
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    };

    document.getElementById("extraSlowmodeBtn")?.addEventListener("click", () => runChanAction("slowmode"));
    document.getElementById("extraLockChanBtn")?.addEventListener("click", () => runChanAction("lock"));
    document.getElementById("extraUnlockChanBtn")?.addEventListener("click", () => runChanAction("unlock"));
    document.getElementById("extraDeleteChanBtn")?.addEventListener("click", () => runChanAction("delete"));

    document.getElementById("extraVerifSaveBtn")?.addEventListener("click", async () => {
      const verificationLevel = Number(document.getElementById("extraVerifLevel").value);
      try {
        const r = await api(`/api/guild/${d.guild.id}/extra/security`, {
          method: "POST",
          body: { verificationLevel }
        });
        toast(r.message || "Verification level updated.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("extraInvCreateBtn")?.addEventListener("click", async () => {
      const channelId = document.getElementById("extraInvChan").value;
      const maxUses = Number(document.getElementById("extraInvMaxUses").value) || 0;
      const maxAgeSec = Number(document.getElementById("extraInvAge").value) || 0;
      try {
        const r = await api(`/api/guild/${d.guild.id}/extra/invite`, {
          method: "POST",
          body: { action: "create", channelId, maxUses, maxAgeSec }
        });
        const out = document.getElementById("extraInvOutput");
        if (out) out.textContent = r.inviteUrl || r.code || "";
        toast("Invite link generated.");
        loadExtraLive();
      } catch (e) {
        toast(e.message, "error");
      }
    });
  }

  function renderBackups() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a server to manage snapshots and log channels.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const logSpecs = Array.isArray(d.logSpecs) && d.logSpecs.length > 0
      ? d.logSpecs
      : [
          { key: "antinuke", group: "security", label: "Anti-Nuke Audit" },
          { key: "security", group: "security", label: "Security Incidents" },
          { key: "mod", group: "moderation", label: "Moderation Feed" },
          { key: "ban", group: "moderation", label: "Ban & Unban Feed" },
          { key: "automod", group: "moderation", label: "AutoMod Violations" },
          { key: "message", group: "content", label: "Message Deletes & Edits" },
          { key: "voice", group: "structure", label: "Voice Activity" }
        ];
    const logGroups = Array.isArray(d.logGroups) && d.logGroups.length > 0
      ? d.logGroups
      : [
          { id: "security", label: "Security & Raid" },
          { id: "moderation", label: "Moderation & Safety" },
          { id: "structure", label: "Server Structure" },
          { id: "content", label: "Content & Social" }
        ];
    const mappedCount = logSpecs.filter((s) => Boolean(d.logs?.[s.key])).length;

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Server Snapshots (${d.backups.length})</h2>
            <p class="card-subtitle">Archive channels, roles, overwrites, and recent channel messages</p>
          </div>
          <div class="action-strip">
            <input id="newBackupName" class="input-control" style="width:220px" placeholder="Snapshot label (optional)" />
            <button id="createBackupBtn" type="button" class="btn btn-primary">Create Snapshot</button>
          </div>
        </div>

        ${
          d.backups.length === 0
            ? `<div class="state-panel" style="padding:28px 16px;border-style:dashed">
                 <div class="state-title" style="font-size:14px">No Saved Snapshots</div>
                 <p class="state-desc" style="margin:0">Create a server snapshot to enable instant full recovery.</p>
               </div>`
            : `<div class="table-scroll">
                 <table class="data-table">
                   <thead>
                     <tr><th>Snapshot ID</th><th>Name</th><th>Created</th><th>Roles</th><th>Channels</th><th>Messages</th><th>Actions</th></tr>
                   </thead>
                   <tbody>
                     ${d.backups
                       .map(
                         (b) => `
                       <tr>
                         <td class="mono">${esc(b.id)}</td>
                         <td class="td-strong">${esc(b.name)}</td>
                         <td class="mono">${esc(formatTime(b.createdAt))}</td>
                         <td class="mono">${b.rolesCount}</td>
                         <td class="mono">${b.channelsCount}</td>
                         <td class="mono">${b.messagesCount}</td>
                         <td>
                           <div class="action-strip">
                             <button type="button" class="btn btn-secondary btn-sm" data-restore-bk="${esc(b.id)}">Restore</button>
                             <button type="button" class="btn btn-danger btn-sm" data-delete-bk="${esc(b.id)}">Delete</button>
                           </div>
                         </td>
                       </tr>`
                       )
                       .join("")}
                   </tbody>
                 </table>
               </div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Audit Log Routing (${mappedCount}/${logSpecs.length} Active Feeds)</h2>
            <p class="card-subtitle">Deploy all 25 private audit channels automatically in 1 click or bind channels manually per group</p>
          </div>
          <div class="action-strip">
            <button id="autoDeployLogsBtn" type="button" class="btn btn-secondary">🌸 1-Click Auto-Deploy All 25 Logs</button>
            <button id="saveLogsBtn" type="button" class="btn btn-primary">Save Log Channels</button>
          </div>
        </div>

        ${logGroups
          .map((grp) => {
            const specs = logSpecs.filter((s) => s.group === grp.id);
            if (specs.length === 0) return "";
            return `
            <div class="log-group-card">
              <span class="section-caption">${esc(grp.label.toUpperCase())}</span>
              <div class="form-grid">
                ${specs
                  .map(
                    (s) => `
                  <div class="field-group">
                    <label class="field-label" for="log_${esc(s.key)}">${esc(s.emoji || "•")} ${esc(s.label)}</label>
                    <select id="log_${esc(s.key)}" data-log-key="${esc(s.key)}" class="select-control">
                      <option value="">Unassigned</option>
                      ${textChannels
                        .map((c) => `<option value="${esc(c.id)}" ${d.logs[s.key] === c.id ? "selected" : ""}>#${esc(c.name)}</option>`)
                        .join("")}
                    </select>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>`;
          })
          .join("")}
      </section>
    `;

    document.getElementById("autoDeployLogsBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("autoDeployLogsBtn");
      btn.disabled = true;
      btn.textContent = "Deploying 25 Channels...";
      try {
        const res = await api(`/api/guild/${d.guild.id}/logs/auto-deploy`, { method: "POST", body: {} });
        toast(res.message || "25 audit log channels deployed.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "🌸 1-Click Auto-Deploy All 25 Logs";
      }
    });

    document.getElementById("createBackupBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("createBackupBtn");
      btn.disabled = true;
      btn.textContent = "Archiving...";
      try {
        const name = document.getElementById("newBackupName").value.trim();
        await api(`/api/guild/${d.guild.id}/backups/create`, { method: "POST", body: { name } });
        toast("Server snapshot captured.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
        btn.textContent = "Create Snapshot";
      }
    });

    document.querySelectorAll("[data-restore-bk]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        btn.textContent = "Restoring...";
        try {
          const r = await api(`/api/guild/${d.guild.id}/backups/${btn.dataset.restoreBk}/restore`, { method: "POST" });
          toast(`Restored ${r.stats.channelsRestored} channels and ${r.stats.rolesRestored} roles.`);
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
          btn.disabled = false;
          btn.textContent = "Restore";
        }
      });
    });

    document.querySelectorAll("[data-delete-bk]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/backups/${btn.dataset.deleteBk}`, { method: "DELETE" });
          toast("Snapshot deleted.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("saveLogsBtn")?.addEventListener("click", async () => {
      const logs = {};
      document.querySelectorAll("[data-log-key]").forEach((sel) => {
        logs[sel.dataset.logKey] = sel.value || null;
      });
      try {
        await api(`/api/guild/${d.guild.id}/automation`, { method: "POST", body: { logs } });
        toast("Audit log channels updated.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });
  }

  function renderAutomation() {
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to edit automation and welcome modules.");
    const auto = d.automation;
    const sec = d.securityExtras;
    const textChannels = d.channels.filter((c) => c.type === "text");
    const editableRoles = d.roles.filter((r) => !r.managed);
    const chanMap = Object.fromEntries(d.channels.map((c) => [c.id, `#${c.name}`]));
    const autoresponders = d.autoresponders || [];
    const autoreact = d.autoreact || { channels: [], words: [] };
    const commands = d.commands || [];

    els.mainContent.innerHTML = `
      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Core Server Behavior</h2>
              <p class="card-subtitle">Prefix, auto-role onboarding, and audio defaults</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="autoPrefix">Primary Command Prefix</label>
              <input id="autoPrefix" class="input-control mono" maxlength="5" value="${esc(auto.prefix)}" />
            </div>

            <div class="field-group">
              <label class="field-label" for="autoExtraPrefixes">Extra Prefixes (comma separated)</label>
              <input id="autoExtraPrefixes" class="input-control mono" placeholder="e.g. ., ?, $, -" value="${esc((auto.prefixes || []).join(", "))}" />
            </div>

            <div class="field-group">
              <label class="field-label" for="autoVol">Default Volume (%)</label>
              <input id="autoVol" type="number" min="1" max="300" class="input-control mono" value="${d.guild.defaultVolume}" />
            </div>

            <div class="field-group">
              <label class="field-label" for="autoRoleHuman">Human Auto-Role</label>
              <select id="autoRoleHuman" class="select-control">
                <option value="">Disabled</option>
                ${editableRoles.map((r) => `<option value="${esc(r.id)}" ${auto.autorole?.humans === r.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="autoRoleBot">Bot Auto-Role</label>
              <select id="autoRoleBot" class="select-control">
                <option value="">Disabled</option>
                ${editableRoles.map((r) => `<option value="${esc(r.id)}" ${auto.autorole?.bots === r.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="autoNickPrefix">Auto-Nick Prefix</label>
              <input id="autoNickPrefix" class="input-control" placeholder="e.g. [Member]" value="${esc(auto.autonick?.prefix || "")}" />
            </div>
          </div>

          <div class="action-strip" style="margin-top:14px">
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="autoNickOn" type="checkbox" ${auto.autonick?.enabled ? "checked" : ""} /> Enable Auto-Nick
            </label>
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="auto247" type="checkbox" ${d.guild.is247 ? "checked" : ""} /> 24/7 Voice Persistence
            </label>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Raid, Alt &amp; Vanity Guards</h2>
              <p class="card-subtitle">Automated perimeter defenses on member join and invite updates</p>
            </div>
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="antiRaidMax">Anti-Raid Max Joins (10s)</label>
              <input id="antiRaidMax" type="number" min="2" max="50" class="input-control mono" value="${sec.antiraid.maxJoins || 5}" />
            </div>

            <div class="field-group">
              <label class="field-label" for="antiRaidAct">Anti-Raid Action</label>
              <select id="antiRaidAct" class="select-control">
                <option value="kick" ${sec.antiraid.action === "kick" ? "selected" : ""}>Kick Raiders</option>
                <option value="lock" ${sec.antiraid.action === "lock" ? "selected" : ""}>Lock Verification</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="antiAltDays">Anti-Alt Min Account Age (Days)</label>
              <input id="antiAltDays" type="number" min="1" max="365" class="input-control mono" value="${sec.antialt.minAgeDays || 7}" />
            </div>

            <div class="field-group">
              <label class="field-label" for="antiAltAct">Anti-Alt Action</label>
              <select id="antiAltAct" class="select-control">
                <option value="kick" ${sec.antialt.action === "kick" ? "selected" : ""}>Kick</option>
                <option value="ban" ${sec.antialt.action === "ban" ? "selected" : ""}>Ban</option>
                <option value="quarantine" ${sec.antialt.action === "quarantine" ? "selected" : ""}>Quarantine</option>
                <option value="alert" ${sec.antialt.action === "alert" ? "selected" : ""}>Alert Only</option>
              </select>
            </div>

            <div class="field-group">
              <label class="field-label" for="vanityCode">Locked Vanity Code</label>
              <input id="vanityCode" class="input-control mono" placeholder="e.g. myserver" value="${esc(sec.vanityshield?.code || "")}" />
            </div>
          </div>

          <div class="action-strip" style="margin-top:14px;flex-wrap:wrap">
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="antiRaidOn" type="checkbox" ${sec.antiraid.enabled ? "checked" : ""} /> Enable Anti-Raid
            </label>
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="antiAltOn" type="checkbox" ${sec.antialt.enabled ? "checked" : ""} /> Enable Anti-Alt
            </label>
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="antiPhishOn" type="checkbox" ${sec.antiphish.enabled ? "checked" : ""} /> Anti-Phishing Scanner
            </label>
            <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
              <input id="vanityOn" type="checkbox" ${sec.vanityshield?.enabled ? "checked" : ""} /> Vanity URL Shield
            </label>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header" style="margin-bottom:0">
          <div>
            <h2 class="card-title">Welcome &amp; Departure Studio</h2>
            <p class="card-subtitle">
              Edit welcome and goodbye cards, variable placeholders, colors, thumbnails, and live previews ·
              Welcome: <span class="mono">${auto.welcome?.enabled ? "ON" : "OFF"}</span> · Goodbye: <span class="mono">${auto.goodbye?.enabled ? "ON" : "OFF"}</span>
            </p>
          </div>
          <div class="action-strip">
            <button id="openWelcomeStudioBtn" type="button" class="btn btn-secondary">Edit Welcome &amp; Bye + Previews</button>
            <button id="saveAutomationBtn" type="button" class="btn btn-primary">Save Automation Settings</button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Bot Profile Customizer</h2>
            <p class="card-subtitle">Change nickname, avatar, banner, bio, and embed accent color live on Discord</p>
          </div>
          <div class="action-strip">
            <button id="clearBotAvatarBtn" type="button" class="btn btn-secondary btn-sm">Clear Avatar</button>
            <button id="clearBotBannerBtn" type="button" class="btn btn-secondary btn-sm">Clear Banner</button>
            <button id="saveBotProfileBtn" type="button" class="btn btn-primary">Update Bot Profile</button>
          </div>
        </div>

        <div class="member-card" style="margin-bottom:14px;justify-content:space-between;flex-wrap:wrap;gap:12px">
          <div style="display:flex;align-items:center;gap:12px">
            <img src="${esc(d.guild.botAvatar || d.guild.botGlobalAvatar || state.overview?.bot?.avatar || "")}" alt="" style="width:48px;height:48px;border-radius:50%;object-fit:cover;background:var(--bg-elevated);border:2px solid ${esc(d.guild.accentColor || "#FAB4CC")}" onerror="this.style.visibility='hidden'" />
            <div>
              <div style="font-weight:700;font-size:15px">${esc(d.guild.botNickname || d.guild.botGlobalName || state.overview?.bot?.name || "𝒁𝒐𝒚𝒂")}</div>
              <div class="kpi-sub">${esc(d.guild.botBio || d.guild.botGlobalBio || "No server bio set yet.")}</div>
            </div>
          </div>
          ${
            (d.guild.botBanner || d.guild.botGlobalBanner)
              ? `<img src="${esc(d.guild.botBanner || d.guild.botGlobalBanner)}" alt="Bot Banner" style="height:48px;width:130px;object-fit:cover;border-radius:8px;border:1px solid var(--border-hairline)" />`
              : `<span class="badge badge-neutral">No Banner Set</span>`
          }
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label class="field-label" for="botProfileScope">Profile Scope</label>
            <select id="botProfileScope" class="select-control">
              <option value="server" selected>This Server Only (${esc(d.guild.name)})</option>
              <option value="global">Global Bot Profile (All Servers)</option>
            </select>
          </div>

          <div class="field-group">
            <label id="botNickLabel" class="field-label" for="botNickInput">Server Nickname</label>
            <input id="botNickInput" class="input-control" placeholder="Leave blank for default bot name" value="${esc(d.guild.botNickname || "")}" maxlength="32" />
          </div>

          <div class="field-group">
            <label class="field-label" for="guildAccentInput">V2 Container Accent Color (Hex)</label>
            <div class="color-picker-wrap">
              <input id="guildAccentPicker" type="color" class="color-picker" value="${esc(/^#[0-9a-f]{6}$/i.test(d.guild.accentColor || "") ? d.guild.accentColor : "#FAB4CC")}" aria-label="Pick Guild Accent Color" />
              <input id="guildAccentInput" class="input-control mono" placeholder="#FAB4CC" value="${esc(d.guild.accentColor || "#FAB4CC")}" maxlength="7" />
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="botAvatarInput">Bot Avatar (URL or Upload Image)</label>
            <div class="action-strip">
              <input id="botAvatarInput" class="input-control" style="flex:1" placeholder="https://... or upload image" value="${esc(d.guild.botAvatar || "")}" />
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;white-space:nowrap">Upload<input id="botAvatarFile" type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden" /></label>
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="botBannerInput">Bot Banner (URL or Upload Image)</label>
            <div class="action-strip">
              <input id="botBannerInput" class="input-control" style="flex:1" placeholder="https://... or upload image" value="${esc(d.guild.botBanner || "")}" />
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;white-space:nowrap">Upload<input id="botBannerFile" type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden" /></label>
            </div>
          </div>

          <div class="field-group">
            <label class="field-label" for="botBioInput">Bot Bio / About Me</label>
            <input id="botBioInput" class="input-control" placeholder="About Me description shown on bot profile" value="${esc(d.guild.botBio || d.guild.botGlobalBio || "")}" maxlength="190" />
          </div>
        </div>

        <div class="action-strip" style="margin-top:12px">
          <label class="action-strip" style="gap:6px;cursor:pointer;font-size:12.5px;color:var(--text-secondary)">
            <input id="botProfileSyncGlobal" type="checkbox" checked /> Sync Bio &amp; Banner to Global Discord Bot Profile (so Discord displays them immediately)
          </label>
        </div>
      </section>

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Autoresponders (${autoresponders.length})</h2>
              <p class="card-subtitle">Trigger instant automatic replies when a keyword matches</p>
            </div>
            ${autoresponders.length ? `<button id="respClearBtn" type="button" class="btn btn-danger btn-sm">Clear All</button>` : ""}
          </div>

          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="respTriggerInput">Trigger Keyword</label>
              <input id="respTriggerInput" class="input-control" placeholder="e.g. support" />
            </div>
            <div class="field-group">
              <label class="field-label" for="respReplyInput">Automated Reply</label>
              <input id="respReplyInput" class="input-control" placeholder="Response sent in channel" />
            </div>
          </div>

          <div class="action-strip" style="margin-top:12px">
            <button id="respAddBtn" type="button" class="btn btn-secondary">Add Autoresponder</button>
          </div>

          <div class="table-scroll" style="margin-top:14px">
            ${
              autoresponders.length === 0
                ? `<div style="color:var(--text-muted);font-size:12.5px">No autoresponders defined.</div>`
                : `<table class="data-table">
                    <thead><tr><th>Trigger</th><th>Reply</th><th>Action</th></tr></thead>
                    <tbody>
                      ${autoresponders
                        .map(
                          (item) => `
                        <tr>
                          <td class="mono td-strong">${esc(item.trigger)}</td>
                          <td>${esc(item.reply)}</td>
                          <td><button type="button" class="btn btn-danger btn-sm" data-rm-resp="${esc(item.trigger)}">Delete</button></td>
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>`
            }
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Auto-React Engine</h2>
              <p class="card-subtitle">Attach reaction tokens to entire channels or specific trigger keywords</p>
            </div>
            ${
              autoreact.channels.length || autoreact.words.length
                ? `<button id="arResetBtn" type="button" class="btn btn-danger btn-sm">Reset All</button>`
                : ""
            }
          </div>

          <div class="field-group">
            <label class="field-label" for="arChanSel">Channel Auto-React Rule</label>
            <div class="action-strip">
              <select id="arChanSel" class="select-control" style="flex:1">
                <option value="">Select text channel</option>
                ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
              </select>
              <input id="arChanTokens" class="input-control" style="flex:1" placeholder="Reaction token or custom ID" />
              <button id="arChanAddBtn" type="button" class="btn btn-secondary">Add</button>
            </div>
            <div class="chip-list">
              ${
                !autoreact.channels.length
                  ? `<span style="color:var(--text-muted);font-size:12px">No channel auto-react rules.</span>`
                  : autoreact.channels
                      .map(
                        (c) =>
                          `<span class="chip">${esc(chanMap[c.channelId] || c.channelId)}: ${esc((c.emojis || []).join(" "))} <button type="button" class="chip-remove" data-rm-archan="${esc(c.channelId)}">x</button></span>`
                      )
                      .join("")
              }
            </div>
          </div>

          <div class="field-group" style="margin-top:16px">
            <label class="field-label" for="arWordInput">Keyword Auto-React Rule</label>
            <div class="action-strip">
              <input id="arWordInput" class="input-control" style="flex:1" placeholder="Trigger keyword" />
              <input id="arWordToken" class="input-control" style="flex:1" placeholder="Reaction token" />
              <button id="arWordAddBtn" type="button" class="btn btn-secondary">Add</button>
            </div>
            <div class="chip-list">
              ${
                !autoreact.words.length
                  ? `<span style="color:var(--text-muted);font-size:12px">No keyword auto-react rules.</span>`
                  : autoreact.words
                      .map(
                        (w) =>
                          `<span class="chip">${esc(w.word)} -> ${esc(w.emoji)} <button type="button" class="chip-remove" data-rm-arword="${esc(w.word)}">x</button></span>`
                      )
                      .join("")
              }
            </div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Registered Bot Commands (${commands.length})</h2>
            <p class="card-subtitle">Complete prefix and slash command reference loaded from runtime handlers</p>
          </div>
          <input id="cmdSearchInput" class="input-control" style="width:240px" placeholder="Filter commands..." />
        </div>

        <div class="table-scroll" style="max-height:360px">
          <table class="data-table">
            <thead>
              <tr><th>Command</th><th>Category</th><th>Mode</th><th>Ex</th><th>Description</th></tr>
            </thead>
            <tbody id="cmdCatalogBody">
              ${commands
                .slice()
                .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
                .map(
                  (c) => `
                <tr data-cmd-row="${esc(`${c.name} ${c.category} ${c.description}`.toLowerCase())}">
                  <td class="mono td-strong">${esc(auto.prefix)}${esc(c.name)}</td>
                  <td><span class="badge badge-neutral">${esc(c.category)}</span></td>
                  <td><span class="badge ${c.slash ? "badge-accent" : "badge-neutral"}">${c.slash ? "Slash + Prefix" : "Prefix"}</span></td>
                  <td class="mono">${esc((c.aliases || []).join(", ") || "--")}</td>
                  <td>${esc(c.description || "--")}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById("openWelcomeStudioBtn")?.addEventListener("click", () => switchTab("welcome", { scroll: false }));

    document.getElementById("saveAutomationBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/automation`, {
          method: "POST",
          body: {
            prefix: document.getElementById("autoPrefix").value.trim() || "!",
            prefixes: (document.getElementById("autoExtraPrefixes")?.value || "").split(",").map((s) => s.trim()).filter(Boolean),
            defaultVolume: Number(document.getElementById("autoVol").value) || 100,
            is247: document.getElementById("auto247").checked,
            autorole: {
              humans: document.getElementById("autoRoleHuman").value || null,
              bots: document.getElementById("autoRoleBot").value || null
            },
            autonick: {
              enabled: document.getElementById("autoNickOn").checked,
              prefix: document.getElementById("autoNickPrefix").value
            },
            antiraid: {
              enabled: document.getElementById("antiRaidOn").checked,
              maxJoins: Number(document.getElementById("antiRaidMax").value) || 5,
              action: document.getElementById("antiRaidAct").value
            },
            antialt: {
              enabled: document.getElementById("antiAltOn").checked,
              minAgeDays: Number(document.getElementById("antiAltDays").value) || 7,
              action: document.getElementById("antiAltAct").value
            },
            antiphish: {
              enabled: document.getElementById("antiPhishOn").checked
            },
            vanityshield: {
              enabled: document.getElementById("vanityOn").checked,
              code: document.getElementById("vanityCode").value.trim()
            }
          }
        });
        toast("Automation and defense settings saved.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    bindColorSync("guildAccentInput", "guildAccentPicker", () => {});

    const bindFileToUrlInput = (fileId, inputId) => {
      document.getElementById(fileId)?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 6 * 1024 * 1024) {
          toast("Image must be under 6 MB.", "error");
          e.target.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const inp = document.getElementById(inputId);
          if (inp && typeof reader.result === "string") {
            inp.value = reader.result;
            toast(`Loaded "${file.name}". Click Update Bot Profile to apply.`);
          }
        };
        reader.readAsDataURL(file);
      });
    };
    bindFileToUrlInput("botAvatarFile", "botAvatarInput");
    bindFileToUrlInput("botBannerFile", "botBannerInput");

    document.getElementById("botProfileScope")?.addEventListener("change", (e) => {
      const isGlobal = e.target.value === "global";
      const lbl = document.getElementById("botNickLabel");
      const nickEl = document.getElementById("botNickInput");
      const avEl = document.getElementById("botAvatarInput");
      const banEl = document.getElementById("botBannerInput");
      const bioEl = document.getElementById("botBioInput");
      if (lbl) lbl.textContent = isGlobal ? "Global Bot Username (2x/hr limit)" : "Server Nickname";
      if (nickEl) nickEl.value = isGlobal ? (d.guild.botGlobalName || "") : (d.guild.botNickname || "");
      if (avEl) avEl.value = isGlobal ? (d.guild.botGlobalAvatar || "") : (d.guild.botAvatar || "");
      if (banEl) banEl.value = isGlobal ? (d.guild.botGlobalBanner || "") : (d.guild.botBanner || "");
      if (bioEl) bioEl.value = isGlobal ? (d.guild.botGlobalBio || "") : (d.guild.botBio || d.guild.botGlobalBio || "");
    });

    document.getElementById("clearBotAvatarBtn")?.addEventListener("click", async () => {
      const scope = document.getElementById("botProfileScope")?.value || "server";
      try {
        const res = await api(`/api/guild/${d.guild.id}/botprofile`, {
          method: "POST",
          body: { scope, avatarUrl: null }
        });
        toast(res.message || "Bot avatar cleared.");
        await loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("clearBotBannerBtn")?.addEventListener("click", async () => {
      const scope = document.getElementById("botProfileScope")?.value || "server";
      const syncGlobal = Boolean(document.getElementById("botProfileSyncGlobal")?.checked);
      try {
        const res = await api(`/api/guild/${d.guild.id}/botprofile`, {
          method: "POST",
          body: { scope, bannerUrl: null, syncGlobalProfile: syncGlobal }
        });
        toast(res.message || "Bot banner cleared.");
        await loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("saveBotProfileBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("saveBotProfileBtn");
      const scope = document.getElementById("botProfileScope")?.value || "server";
      const nameVal = document.getElementById("botNickInput").value;
      const accentColor = document.getElementById("guildAccentInput").value.trim();
      const avatarVal = document.getElementById("botAvatarInput").value.trim();
      const bannerVal = document.getElementById("botBannerInput").value.trim();
      const bioVal = document.getElementById("botBioInput").value.trim();
      const syncGlobal = Boolean(document.getElementById("botProfileSyncGlobal")?.checked);

      const body = {
        scope,
        accentColor,
        syncAppBio: syncGlobal,
        syncGlobalProfile: syncGlobal
      };
      if (scope === "global") {
        if (nameVal.trim() && nameVal.trim() !== (d.guild.botGlobalName || "")) body.globalName = nameVal.trim();
        if (avatarVal !== (d.guild.botGlobalAvatar || "")) body.avatarUrl = avatarVal || null;
        if (bannerVal !== (d.guild.botGlobalBanner || "")) body.bannerUrl = bannerVal || null;
        if (bioVal !== (d.guild.botGlobalBio || "")) body.bio = bioVal;
      } else {
        body.nickname = nameVal;
        if (avatarVal !== (d.guild.botAvatar || "")) body.avatarUrl = avatarVal || null;
        if (bannerVal !== (d.guild.botBanner || "")) body.bannerUrl = bannerVal || null;
        if (bioVal !== (d.guild.botBio || d.guild.botGlobalBio || "")) body.bio = bioVal;
      }

      if (btn) {
        btn.disabled = true;
        btn.textContent = "Updating...";
      }
      try {
        const res = await api(`/api/guild/${d.guild.id}/botprofile`, {
          method: "POST",
          body
        });
        toast(res.message || "Bot profile updated.");
        await loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Update Bot Profile";
        }
      }
    });

    document.getElementById("respAddBtn")?.addEventListener("click", async () => {
      const trigger = document.getElementById("respTriggerInput").value.trim();
      const reply = document.getElementById("respReplyInput").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/autoresponder`, {
          method: "POST",
          body: { action: "add", trigger, reply }
        });
        toast("Autoresponder saved.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("respClearBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/autoresponder`, { method: "POST", body: { action: "clear" } });
        toast("Cleared all autoresponders.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-rm-resp]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/autoresponder`, {
            method: "POST",
            body: { action: "remove", trigger: btn.dataset.rmResp }
          });
          toast("Autoresponder removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("arChanAddBtn")?.addEventListener("click", async () => {
      const channelId = document.getElementById("arChanSel").value;
      const emojis = document.getElementById("arChanTokens").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/autoreact`, {
          method: "POST",
          body: { action: "channel_add", channelId, emojis }
        });
        toast("Channel auto-react rule added.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("arWordAddBtn")?.addEventListener("click", async () => {
      const word = document.getElementById("arWordInput").value.trim();
      const emoji = document.getElementById("arWordToken").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/autoreact`, {
          method: "POST",
          body: { action: "word_add", word, emoji }
        });
        toast("Keyword auto-react rule added.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.getElementById("arResetBtn")?.addEventListener("click", async () => {
      try {
        await api(`/api/guild/${d.guild.id}/autoreact`, { method: "POST", body: { action: "reset" } });
        toast("Auto-react rules cleared.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });

    document.querySelectorAll("[data-rm-archan]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/autoreact`, {
            method: "POST",
            body: { action: "channel_remove", channelId: btn.dataset.rmArchan }
          });
          toast("Channel auto-react removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-rm-arword]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/autoreact`, {
            method: "POST",
            body: { action: "word_remove", word: btn.dataset.rmArword }
          });
          toast("Keyword auto-react removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.getElementById("cmdSearchInput")?.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("[data-cmd-row]").forEach((row) => {
        row.style.display = !q || row.dataset.cmdRow.includes(q) ? "" : "none";
      });
    });
  }

  function syncSegmentedUI(container, key, value) {
    container?.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.dataset[key] === value);
    });
  }

  // Navigation & Top Actions
  els.brandHomeLink?.addEventListener("click", (e) => {
    e.preventDefault();
    showServersDirectory({ scroll: false });
  });

  els.topServersNavBtn?.addEventListener("click", () => showServersDirectory({ scroll: false }));
  els.backToServersBtn?.addEventListener("click", () => showServersDirectory({ scroll: false }));
  els.mobileDrawer?.querySelector('[data-screen="servers"]')?.addEventListener("click", () => {
    showServersDirectory({ scroll: false });
  });

  els.topOwnerNavBtn?.addEventListener("click", () => {
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, "owner", { scroll: false });
  });
  els.mobileDrawer?.querySelector('[data-screen="owner"]')?.addEventListener("click", () => {
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, "owner", { scroll: false });
  });
  els.heroOwnerBtn?.addEventListener("click", () => {
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, "owner", { scroll: true });
  });

  els.topConsoleNavBtn?.addEventListener("click", () => {
    const nextTab = state.activeTab === "owner" ? "overview" : (state.activeTab || "overview");
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, nextTab, { scroll: false });
  });

  document.querySelectorAll(".side-nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab, { scroll: false }));
  });

  els.quickArmBtn?.addEventListener("click", () => {
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, "antinuke", { scroll: false });
  });
  els.heroSecondaryBtn?.addEventListener("click", () => {
    enterServer(state.selectedGuildId || state.overview?.guilds?.[0]?.id, "overview", { scroll: false });
  });
  els.heroPrimaryBtn?.addEventListener("click", () => {
    state.viewScreen = "servers";
    updateChrome();
    renderCurrentTab();
    els.consoleShell?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.mobileNavBtn?.addEventListener("click", () => {
    els.mobileDrawer?.classList.toggle("hidden");
  });

  els.guildSelect?.addEventListener("change", (e) => {
    state.viewScreen = "guild";
    state.selectedGuildId = e.target.value;
    localStorage.setItem("nm_guild_id", state.selectedGuildId);
    loadDashboardData();
  });

  els.rangeSelector?.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.range = btn.dataset.range;
      syncSegmentedUI(els.rangeSelector, "range", state.range);
      loadDashboardData({ silent: true });
    });
  });

  els.viewStateSwitcher?.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.viewMode = btn.dataset.state;
      syncSegmentedUI(els.viewStateSwitcher, "state", state.viewMode);
      renderCurrentTab();
    });
  });

  els.refreshBtn?.addEventListener("click", () => {
    state.viewMode = "live";
    syncSegmentedUI(els.viewStateSwitcher, "state", "live");
    loadDashboardData();
  });

  function applyWebsitePrefs() {
    const skin = localStorage.getItem("nm_ui_sakura_skin") || "sakura-midnight";
    const petalsOff = localStorage.getItem("nm_ui_petals") === "0";
    const compact = localStorage.getItem("nm_ui_compact") === "1";
    const showDevBar = localStorage.getItem("nm_ui_devbar") === "1";
    const customAccent = localStorage.getItem("nm_ui_accent");

    if (skin && skin !== "sakura-midnight") {
      document.documentElement.setAttribute("data-sakura-theme", skin);
    } else {
      document.documentElement.removeAttribute("data-sakura-theme");
    }
    if (customAccent && customAccent !== "default") {
      document.documentElement.style.setProperty("--accent", customAccent);
    } else {
      document.documentElement.style.removeProperty("--accent");
    }
    document.body.classList.toggle("no-petals", petalsOff);
    document.body.classList.toggle("compact-mode", compact);
    if (els.viewStateSwitcher) {
      els.viewStateSwitcher.classList.toggle("hidden", !showDevBar);
    }
  }

  function renderWebsiteSettings() {
    const d = state.detail;
    const savedSkin = localStorage.getItem("nm_ui_sakura_skin") || "sakura-midnight";
    const savedAccent = localStorage.getItem("nm_ui_accent") || "default";
    const savedRefresh = localStorage.getItem("nm_ui_refresh_ms") || "15000";
    const savedCompact = localStorage.getItem("nm_ui_compact") === "1";
    const savedPetals = localStorage.getItem("nm_ui_petals") !== "0";
    const savedDevBar = localStorage.getItem("nm_ui_devbar") === "1";

    const sakuraSkins = [
      { id: "sakura-midnight", label: "🌸 Sakura Midnight (Dark Plum Blossom — Default)" },
      { id: "sakura-rose", label: "🌺 Sakura Rose Dusk (Warm Velvet Cherry)" },
      { id: "sakura-neon", label: "✨ Sakura Neon Glow (Vibrant Blossom Night)" },
      { id: "sakura-pearl", label: "🌷 Sakura Pearl (Soft Light Pastel Blossom)" }
    ];

    const accentSwatches = [
      { id: "default", label: "Use Skin Default Accent" },
      { id: "#ff9ec6", label: "Cherry Petal (#FF9EC6)" },
      { id: "#fab4cc", label: "Zoya Signature (#FAB4CC)" },
      { id: "#f472b6", label: "Sakura Bloom (#F472B6)" },
      { id: "#fda4af", label: "Peach Blossom (#FDA4AF)" }
    ];

    const quickMenus = [
      { tab: "owner", name: "👑 Bot Owner Deck", desc: "Global status, No-Prefix VIPs, All-Server broadcast, Lavalink & DB control." },
      { tab: "overview", name: "Overview & Quick Setup", desc: "1-Click server protection, live telemetry, and status overview." },
      { tab: "antinuke", name: "Anti-Nuke Defense", desc: "Arm 39 defenses against nukes, mass bans, and channel wipes." },
      { tab: "whitelist", name: "Whitelist & Owners", desc: "Manage Extra Owners, Anti-Nuke whitelist, and Server No-Prefix VIPs." },
      { tab: "automod", name: "AutoMod", desc: "Block spam, bad links, mass mentions, and raid floods." },
      { tab: "blacklist", name: "Blacklist & Quarantine", desc: "Manage blocked Discord users, banned keywords, and quarantined accounts." },
      { tab: "moderation", name: "Moderation Desk", desc: "Ban, kick, timeout, warn, purge, DM members, and review bans." },
      { tab: "roles", name: "Roles & Verify", desc: "Set up verification gates, role delegation, and role permissions." },
      { tab: "giveaways", name: "Events & Giveaways", desc: "Launch live Discord giveaways, reroll winners, and manage temp roles." },
      { tab: "welcome", name: "Welcome & Bye", desc: "Design join & leave cards with clickable channel previews." },
      { tab: "announce", name: "Announce & Post", desc: "Send official broadcast cards with @everyone or role pings." },
      { tab: "music", name: "Music & Voice", desc: "Control active playback, queue, seek, filters, Direct engine & Owner VC." },
      { tab: "explorer", name: "Server Explorer", desc: "Browse & edit all channels, categories, roles, and live members." },
      { tab: "extra", name: "Extra Tools", desc: "Sweep bots, Discord verification tier, invites, and banned list." },
      { tab: "backups", name: "Backups & 25 Logs", desc: "Snapshots create/restore plus 1-click deploy for all 25 log channels." },
      { tab: "automation", name: "Bot & Automation", desc: "Prefixes, autoroles, autonick, raid guards, bot avatar/bio, autoresponders." }
    ];

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🌸 Sakura Theme &amp; Website Preferences</h2>
            <p class="card-subtitle">Customize your Sakura Blossom theme, falling petals, layout density, and auto-refresh</p>
          </div>
          <div class="action-strip">
            <button id="wsResetBtn" type="button" class="btn btn-secondary">Reset Sakura Defaults</button>
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label class="field-label" for="wsSkinSel">Sakura Palette Style</label>
            <select id="wsSkinSel" class="select-control">
              ${sakuraSkins.map((s) => `<option value="${s.id}" ${savedSkin === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="wsThemeSel">Highlight Blossom Tone</label>
            <select id="wsThemeSel" class="select-control">
              ${accentSwatches.map((t) => `<option value="${t.id}" ${savedAccent.toLowerCase() === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="wsRefreshSel">Auto-Refresh Interval</label>
            <select id="wsRefreshSel" class="select-control">
              <option value="10000" ${savedRefresh === "10000" ? "selected" : ""}>Every 10 Seconds (Fast)</option>
              <option value="15000" ${savedRefresh === "15000" ? "selected" : ""}>Every 15 Seconds (Default)</option>
              <option value="30000" ${savedRefresh === "30000" ? "selected" : ""}>Every 30 Seconds</option>
              <option value="60000" ${savedRefresh === "60000" ? "selected" : ""}>Every 60 Seconds</option>
              <option value="0" ${savedRefresh === "0" ? "selected" : ""}>Manual Refresh Only</option>
            </select>
          </div>
        </div>

        <div class="toggle-list" style="margin-top:14px">
          <label class="toggle-item">
            <div>
              <strong>🌸 Falling Sakura Petals Animation</strong>
              <div class="toggle-sub">Gentle cherry-blossom petals drifting in the background</div>
            </div>
            <input id="wsPetalsOn" type="checkbox" ${savedPetals ? "checked" : ""} />
          </label>
          <label class="toggle-item">
            <div>
              <strong>Compact Layout Mode</strong>
              <div class="toggle-sub">Tighter card padding so more settings fit cleanly on screen</div>
            </div>
            <input id="wsCompactOn" type="checkbox" ${savedCompact ? "checked" : ""} />
          </label>
          <label class="toggle-item">
            <div>
              <strong>Show Developer State Switcher</strong>
              <div class="toggle-sub">Show Live / Load / Empty / Err test buttons in the toolbar</div>
            </div>
            <input id="wsDevBarOn" type="checkbox" ${savedDevBar ? "checked" : ""} />
          </label>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Complete Category Directory (16 Modules)</h2>
            <p class="card-subtitle">Click any tile below (or press <span class="mono">Ctrl+K</span> anytime) to jump directly${d ? ` in ${esc(d.guild.name)}` : ""}</p>
          </div>
        </div>
        <div class="menu-directory-grid">
          ${quickMenus
            .map(
              (m) => `
                <button type="button" class="menu-tile" data-jump-tab="${m.tab}">
                  <div class="menu-tile-title">${esc(m.name)}</div>
                  <div class="menu-tile-desc">${esc(m.desc)}</div>
                </button>`
            )
            .join("")}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Bot Owner Web Session</h2>
            <p class="card-subtitle">Full All-Server Access Unlocked · Signed in as administrator</p>
          </div>
          <div class="action-strip">
            <button id="wsLockBtn" type="button" class="btn btn-danger">Lock &amp; Sign Out</button>
          </div>
        </div>
      </section>
    `;

    document.getElementById("wsSkinSel")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_sakura_skin", e.target.value);
      applyWebsitePrefs();
      toast("Sakura theme updated.");
    });

    document.getElementById("wsThemeSel")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_accent", e.target.value);
      applyWebsitePrefs();
      toast("Highlight accent updated.");
    });

    document.getElementById("wsRefreshSel")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_refresh_ms", e.target.value);
      toast("Refresh interval saved.");
    });

    document.getElementById("wsPetalsOn")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_petals", e.target.checked ? "1" : "0");
      applyWebsitePrefs();
    });

    document.getElementById("wsCompactOn")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_compact", e.target.checked ? "1" : "0");
      applyWebsitePrefs();
    });

    document.getElementById("wsDevBarOn")?.addEventListener("change", (e) => {
      localStorage.setItem("nm_ui_devbar", e.target.checked ? "1" : "0");
      applyWebsitePrefs();
    });

    document.getElementById("wsResetBtn")?.addEventListener("click", () => {
      localStorage.removeItem("nm_ui_sakura_skin");
      localStorage.removeItem("nm_ui_accent");
      localStorage.removeItem("nm_ui_refresh_ms");
      localStorage.removeItem("nm_ui_petals");
      localStorage.removeItem("nm_ui_compact");
      localStorage.removeItem("nm_ui_devbar");
      applyWebsitePrefs();
      renderWebsiteSettings();
      toast("Sakura defaults restored.");
    });

    document.getElementById("wsLockBtn")?.addEventListener("click", () => {
      els.logoutBtn?.click();
    });

    document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab));
    });
  }

  function openQuickPalette() {
    const modal = document.getElementById("quickPaletteModal");
    const inp = document.getElementById("qpSearchInput");
    const resEl = document.getElementById("qpResults");
    if (!modal || !inp || !resEl) return;

    const guilds = state.overview?.guilds || [];
    const renderItems = (qRaw = "") => {
      const q = qRaw.trim().toLowerCase();
      const items = [
        { kind: "OWNER", label: "👑 Bot Owner Super Deck (Global Settings, Broadcast, Nodes)", run: () => enterServer(state.selectedGuildId || guilds[0]?.id, "owner", { scroll: false }) },
        { kind: "VIEW", label: "All Connected Servers Directory", run: () => showServersDirectory({ scroll: false }) },
        ...Object.entries(TAB_TITLES).map(([tab, title]) => ({
          kind: "CATEGORY",
          label: `${title}${state.detail ? ` (${state.detail.guild.name})` : ""}`,
          run: () => enterServer(state.selectedGuildId || guilds[0]?.id, tab, { scroll: false })
        })),
        ...guilds.map((g) => ({
          kind: "SERVER",
          label: `Open Server: ${g.name} (${g.memberCount} members · ID ${g.id})`,
          run: () => enterServer(g.id, "overview", { scroll: false })
        }))
      ].filter((it) => !q || `${it.kind} ${it.label}`.toLowerCase().includes(q));

      resEl.innerHTML = items.length === 0
        ? `<div style="padding:12px;color:var(--text-muted);font-size:13px">No matching categories or servers.</div>`
        : items.slice(0, 20).map((it, idx) => `
            <button type="button" class="qp-item" data-qp-idx="${idx}">
              <span>${esc(it.label)}</span>
              <span class="badge badge-accent">${esc(it.kind)}</span>
            </button>`).join("");

      resEl.querySelectorAll("[data-qp-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = items[Number(btn.dataset.qpIdx)];
          modal.classList.add("hidden");
          item?.run?.();
        });
      });
    };

    modal.classList.remove("hidden");
    inp.value = "";
    renderItems("");
    setTimeout(() => inp.focus(), 30);

    inp.oninput = () => renderItems(inp.value);
  }

  els.quickPaletteBtn?.addEventListener("click", openQuickPalette);
  document.getElementById("qpCloseBtn")?.addEventListener("click", () => {
    document.getElementById("quickPaletteModal")?.classList.add("hidden");
  });
  document.getElementById("quickPaletteModal")?.addEventListener("click", (e) => {
    if (e.target?.id === "quickPaletteModal") e.target.classList.add("hidden");
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (els.authGate?.classList.contains("hidden")) openQuickPalette();
    } else if (e.key === "Escape") {
      document.getElementById("quickPaletteModal")?.classList.add("hidden");
    }
  });

  window.ZoyaBridge = {
    state,
    els,
    TAB_TITLES,
    esc,
    formatDuration,
    formatTime,
    toast,
    api,
    switchTab,
    enterServer,
    showServersDirectory,
    loadDashboardData,
    updateChrome,
    renderEmptyState,
    formatResolvedMember,
    attachMemberAutocomplete
  };

  els.authForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    els.authError.classList.add("hidden");
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: {
          username: els.authUserInput ? els.authUserInput.value.trim() : "",
          password: els.authKeyInput.value
        }
      });
      els.authGate.classList.add("hidden");
      els.logoutBtn.classList.remove("hidden");
      loadDashboardData();
    } catch (err) {
      els.authError.textContent = err.message;
      els.authError.classList.remove("hidden");
    }
  });

  els.sidebarMenuSearch?.addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".sidebar-nav .side-nav-item").forEach((btn) => {
      const text = (btn.textContent || "").toLowerCase();
      btn.style.display = !q || text.includes(q) ? "" : "none";
    });
  });

  els.logoutBtn?.addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    els.authGate.classList.remove("hidden");
  });

  // Boot + configurable polling when in Live view
  (async function init() {
    applyWebsitePrefs();
    const ok = await checkSession();
    if (ok) await loadDashboardData();
    let lastPoll = Date.now();
    setInterval(() => {
      const intervalMs = Number(localStorage.getItem("nm_ui_refresh_ms") || 15000);
      if (intervalMs <= 0) return;
      if (Date.now() - lastPoll < intervalMs) return;
      if (state.viewMode === "live" && els.authGate.classList.contains("hidden")) {
        lastPoll = Date.now();
        loadDashboardData({ silent: true, poll: true });
      }
    }, 5000);
  })();
})();
