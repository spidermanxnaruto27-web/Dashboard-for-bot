(function () {
  "use strict";

  function B() {
    return window.ZoyaBridge;
  }

  async function fetchOwnerOverview() {
    const { api, state } = B();
    const res = await api("/api/owner/overview");
    state.ownerOverview = res;
    return res;
  }

  function renderUserListRows(ids, resolvedMap, btnAttr, btnLabel = "Remove", lockedIds = new Set()) {
    const { esc } = B();
    if (!ids || ids.length === 0) {
      return `<div style="color:var(--text-muted);font-size:13px;padding:8px 0">No entries yet.</div>`;
    }
    return `<div class="wl-user-list">
      ${ids
        .map((uid) => {
          const u = resolvedMap?.[uid] || { id: uid, username: `User ${uid.slice(-4)}`, tag: `@${uid}`, avatar: null };
          const locked = lockedIds.has(uid);
          return `
            <div class="wl-user-row">
              <div class="member-option-left">
                <div class="member-option-avatar">
                  ${u.avatar ? `<img src="${esc(u.avatar)}" alt="" />` : esc((u.username || "U").slice(0, 2).toUpperCase())}
                </div>
                <div class="member-option-meta">
                  <div class="member-option-name">
                    <span>${esc(u.username || uid)}</span>
                    ${locked ? `<span class="badge badge-accent">CORE OWNER</span>` : ""}
                  </div>
                  <div class="member-option-sub">${esc(u.tag || uid)} · ID ${esc(uid)}</div>
                </div>
              </div>
              ${locked ? `<span class="badge badge-neutral">Protected</span>` : `<button type="button" class="btn btn-danger btn-sm" ${btnAttr}="${esc(uid)}">${esc(btnLabel)}</button>`}
            </div>`;
        })
        .join("")}
    </div>`;
  }

  async function renderOwnerDeck() {
    const { state, els, esc, formatDuration, toast, api, enterServer, showServersDirectory, loadDashboardData } = B();
    els.mainContent.innerHTML = `<div class="state-panel"><h2 class="state-title">Loading Bot Owner Deck...</h2><p class="state-desc">Syncing global cluster state, nodes, owners, and connected servers.</p></div>`;

    let ov;
    try {
      ov = await fetchOwnerOverview();
    } catch (err) {
      els.mainContent.innerHTML = `<div class="state-panel is-error"><h2 class="state-title">Failed to Load Owner Deck</h2><p class="state-desc">${esc(err.message)}</p></div>`;
      return;
    }

    const sub = state.ownerSubTab || "identity";
    const bot = ov.bot || {};
    const stats = ov.stats || {};
    const access = ov.access || {};
    const guilds = ov.guilds || [];
    const nodes = ov.musicNodes || [];
    const players = ov.activePlayers || [];
    const activeDetail = state.detail;

    const currentActivity = bot.customStatus?.state || bot.customStatus?.name || "Auto-Rotating Sakura Telemetry";

    const headerHtml = `
      <div class="breadcrumb-bar">
        <div class="breadcrumb-trail">
          <button type="button" class="breadcrumb-link" id="owBackServers">All Servers (${stats.totalGuilds || 0})</button>
          <span>›</span>
          <strong>👑 Bot Owner Global Super Deck</strong>
          <span class="badge badge-accent">${esc(bot.tag || "Online")}</span>
        </div>
        <div class="action-strip">
          <button type="button" class="btn btn-secondary btn-sm" id="owSyncCmdsBtn">Sync Slash Commands</button>
          <button type="button" class="btn btn-secondary btn-sm" id="owFlushDbBtn">Flush DB</button>
          <a href="/api/owner/export-db" class="btn btn-primary btn-sm" download="zoya-database-backup.json">Export DB Backup</a>
        </div>
      </div>

      <section class="kpi-grid">
        <div class="card kpi-card kpi-hero">
          <div class="kpi-label"><span>Connected Guilds</span><span class="badge badge-accent">${stats.armedAntiNukeGuilds || 0}/${stats.totalGuilds || 0} Armed</span></div>
          <div class="kpi-value">${stats.totalGuilds || 0}</div>
          <div class="kpi-meta"><span class="delta-up">${Number(stats.totalMembers || 0).toLocaleString("en-US")} total users</span><span class="kpi-sub">Locked: ${stats.lockedGuilds || 0}</span></div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label"><span>Global Owners &amp; VIPs</span></div>
          <div class="kpi-value">${(access.allOwners || []).length} / ${(access.allNoPrefix || []).length}</div>
          <div class="kpi-meta"><span class="delta-up">${(access.blacklistedUsers || []).length} blacklisted</span><span class="kpi-sub">${(access.blacklistedWords || []).length} words blocked</span></div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label"><span>Active Music Players</span></div>
          <div class="kpi-value">${stats.activePlayersCount || 0}</div>
          <div class="kpi-meta"><span class="delta-up">${nodes.filter((n) => n.state === 1).length}/${nodes.length} nodes online</span><span class="kpi-sub">Vol ${bot.defaultVolume || 100}%</span></div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label"><span>Cluster Memory &amp; Ping</span></div>
          <div class="kpi-value">${bot.wsPing || 0}ms</div>
          <div class="kpi-meta"><span class="delta-up">RAM ${bot.rssMb || 0} MB</span><span class="kpi-sub">Up ${formatDuration(bot.uptimeMs || 0)}</span></div>
        </div>
      </section>

      <div class="subtab-bar" role="tablist">
        <button type="button" class="subtab-btn ${sub === "identity" ? "active" : ""}" data-owner-sub="identity">🌸 Bot Identity &amp; Status</button>
        <button type="button" class="subtab-btn ${sub === "access" ? "active" : ""}" data-owner-sub="access">🔑 Owners &amp; No-Prefix VIPs</button>
        <button type="button" class="subtab-btn ${sub === "broadcast" ? "active" : ""}" data-owner-sub="broadcast">📣 Broadcast &amp; Bulk Server Ops</button>
        <button type="button" class="subtab-btn ${sub === "music" ? "active" : ""}" data-owner-sub="music">🎵 All-Server Music &amp; Nodes</button>
        <button type="button" class="subtab-btn ${sub === "servers" ? "active" : ""}" data-owner-sub="servers">🌐 All Servers Manager (${guilds.length})</button>
      </div>
    `;

    let bodyHtml = "";

    if (sub === "identity") {
      bodyHtml = `
        <section class="split-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Live Bot Presence &amp; Status</h2>
                <p class="card-subtitle">Active: <span class="mono">${esc(currentActivity)}</span></p>
              </div>
              <button id="owResetPresenceBtn" type="button" class="btn btn-secondary btn-sm">Auto Rotation</button>
            </div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="owPresStatus">Online Availability</label>
                <select id="owPresStatus" class="select-control">
                  <option value="online">🟢 Online</option>
                  <option value="idle">🌙 Idle</option>
                  <option value="dnd">⛔ Do Not Disturb</option>
                  <option value="invisible">👻 Invisible</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="owPresType">Activity Type</label>
                <select id="owPresType" class="select-control">
                  <option value="Custom" selected>Custom Status</option>
                  <option value="Playing">Playing</option>
                  <option value="Listening">Listening to</option>
                  <option value="Watching">Watching</option>
                  <option value="Streaming">Streaming</option>
                  <option value="Competing">Competing in</option>
                </select>
              </div>
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="owPresText">Status Text</label>
                <input id="owPresText" class="input-control" maxlength="128" placeholder="e.g. 🌸 Guarding all servers with Zoya Sakura" value="${esc(bot.customStatus?.state || bot.customStatus?.name || "")}" />
              </div>
            </div>
            <div class="action-strip" style="margin-top:14px">
              <button id="owSavePresenceBtn" type="button" class="btn btn-primary">Update Live Bot Status</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Global Bot Defaults &amp; Branding</h2>
                <p class="card-subtitle">Cluster-wide prefix, embed accent color, avatar, banner &amp; bio</p>
              </div>
            </div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="owGlobalPrefix">Default Prefix</label>
                <input id="owGlobalPrefix" class="input-control mono" maxlength="5" value="${esc(bot.prefix || "!")}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="owGlobalVol">Default Audio Volume (%)</label>
                <input id="owGlobalVol" type="number" min="1" max="300" class="input-control mono" value="${bot.defaultVolume || 100}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="owGlobalColor">Default Card Accent</label>
                <div class="color-picker-wrap">
                  <input id="owGlobalColorPick" type="color" class="color-picker" value="${esc(/^#[0-9a-f]{6}$/i.test(bot.color || "") ? bot.color : "#FAB4CC")}" />
                  <input id="owGlobalColor" class="input-control mono" maxlength="7" value="${esc(bot.color || "#FAB4CC")}" />
                </div>
              </div>
              <div class="field-group">
                <label class="field-label" for="owGlobalName">Global Bot Username (Optional)</label>
                <input id="owGlobalName" class="input-control" maxlength="32" placeholder="${esc(bot.name)}" />
              </div>
              <div class="field-group">
                <label class="field-label" for="owGlobalAvatar">Global Avatar URL</label>
                <input id="owGlobalAvatar" class="input-control" placeholder="Leave blank to keep current" />
              </div>
              <div class="field-group">
                <label class="field-label" for="owGlobalBanner">Global Banner URL</label>
                <input id="owGlobalBanner" class="input-control" placeholder="Leave blank to keep current" />
              </div>
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="owGlobalBio">Global Bot About Me / Bio</label>
                <textarea id="owGlobalBio" class="textarea-control" maxlength="400" placeholder="Enter global About Me bio">${esc(bot.bio || "")}</textarea>
              </div>
            </div>
            <div class="action-strip" style="margin-top:14px">
              <button id="owSaveGlobalBtn" type="button" class="btn btn-primary">Save Global Settings</button>
            </div>
          </div>
        </section>
      `;
    } else if (sub === "access") {
      const coreSet = new Set(access.coreOwners || []);
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Grant Global Bot Owner, No-Prefix VIP, or Blacklist</h2>
              <p class="card-subtitle">Enter any Discord User ID or search from ${activeDetail ? esc(activeDetail.guild.name) : "your active guild"}</p>
            </div>
          </div>
          <div class="action-strip" style="align-items:flex-start">
            <div class="member-picker-wrap" style="flex:1;min-width:260px">
              <input id="owAccessUidInput" class="input-control" autocomplete="off" placeholder="Search member or paste Discord User ID (17-20 digits)..." />
              <div id="owAccessDropdown" class="member-dropdown hidden"></div>
            </div>
            <button id="owAddOwnerBtn" type="button" class="btn btn-primary">+ Global Bot Owner</button>
            <button id="owAddNpBtn" type="button" class="btn btn-secondary">+ Global No-Prefix VIP</button>
            <button id="owAddBlBtn" type="button" class="btn btn-danger">+ Global Blacklist</button>
          </div>
        </section>

        <section class="split-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Global Bot Owners (${(access.allOwners || []).length})</h2>
                <p class="card-subtitle">Full immunity, No-Prefix everywhere, and owner commands</p>
              </div>
            </div>
            ${renderUserListRows(access.allOwners || [], access.resolved, "data-ow-rm-owner", "Remove", coreSet)}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Global No-Prefix VIPs (${(access.allNoPrefix || []).length})</h2>
                <p class="card-subtitle">Can execute bot commands without a prefix in all servers</p>
              </div>
            </div>
            ${renderUserListRows(access.allNoPrefix || [], access.resolved, "data-ow-rm-np", "Revoke VIP", coreSet)}
          </div>
        </section>
      `;
    } else if (sub === "broadcast") {
      bodyHtml = `
        <section class="split-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">📣 Multi-Server Broadcast Composer</h2>
                <p class="card-subtitle">Send an official V2 card or message across all or selected servers at once</p>
              </div>
            </div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="owBcMode">Message Format</label>
                <select id="owBcMode" class="select-control">
                  <option value="v2" selected>Sakura V2 Card</option>
                  <option value="plain">Plain Text Message</option>
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="owBcColor">Accent Color</label>
                <input id="owBcColor" class="input-control mono" maxlength="7" value="#FF9EC6" />
              </div>
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="owBcTitle">Broadcast Title</label>
                <input id="owBcTitle" class="input-control" placeholder="e.g. 🌸 Zoya Update Notice" />
              </div>
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="owBcDesc">Message Content</label>
                <textarea id="owBcDesc" class="textarea-control" placeholder="Write message to deliver across Discord servers..."></textarea>
              </div>
              <div class="field-group">
                <label class="field-label" for="owBcBtnLabel">Optional Button Label</label>
                <input id="owBcBtnLabel" class="input-control" placeholder="e.g. Support Server" />
              </div>
              <div class="field-group">
                <label class="field-label" for="owBcBtnUrl">Optional Button URL</label>
                <input id="owBcBtnUrl" class="input-control" placeholder="https://..." />
              </div>
            </div>

            <div class="studio-subcard">
              <div class="action-strip" style="justify-content:space-between;margin-bottom:8px">
                <span class="section-caption" style="margin:0">TARGET SERVERS (${guilds.length})</span>
                <div class="action-strip" style="gap:6px">
                  <button id="owBcAllChk" type="button" class="btn btn-secondary btn-sm">Select All</button>
                  <button id="owBcNoneChk" type="button" class="btn btn-secondary btn-sm">Clear</button>
                </div>
              </div>
              <div style="max-height:160px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px">
                ${guilds
                  .map(
                    (g) => `
                  <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text-secondary);cursor:pointer">
                    <input type="checkbox" class="ow-target-guild" value="${esc(g.id)}" checked />
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(g.name)}</span>
                  </label>`
                  )
                  .join("")}
              </div>
            </div>

            <div class="action-strip" style="margin-top:14px">
              <button id="owBcSendBtn" type="button" class="btn btn-primary">Send Global Broadcast</button>
            </div>
            <div id="owBcResultBox" style="margin-top:12px"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">⚡ All-Server Bulk Actions</h2>
                <p class="card-subtitle">Apply security presets, emergency lockdown, or backups across checked servers</p>
              </div>
            </div>
            <div class="form-grid" style="margin-bottom:14px">
              <div class="field-group">
                <label class="field-label" for="owBulkPreset">Security Sensitivity Preset</label>
                <select id="owBulkPreset" class="select-control">
                  <option value="relaxed">Relaxed (Community Friendly)</option>
                  <option value="balanced" selected>Balanced (Recommended)</option>
                  <option value="strict">Strict (Zero Tolerance)</option>
                </select>
              </div>
            </div>
            <div class="toggle-list">
              <div class="toggle-item">
                <div><strong>Arm Anti-Nuke &amp; AutoMod Everywhere</strong><div class="toggle-sub">Arms all Anti-Nuke sentries, AutoMod filters &amp; repairs 6 security roles</div></div>
                <button type="button" class="btn btn-primary btn-sm" data-ow-bulk="arm_all">Arm All</button>
              </div>
              <div class="toggle-item">
                <div><strong>Snapshot Backup All Checked Servers</strong><div class="toggle-sub">Archives roles, channels &amp; recent chat history safely to disk</div></div>
                <button type="button" class="btn btn-secondary btn-sm" data-ow-bulk="backup_all">Backup All</button>
              </div>
              <div class="toggle-item">
                <div><strong>Emergency Lockdown Across Servers</strong><div class="toggle-sub">Blocks Send Messages &amp; Connect across selected servers immediately</div></div>
                <div class="action-strip">
                  <button type="button" class="btn btn-danger btn-sm" data-ow-bulk="lockdown_enable">Lock All</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-ow-bulk="lockdown_disable">Unlock All</button>
                </div>
              </div>
            </div>
          </div>
        </section>
      `;
    } else if (sub === "music") {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Lavalink Cluster Nodes (${nodes.length})</h2>
              <p class="card-subtitle">Real-time node status, latency &amp; resource load</p>
            </div>
            <button id="owReconnectNodesBtn" type="button" class="btn btn-secondary btn-sm">Reconnect Offline Nodes</button>
          </div>
          ${
            nodes.length === 0
              ? `<div style="color:var(--text-muted);font-size:13px">No Lavalink nodes configured (using native Direct Opus DAVE engine).</div>`
              : `<div class="table-scroll">
                   <table class="data-table">
                     <thead><tr><th>Node</th><th>State</th><th>Ping</th><th>Players</th><th>CPU</th><th>Memory</th></tr></thead>
                     <tbody>
                       ${nodes
                         .map(
                           (n) => `
                         <tr>
                           <td class="td-strong">${esc(n.name)}</td>
                           <td><span class="badge ${n.state === 1 ? "badge-up" : n.state === 2 ? "badge-down" : "badge-warn"}">${esc(n.stateLabel)}</span></td>
                           <td class="mono">${n.ping}ms</td>
                           <td class="mono">${n.playingPlayers}/${n.players}</td>
                           <td class="mono">${n.cpuLoad !== null ? `${n.cpuLoad}%` : "--"}</td>
                           <td class="mono">${n.memUsedMb !== null ? `${n.memUsedMb} MB` : "--"}</td>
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
              <h2 class="card-title">Active Music Sessions Across All Servers (${players.length})</h2>
              <p class="card-subtitle">Pause, skip, switch to Direct Opus, or jump into any server's player</p>
            </div>
          </div>
          ${
            players.length === 0
              ? `<div class="state-panel" style="padding:26px"><div class="state-title" style="font-size:14px">No Active Voice Players</div><p class="state-desc" style="margin:0">Play a song in any server or from the Music tab to control it globally here.</p></div>`
              : `<div class="table-scroll">
                   <table class="data-table">
                     <thead><tr><th>Server</th><th>Track</th><th>Engine</th><th>Voice</th><th>Queue</th><th>Controls</th></tr></thead>
                     <tbody>
                       ${players
                         .map(
                           (p) => `
                         <tr>
                           <td class="td-strong">${esc(p.guildName)}</td>
                           <td>${p.current ? `<strong>${esc(p.current.title)}</strong> <span style="color:var(--text-muted)">— ${esc(p.current.author)}</span>` : `<span style="color:var(--text-muted)">Standby</span>`}</td>
                           <td><span class="badge badge-accent">${esc(p.engine)}</span></td>
                           <td>${esc(p.voiceChannelName || "--")}</td>
                           <td class="mono">${p.queueLength || 0}</td>
                           <td>
                             <div class="action-strip">
                               <button type="button" class="btn btn-secondary btn-sm" data-ow-mact="${p.paused ? "resume" : "pause"}" data-ow-mgid="${esc(p.guildId)}">${p.paused ? "Resume" : "Pause"}</button>
                               <button type="button" class="btn btn-secondary btn-sm" data-ow-mact="skip" data-ow-mgid="${esc(p.guildId)}">Skip</button>
                               <button type="button" class="btn btn-secondary btn-sm" data-ow-mact="switch_direct" data-ow-mgid="${esc(p.guildId)}">Direct</button>
                               <button type="button" class="btn btn-danger btn-sm" data-ow-mact="stop" data-ow-mgid="${esc(p.guildId)}">Stop</button>
                               <button type="button" class="btn btn-primary btn-sm" data-ow-open-music="${esc(p.guildId)}">Open</button>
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
      `;
    } else {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">All Connected Discord Servers (${guilds.length})</h2>
              <p class="card-subtitle">Runtime: Node ${esc(bot.nodeVersion || "")} · Heap ${bot.heapMb || 0}MB · ${bot.commandsCount || 0} commands (${bot.slashCount || 0} slash)</p>
            </div>
            <input id="owSrvFilter" class="input-control" style="width:240px" placeholder="Filter servers by name or ID..." />
          </div>
          <div class="table-scroll" style="max-height:480px">
            <table class="data-table">
              <thead><tr><th>Server</th><th>Owner</th><th>Members</th><th>Defense</th><th>Bot Perms</th><th>Actions</th></tr></thead>
              <tbody>
                ${guilds
                  .map(
                    (g) => `
                  <tr data-ow-srv-row="${esc(`${g.name} ${g.id} ${g.ownerTag || ""}`.toLowerCase())}">
                    <td class="td-strong">${esc(g.name)}<div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(g.id)}</div></td>
                    <td>${esc(g.ownerTag || g.ownerId || "--")}</td>
                    <td class="mono">${Number(g.memberCount || 0).toLocaleString("en-US")}</td>
                    <td>
                      <span class="badge ${g.antinukeEnabled ? "badge-up" : "badge-neutral"}">${g.coveragePct}%</span>
                      ${g.isLockedDown ? `<span class="badge badge-down">LOCKED</span>` : ""}
                    </td>
                    <td><span class="badge ${g.hasAdminPerms ? "badge-accent" : "badge-warn"}">${g.hasAdminPerms ? "ADMIN" : "LIMITED"}</span></td>
                    <td>
                      <div class="action-strip">
                        <button type="button" class="btn btn-primary btn-sm" data-ow-enter="${esc(g.id)}">Manage</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-ow-qsetup="${esc(g.id)}">Quick Arm</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-ow-invite="${esc(g.id)}">Invite</button>
                        <button type="button" class="btn btn-danger btn-sm" data-ow-leave="${esc(g.id)}" data-ow-name="${esc(g.name)}">Leave</button>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          <div id="owInviteOut" class="mono" style="margin-top:10px;font-size:12.5px;color:var(--accent-bright)"></div>
        </section>
      `;
    }

    els.mainContent.innerHTML = headerHtml + bodyHtml;

    document.getElementById("owBackServers")?.addEventListener("click", () => showServersDirectory({ scroll: false }));
    document.querySelectorAll("[data-owner-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.ownerSubTab = btn.dataset.ownerSub;
        renderOwnerDeck();
      });
    });

    document.getElementById("owSyncCmdsBtn")?.addEventListener("click", async () => {
      try {
        const r = await api("/api/owner/bulk-action", { method: "POST", body: { action: "sync_commands" } });
        toast(r.message || "Slash commands synced.");
      } catch (e) {
        toast(e.message, "error");
      }
    });
    document.getElementById("owFlushDbBtn")?.addEventListener("click", async () => {
      try {
        const r = await api("/api/owner/bulk-action", { method: "POST", body: { action: "flush_db" } });
        toast(r.message || "Database saved.");
      } catch (e) {
        toast(e.message, "error");
      }
    });

    if (sub === "identity") {
      const pEl = document.getElementById("owGlobalColorPick");
      const tEl = document.getElementById("owGlobalColor");
      pEl?.addEventListener("input", () => { if (tEl) tEl.value = pEl.value.toUpperCase(); });
      tEl?.addEventListener("input", () => { if (pEl && /^#[0-9a-f]{6}$/i.test(tEl.value)) pEl.value = tEl.value; });

      document.getElementById("owSavePresenceBtn")?.addEventListener("click", async () => {
        try {
          const r = await api("/api/owner/presence", {
            method: "POST",
            body: {
              status: document.getElementById("owPresStatus").value,
              activityType: document.getElementById("owPresType").value,
              text: document.getElementById("owPresText").value.trim()
            }
          });
          toast(r.message || "Presence updated.");
          renderOwnerDeck();
        } catch (e) {
          toast(e.message, "error");
        }
      });

      document.getElementById("owResetPresenceBtn")?.addEventListener("click", async () => {
        try {
          const r = await api("/api/owner/presence", { method: "POST", body: { activityType: "reset" } });
          toast(r.message || "Auto-rotation restored.");
          renderOwnerDeck();
        } catch (e) {
          toast(e.message, "error");
        }
      });

      document.getElementById("owSaveGlobalBtn")?.addEventListener("click", async () => {
        const body = {
          prefix: document.getElementById("owGlobalPrefix").value.trim(),
          color: document.getElementById("owGlobalColor").value.trim(),
          defaultVolume: Number(document.getElementById("owGlobalVol").value) || 100
        };
        const un = document.getElementById("owGlobalName").value.trim();
        const av = document.getElementById("owGlobalAvatar").value.trim();
        const bn = document.getElementById("owGlobalBanner").value.trim();
        const bio = document.getElementById("owGlobalBio").value.trim();
        if (un) body.username = un;
        if (av) body.avatarUrl = av;
        if (bn) body.bannerUrl = bn;
        if (bio !== (bot.bio || "")) body.bio = bio;
        try {
          const r = await api("/api/owner/settings", { method: "POST", body });
          toast(r.message || "Global settings updated.");
          loadDashboardData({ silent: true });
          renderOwnerDeck();
        } catch (e) {
          toast(e.message, "error");
        }
      });
    }

    if (sub === "access") {
      if (activeDetail) {
        B().attachMemberAutocomplete("owAccessUidInput", "owAccessDropdown", activeDetail);
      }
      const runAccess = async (action, targetId) => {
        try {
          await api("/api/owner/access", { method: "POST", body: { action, targetId } });
          toast("Owner / No-Prefix access updated.");
          renderOwnerDeck();
        } catch (e) {
          toast(e.message, "error");
        }
      };
      document.getElementById("owAddOwnerBtn")?.addEventListener("click", () => runAccess("add_owner", document.getElementById("owAccessUidInput").value.trim()));
      document.getElementById("owAddNpBtn")?.addEventListener("click", () => runAccess("add_noprefix", document.getElementById("owAccessUidInput").value.trim()));
      document.getElementById("owAddBlBtn")?.addEventListener("click", () => runAccess("add_blacklist_user", document.getElementById("owAccessUidInput").value.trim()));
      document.querySelectorAll("[data-ow-rm-owner]").forEach((b) => b.addEventListener("click", () => runAccess("remove_owner", b.dataset.owRmOwner)));
      document.querySelectorAll("[data-ow-rm-np]").forEach((b) => b.addEventListener("click", () => runAccess("remove_noprefix", b.dataset.owRmNp)));
    }

    if (sub === "broadcast") {
      const getCheckedGuilds = () => Array.from(document.querySelectorAll(".ow-target-guild:checked")).map((el) => el.value);
      document.getElementById("owBcAllChk")?.addEventListener("click", () => document.querySelectorAll(".ow-target-guild").forEach((c) => { c.checked = true; }));
      document.getElementById("owBcNoneChk")?.addEventListener("click", () => document.querySelectorAll(".ow-target-guild").forEach((c) => { c.checked = false; }));

      document.getElementById("owBcSendBtn")?.addEventListener("click", async () => {
        const guildIds = getCheckedGuilds();
        if (guildIds.length === 0) return toast("Select at least one target server.", "error");
        const btn = document.getElementById("owBcSendBtn");
        btn.disabled = true;
        btn.textContent = "Broadcasting...";
        try {
          const res = await api("/api/owner/broadcast", {
            method: "POST",
            body: {
              guildIds,
              mode: document.getElementById("owBcMode").value,
              hexColor: document.getElementById("owBcColor").value.trim(),
              title: document.getElementById("owBcTitle").value.trim(),
              description: document.getElementById("owBcDesc").value.trim(),
              buttonLabel: document.getElementById("owBcBtnLabel").value.trim(),
              buttonUrl: document.getElementById("owBcBtnUrl").value.trim()
            }
          });
          toast(`Delivered to ${res.sentCount}/${res.totalTargeted} servers.`);
          const box = document.getElementById("owBcResultBox");
          if (box) {
            box.innerHTML = `<div class="studio-subcard" style="font-size:12.5px">Delivered: <strong>${res.sentCount}</strong> · Skipped: <strong>${res.failedCount}</strong></div>`;
          }
        } catch (e) {
          toast(e.message, "error");
        } finally {
          btn.disabled = false;
          btn.textContent = "Send Global Broadcast";
        }
      });

      document.querySelectorAll("[data-ow-bulk]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const guildIds = getCheckedGuilds();
          const action = btn.dataset.owBulk;
          const preset = document.getElementById("owBulkPreset")?.value || "balanced";
          btn.disabled = true;
          try {
            const res = await api("/api/owner/bulk-action", { method: "POST", body: { action, guildIds, preset } });
            toast(res.message || "Bulk operation complete.");
            loadDashboardData({ silent: true });
            renderOwnerDeck();
          } catch (e) {
            toast(e.message, "error");
            btn.disabled = false;
          }
        });
      });
    }

    if (sub === "music") {
      document.getElementById("owReconnectNodesBtn")?.addEventListener("click", async () => {
        try {
          const res = await api("/api/owner/music", { method: "POST", body: { action: "reconnect_nodes" } });
          toast(res.message || "Node reconnect triggered.");
          renderOwnerDeck();
        } catch (e) {
          toast(e.message, "error");
        }
      });
      document.querySelectorAll("[data-ow-mact]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await api("/api/owner/music", { method: "POST", body: { action: btn.dataset.owMact, guildId: btn.dataset.owMgid } });
            toast(`Player updated: ${btn.dataset.owMact}`);
            renderOwnerDeck();
          } catch (e) {
            toast(e.message, "error");
          }
        });
      });
      document.querySelectorAll("[data-ow-open-music]").forEach((btn) => {
        btn.addEventListener("click", () => enterServer(btn.dataset.owOpenMusic, "music", { scroll: false }));
      });
    }

    if (sub === "servers") {
      document.getElementById("owSrvFilter")?.addEventListener("input", (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll("[data-ow-srv-row]").forEach((row) => {
          row.style.display = !q || row.dataset.owSrvRow.includes(q) ? "" : "none";
        });
      });
      document.querySelectorAll("[data-ow-enter]").forEach((btn) => {
        btn.addEventListener("click", () => enterServer(btn.dataset.owEnter, "overview", { scroll: false }));
      });
      document.querySelectorAll("[data-ow-qsetup]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          btn.disabled = true;
          try {
            const res = await api(`/api/owner/guild/${btn.dataset.owQsetup}/action`, { method: "POST", body: { action: "quick_setup" } });
            toast(res.message || "Quick setup complete.");
            loadDashboardData({ silent: true });
            renderOwnerDeck();
          } catch (e) {
            toast(e.message, "error");
            btn.disabled = false;
          }
        });
      });
      document.querySelectorAll("[data-ow-invite]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            const res = await api(`/api/owner/guild/${btn.dataset.owInvite}/action`, { method: "POST", body: { action: "create_invite" } });
            const out = document.getElementById("owInviteOut");
            if (out && res.inviteUrl) out.textContent = `Invite Ready: ${res.inviteUrl}`;
            if (navigator.clipboard && res.inviteUrl) await navigator.clipboard.writeText(res.inviteUrl).catch(() => {});
            toast(res.message || "Invite ready!");
          } catch (e) {
            toast(e.message, "error");
          }
        });
      });
      document.querySelectorAll("[data-ow-leave]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const name = btn.dataset.owName || btn.dataset.owLeave;
          if (!window.confirm(`Remove the bot from "${name}"? You would need to re-invite it to manage it again.`)) return;
          try {
            const res = await api(`/api/owner/guild/${btn.dataset.owLeave}/action`, { method: "POST", body: { action: "leave" } });
            toast(res.message || "Bot left server.");
            loadDashboardData({ silent: true });
            renderOwnerDeck();
          } catch (e) {
            toast(e.message, "error");
          }
        });
      });
    }
  }

  function renderBlacklist() {
    const { state, els, esc, toast, api, loadDashboardData, renderEmptyState, formatResolvedMember, attachMemberAutocomplete } = B();
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to manage blacklists and quarantined accounts.");
    const blUsers = d.blacklist?.users || [];
    const blWords = d.blacklist?.words || [];
    const quarantined = d.quarantinedUsers || [];

    els.mainContent.innerHTML = `
      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🚫 Global Blacklisted Users (${blUsers.length})</h2>
              <p class="card-subtitle">Blocked users cannot run any bot command or interact with systems</p>
            </div>
          </div>
          <div class="action-strip" style="align-items:flex-start;margin-bottom:14px">
            <div class="member-picker-wrap" style="flex:1;min-width:220px">
              <input id="blUserInput" class="input-control" autocomplete="off" placeholder="Search member or paste User ID..." />
              <div id="blUserDropdown" class="member-dropdown hidden"></div>
            </div>
            <button id="blUserAddBtn" type="button" class="btn btn-danger">Blacklist User</button>
          </div>
          ${
            blUsers.length === 0
              ? `<div style="color:var(--text-muted);font-size:13px">No blacklisted users right now.</div>`
              : `<div class="wl-user-list">
                   ${blUsers
                     .map((uid) => {
                       const info = formatResolvedMember(uid, d);
                       return `
                       <div class="wl-user-row">
                         <div class="member-option-left">
                           <div class="member-option-avatar">${info.avatar ? `<img src="${esc(info.avatar)}" alt="" />` : esc((info.displayName || "U").slice(0, 2).toUpperCase())}</div>
                           <div class="member-option-meta">
                             <div class="member-option-name">${esc(info.displayName)}</div>
                             <div class="member-option-sub">${esc(info.tag)} · ID ${esc(uid)}</div>
                           </div>
                         </div>
                         <button type="button" class="btn btn-secondary btn-sm" data-bl-rmuser="${esc(uid)}">Unblacklist</button>
                       </div>`;
                     })
                     .join("")}
                 </div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🤬 Blacklisted AutoMod Keywords (${blWords.length})</h2>
              <p class="card-subtitle">Messages matching these keywords are deleted automatically across AutoMod</p>
            </div>
          </div>
          <div class="action-strip" style="margin-bottom:14px">
            <input id="blWordInput" class="input-control" style="flex:1" placeholder="Enter bad word or scam phrase..." />
            <button id="blWordAddBtn" type="button" class="btn btn-primary">Add Word</button>
          </div>
          <div class="chip-list">
            ${
              blWords.length === 0
                ? `<span style="color:var(--text-muted);font-size:13px">No blocked keywords added.</span>`
                : blWords
                    .map((w) => `<span class="chip">${esc(w)} <button type="button" class="chip-remove" data-bl-rmword="${esc(w)}">×</button></span>`)
                    .join("")
            }
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🔒 Server Quarantine Isolation (${quarantined.length})</h2>
            <p class="card-subtitle">Members isolated by Anti-Nuke / moderators in ${esc(d.guild.name)} — release &amp; restore roles in 1 click</p>
          </div>
        </div>
        ${
          quarantined.length === 0
            ? `<div style="color:var(--text-muted);font-size:13px">No members are currently quarantined in ${esc(d.guild.name)}.</div>`
            : `<div class="table-scroll">
                 <table class="data-table">
                   <thead><tr><th>User</th><th>Full ID</th><th>Reason</th><th>Saved Roles</th><th>Action</th></tr></thead>
                   <tbody>
                     ${quarantined
                       .map((q) => {
                         const info = formatResolvedMember(q.userId, d);
                         return `
                         <tr>
                           <td class="td-strong">${esc(info.displayName)}</td>
                           <td class="mono">${esc(q.userId)}</td>
                           <td>${esc(q.reason || "Security quarantine")}</td>
                           <td class="mono">${Array.isArray(q.roles) ? q.roles.length : 0}</td>
                           <td><button type="button" class="btn btn-secondary btn-sm" data-q-release="${esc(q.userId)}">Release &amp; Restore</button></td>
                         </tr>`;
                       })
                       .join("")}
                   </tbody>
                 </table>
               </div>`
        }
      </section>
    `;

    attachMemberAutocomplete("blUserInput", "blUserDropdown", d);

    document.getElementById("blUserAddBtn")?.addEventListener("click", async () => {
      const value = document.getElementById("blUserInput").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "add_user", value } });
        toast("User added to global blacklist.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });
    document.querySelectorAll("[data-bl-rmuser]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "remove_user", value: btn.dataset.blRmuser } });
          toast("User removed from blacklist.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
    document.getElementById("blWordAddBtn")?.addEventListener("click", async () => {
      const value = document.getElementById("blWordInput").value.trim();
      try {
        await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "add_word", value } });
        toast("Keyword added.");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
      }
    });
    document.querySelectorAll("[data-bl-rmword]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/blacklist`, { method: "POST", body: { action: "remove_word", value: btn.dataset.blRmword } });
          toast("Keyword removed.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
    document.querySelectorAll("[data-q-release]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const r = await api(`/api/guild/${d.guild.id}/quarantine/release`, { method: "POST", body: { targetId: btn.dataset.qRelease } });
          toast(r.message || "Member released.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderGiveaways() {
    const { state, els, esc, formatTime, toast, api, loadDashboardData, renderEmptyState, formatResolvedMember } = B();
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to launch giveaways and inspect temp roles.");
    const textChannels = d.channels.filter((c) => c.type === "text");
    const giveaways = d.giveaways || [];
    const tempRoles = d.tempRoles || [];
    const warningsEntries = d.warningsEntries || [];
    const roleMap = Object.fromEntries(d.roles.map((r) => [r.id, r.name]));
    const chanMap = Object.fromEntries(d.channels.map((c) => [c.id, `#${c.name}`]));

    els.mainContent.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🎁 Launch Live Server Giveaway</h2>
            <p class="card-subtitle">Posts an interactive Enter Giveaway V2 card directly in Discord and picks winners automatically</p>
          </div>
        </div>
        <div class="form-grid">
          <div class="field-group">
            <label class="field-label" for="gwChan">Destination Channel</label>
            <select id="gwChan" class="select-control">
              ${textChannels.map((c) => `<option value="${esc(c.id)}">#${esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="gwPrize">Giveaway Prize</label>
            <input id="gwPrize" class="input-control" maxlength="120" placeholder="e.g. Nitro Classic / Custom Role" />
          </div>
          <div class="field-group">
            <label class="field-label" for="gwMins">Duration (Minutes)</label>
            <input id="gwMins" type="number" min="1" max="43200" class="input-control mono" value="60" />
          </div>
          <div class="field-group">
            <label class="field-label" for="gwWinners">Winners Count</label>
            <input id="gwWinners" type="number" min="1" max="20" class="input-control mono" value="1" />
          </div>
        </div>
        <div class="action-strip" style="margin-top:14px">
          <button id="gwStartBtn" type="button" class="btn btn-primary" ${textChannels.length === 0 ? "disabled" : ""}>Launch Giveaway Now</button>
          <button type="button" class="btn btn-secondary btn-sm" data-gw-dur="15">15m</button>
          <button type="button" class="btn btn-secondary btn-sm" data-gw-dur="60">1h</button>
          <button type="button" class="btn btn-secondary btn-sm" data-gw-dur="1440">24h</button>
          <button type="button" class="btn btn-secondary btn-sm" data-gw-dur="4320">3d</button>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Active &amp; Past Giveaways (${giveaways.length})</h2>
            <p class="card-subtitle">Monitor entry counts, draw winners early, or reroll anytime</p>
          </div>
        </div>
        ${
          giveaways.length === 0
            ? `<div style="color:var(--text-muted);font-size:13px">No giveaways hosted in ${esc(d.guild.name)} yet.</div>`
            : `<div class="table-scroll">
                 <table class="data-table">
                   <thead><tr><th>Prize</th><th>Channel</th><th>Entries</th><th>Status / Ends</th><th>Winners</th><th>Actions</th></tr></thead>
                   <tbody>
                     ${giveaways
                       .map(
                         (g) => `
                       <tr>
                         <td class="td-strong">${esc(g.prize)}</td>
                         <td>${esc(chanMap[g.channelId] || g.channelId)}</td>
                         <td class="mono">${(g.entries || []).length}</td>
                         <td><span class="badge ${g.ended ? "badge-neutral" : "badge-up"}">${g.ended ? "ENDED" : formatTime(g.endsAt)}</span></td>
                         <td class="mono">${(g.winners || []).length || g.winnerCount}</td>
                         <td>
                           <div class="action-strip">
                             ${!g.ended ? `<button type="button" class="btn btn-secondary btn-sm" data-gw-act="end" data-gw-id="${esc(g.id)}">End Now</button>` : `<button type="button" class="btn btn-secondary btn-sm" data-gw-act="reroll" data-gw-id="${esc(g.id)}">Reroll</button>`}
                             <button type="button" class="btn btn-danger btn-sm" data-gw-act="delete" data-gw-id="${esc(g.id)}">Delete</button>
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

      <section class="split-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">⏳ Temporary Timed Roles (${tempRoles.length})</h2>
              <p class="card-subtitle">Timed roles currently ticking in this server</p>
            </div>
          </div>
          ${
            tempRoles.length === 0
              ? `<div style="color:var(--text-muted);font-size:13px">No active temporary role assignments.</div>`
              : `<div class="table-scroll">
                   <table class="data-table">
                     <thead><tr><th>Member</th><th>Role</th><th>Expires</th><th>Action</th></tr></thead>
                     <tbody>
                       ${tempRoles
                         .map((tr) => {
                           const u = formatResolvedMember(tr.userId, d);
                           return `
                           <tr>
                             <td class="td-strong">${esc(u.displayName)}</td>
                             <td>${esc(roleMap[tr.roleId] || tr.roleId)}</td>
                             <td class="mono">${esc(formatTime(tr.expiresAt))}</td>
                             <td><button type="button" class="btn btn-danger btn-sm" data-tr-revoke="${esc(tr.key)}">Revoke</button></td>
                           </tr>`;
                         })
                         .join("")}
                     </tbody>
                   </table>
                 </div>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">⚠️ Member Warnings Registry (${warningsEntries.length})</h2>
              <p class="card-subtitle">Inspect active strikes and clear member warnings in 1 click</p>
            </div>
          </div>
          ${
            warningsEntries.length === 0
              ? `<div style="color:var(--text-muted);font-size:13px">No recorded warnings in ${esc(d.guild.name)}.</div>`
              : `<div class="table-scroll">
                   <table class="data-table">
                     <thead><tr><th>Member</th><th>Count</th><th>Latest Reason</th><th>Action</th></tr></thead>
                     <tbody>
                       ${warningsEntries
                         .map((w) => {
                           const u = formatResolvedMember(w.userId, d);
                           const last = w.items?.[w.items.length - 1];
                           return `
                           <tr>
                             <td class="td-strong">${esc(u.displayName)}<div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(w.userId)}</div></td>
                             <td class="mono"><span class="badge badge-warn">${w.count}</span></td>
                             <td>${esc(last?.reason || "--")}</td>
                             <td><button type="button" class="btn btn-secondary btn-sm" data-warn-clear="${esc(w.userId)}">Clear All</button></td>
                           </tr>`;
                         })
                         .join("")}
                     </tbody>
                   </table>
                 </div>`
          }
        </div>
      </section>
    `;

    document.querySelectorAll("[data-gw-dur]").forEach((b) => {
      b.addEventListener("click", () => {
        const el = document.getElementById("gwMins");
        if (el) el.value = b.dataset.gwDur;
      });
    });

    document.getElementById("gwStartBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("gwStartBtn");
      btn.disabled = true;
      try {
        const res = await api(`/api/guild/${d.guild.id}/giveaways`, {
          method: "POST",
          body: {
            action: "create",
            channelId: document.getElementById("gwChan").value,
            prize: document.getElementById("gwPrize").value.trim(),
            durationMinutes: Number(document.getElementById("gwMins").value) || 60,
            winnerCount: Number(document.getElementById("gwWinners").value) || 1
          }
        });
        toast(res.message || "Giveaway started!");
        loadDashboardData({ silent: true });
      } catch (e) {
        toast(e.message, "error");
        btn.disabled = false;
      }
    });

    document.querySelectorAll("[data-gw-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const res = await api(`/api/guild/${d.guild.id}/giveaways`, {
            method: "POST",
            body: { action: btn.dataset.gwAct, giveawayId: btn.dataset.gwId }
          });
          toast(res.message || "Giveaway updated.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-tr-revoke]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/temproles/revoke`, { method: "POST", body: { key: btn.dataset.trRevoke } });
          toast("Temporary role revoked.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });

    document.querySelectorAll("[data-warn-clear]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/guild/${d.guild.id}/moderation/action`, {
            method: "POST",
            body: { action: "clearwarnings", targetId: btn.dataset.warnClear }
          });
          toast("Cleared warnings.");
          loadDashboardData({ silent: true });
        } catch (e) {
          toast(e.message, "error");
        }
      });
    });
  }

  function renderExplorer() {
    const { state, els, esc, toast, api, loadDashboardData, renderEmptyState, attachMemberAutocomplete } = B();
    const d = state.detail;
    if (!d) return renderEmptyState("Select a Server", "Choose a Discord server to explore & edit channels, roles, and members.");
    const sub = state.explorerSubTab || "channels";
    const channels = d.channels || [];
    const categories = d.categories || [];
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const roles = d.roles || [];
    const editableRoles = roles.filter((r) => !r.managed);
    const members = d.members || [];

    const navHtml = `
      <div class="subtab-bar" role="tablist">
        <button type="button" class="subtab-btn ${sub === "channels" ? "active" : ""}" data-exp-sub="channels">📁 Channels &amp; Categories (${channels.length})</button>
        <button type="button" class="subtab-btn ${sub === "roles" ? "active" : ""}" data-exp-sub="roles">🎭 Roles &amp; Permissions (${roles.length})</button>
        <button type="button" class="subtab-btn ${sub === "members" ? "active" : ""}" data-exp-sub="members">👥 Members Roster (${members.length})</button>
      </div>
    `;

    let bodyHtml = "";

    if (sub === "channels") {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div><h2 class="card-title">Create Text, Voice, or Category</h2><p class="card-subtitle">Provision new channels straight into ${esc(d.guild.name)}</p></div>
          </div>
          <div class="form-grid">
            <div class="field-group">
              <label class="field-label" for="expChName">Channel Name</label>
              <input id="expChName" class="input-control" maxlength="96" placeholder="e.g. sakura-chat" />
            </div>
            <div class="field-group">
              <label class="field-label" for="expChType">Type</label>
              <select id="expChType" class="select-control">
                <option value="text">Text Channel</option>
                <option value="voice">Voice Channel</option>
                <option value="category">Category Header</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="expChParent">Parent Category</label>
              <select id="expChParent" class="select-control">
                <option value="">No Category</option>
                ${categories.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="action-strip" style="margin-top:12px">
            <button id="expCreateChBtn" type="button" class="btn btn-primary">Create Channel</button>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div><h2 class="card-title">All Server Channels (${channels.length})</h2><p class="card-subtitle">Rename, toggle NSFW, lock chat, or adjust slowmode directly</p></div>
            <input id="expChSearch" class="input-control" style="width:230px" placeholder="Search channels..." />
          </div>
          <div class="table-scroll" style="max-height:460px">
            <table class="data-table">
              <thead><tr><th>Channel</th><th>Category</th><th>Type</th><th>Slowmode</th><th>Actions</th></tr></thead>
              <tbody>
                ${channels
                  .map(
                    (c) => `
                  <tr data-exp-ch-row="${esc(`${c.name} ${c.id} ${catMap[c.parentId] || ""}`.toLowerCase())}">
                    <td class="td-strong">${c.type === "voice" ? "🔊 " : "#"}${esc(c.name)} ${c.nsfw ? `<span class="badge badge-down">NSFW</span>` : ""}</td>
                    <td>${esc(catMap[c.parentId] || "--")}</td>
                    <td><span class="badge badge-neutral">${esc(c.type.toUpperCase())}</span></td>
                    <td class="mono">${c.rateLimitPerUser || 0}s</td>
                    <td>
                      <div class="action-strip">
                        <button type="button" class="btn btn-secondary btn-sm" data-ch-rename="${esc(c.id)}" data-ch-cur="${esc(c.name)}">Rename</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-ch-act="lock" data-ch-id="${esc(c.id)}">Lock</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-ch-act="unlock" data-ch-id="${esc(c.id)}">Unlock</button>
                        ${c.type === "text" ? `<button type="button" class="btn btn-secondary btn-sm" data-ch-act="nsfw" data-ch-id="${esc(c.id)}">NSFW</button>` : ""}
                        <button type="button" class="btn btn-danger btn-sm" data-ch-act="delete" data-ch-id="${esc(c.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else if (sub === "roles") {
      bodyHtml = `
        <section class="split-grid">
          <div class="card">
            <div class="card-header"><div><h2 class="card-title">Assign or Remove Role on Member</h2><p class="card-subtitle">Search any member and grant or remove a role</p></div></div>
            <div class="form-grid">
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="expMemberRoleUid">Target Member</label>
                <div class="member-picker-wrap">
                  <input id="expMemberRoleUid" class="input-control" autocomplete="off" placeholder="Search member or paste User ID..." />
                  <div id="expMemberRoleDropdown" class="member-dropdown hidden"></div>
                </div>
              </div>
              <div class="field-group" style="grid-column:span 2">
                <label class="field-label" for="expMemberRoleId">Select Role</label>
                <select id="expMemberRoleId" class="select-control">
                  ${editableRoles.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="action-strip" style="margin-top:12px">
              <button id="expAssignRoleBtn" type="button" class="btn btn-primary">Assign Role</button>
              <button id="expRemoveRoleBtn" type="button" class="btn btn-danger">Remove Role</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div><h2 class="card-title">Create New Server Role</h2><p class="card-subtitle">Quickly add a colored server role</p></div></div>
            <div class="form-grid">
              <div class="field-group">
                <label class="field-label" for="expNewRoleName">Role Name</label>
                <input id="expNewRoleName" class="input-control" maxlength="64" placeholder="e.g. Sakura VIP" />
              </div>
              <div class="field-group">
                <label class="field-label" for="expNewRoleColor">Role Color</label>
                <input id="expNewRoleColor" type="color" class="color-picker" value="#FF9EC6" />
              </div>
            </div>
            <div class="action-strip" style="margin-top:14px">
              <button id="expCreateRoleBtn" type="button" class="btn btn-primary">Create Role</button>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div><h2 class="card-title">All Server Roles (${roles.length})</h2><p class="card-subtitle">Edit role names, strip dangerous perms, or clean up unused roles</p></div>
            <input id="expRoleSearch" class="input-control" style="width:230px" placeholder="Filter roles..." />
          </div>
          <div class="table-scroll" style="max-height:440px">
            <table class="data-table">
              <thead><tr><th>Role</th><th>Members</th><th>Risk</th><th>Actions</th></tr></thead>
              <tbody>
                ${roles
                  .map(
                    (r) => `
                  <tr data-exp-role-row="${esc(`${r.name} ${r.id}`.toLowerCase())}">
                    <td class="td-strong"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(r.color)};margin-right:8px"></span>${esc(r.name)}</td>
                    <td class="mono">${r.members || 0}</td>
                    <td>${r.isAdmin ? `<span class="badge badge-down">ADMIN</span>` : r.hasDanger ? `<span class="badge badge-warn">ELEVATED</span>` : `<span class="badge badge-neutral">SAFE</span>`}</td>
                    <td>
                      ${
                        r.managed
                          ? `<span class="kpi-sub">Bot Managed</span>`
                          : `<div class="action-strip">
                               <button type="button" class="btn btn-secondary btn-sm" data-role-rename="${esc(r.id)}" data-role-cur="${esc(r.name)}">Rename</button>
                               ${r.hasDanger ? `<button type="button" class="btn btn-secondary btn-sm" data-role-act="strip_danger" data-role-id="${esc(r.id)}">Strip Danger</button>` : ""}
                               <button type="button" class="btn btn-danger btn-sm" data-role-act="delete" data-role-id="${esc(r.id)}">Delete</button>
                             </div>`
                      }
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      `;
    } else {
      bodyHtml = `
        <section class="card">
          <div class="card-header">
            <div><h2 class="card-title">Server Members Directory (${members.length} cached)</h2><p class="card-subtitle">Change nicknames, warn, timeout, kick, or ban members directly</p></div>
            <div class="action-strip">
              <input id="expMemSearch" class="input-control" style="width:220px" placeholder="Search member or ID..." />
              <button id="expSyncMembersBtn" type="button" class="btn btn-secondary btn-sm">Sync All Members</button>
            </div>
          </div>
          <div class="table-scroll" style="max-height:500px">
            <table class="data-table">
              <thead><tr><th>Member</th><th>Tag / ID</th><th>Highest Role</th><th>Quick Actions</th></tr></thead>
              <tbody>
                ${members
                  .map(
                    (m) => `
                  <tr data-exp-mem-row="${esc(`${m.displayName} ${m.username} ${m.tag} ${m.id}`.toLowerCase())}">
                    <td class="td-strong">
                      <div class="member-option-left">
                        <div class="member-option-avatar" style="width:28px;height:28px;font-size:11px">${m.avatar ? `<img src="${esc(m.avatar)}" alt="" />` : esc((m.displayName || "U").slice(0, 2).toUpperCase())}</div>
                        <span>${esc(m.displayName)}</span>
                        ${m.isOwner ? `<span class="badge badge-warn">OWNER</span>` : m.isAdmin ? `<span class="badge badge-accent">ADMIN</span>` : ""}
                      </div>
                    </td>
                    <td class="mono">${esc(m.tag)}<div style="font-size:11px;color:var(--text-muted)">${esc(m.id)}</div></td>
                    <td>${esc(m.highestRole || "Member")}</td>
                    <td>
                      <div class="action-strip">
                        <button type="button" class="btn btn-secondary btn-sm" data-mem-nick="${esc(m.id)}" data-mem-cur="${esc(m.displayName)}">Nickname</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-mem-mod="warn" data-mem-id="${esc(m.id)}">Warn</button>
                        <button type="button" class="btn btn-secondary btn-sm" data-mem-mod="timeout" data-mem-id="${esc(m.id)}">Timeout 10m</button>
                        ${m.kickable ? `<button type="button" class="btn btn-danger btn-sm" data-mem-mod="kick" data-mem-id="${esc(m.id)}">Kick</button>` : ""}
                      </div>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      `;
    }

    els.mainContent.innerHTML = navHtml + bodyHtml;

    document.querySelectorAll("[data-exp-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.explorerSubTab = btn.dataset.expSub;
        renderExplorer();
      });
    });

    if (sub === "channels") {
      document.getElementById("expChSearch")?.addEventListener("input", (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll("[data-exp-ch-row]").forEach((r) => { r.style.display = !q || r.dataset.expChRow.includes(q) ? "" : "none"; });
      });
      document.getElementById("expCreateChBtn")?.addEventListener("click", async () => {
        try {
          const res = await api(`/api/guild/${d.guild.id}/extra/channel`, {
            method: "POST",
            body: {
              action: "create",
              name: document.getElementById("expChName").value.trim(),
              type: document.getElementById("expChType").value,
              parentId: document.getElementById("expChParent").value || null
            }
          });
          toast(res.message || "Created!");
          loadDashboardData({ silent: true });
        } catch (e) { toast(e.message, "error"); }
      });
      document.querySelectorAll("[data-ch-rename]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const next = window.prompt("New channel name:", btn.dataset.chCur || "");
          if (!next) return;
          try {
            const res = await api(`/api/guild/${d.guild.id}/extra/channel`, { method: "POST", body: { action: "rename", channelId: btn.dataset.chRename, name: next } });
            toast(res.message || "Channel renamed.");
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });
      document.querySelectorAll("[data-ch-act]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (btn.dataset.chAct === "delete" && !window.confirm("Delete this channel permanently?")) return;
          try {
            const res = await api(`/api/guild/${d.guild.id}/extra/channel`, { method: "POST", body: { action: btn.dataset.chAct, channelId: btn.dataset.chId } });
            toast(res.message || "Done.");
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });
    }

    if (sub === "roles") {
      attachMemberAutocomplete("expMemberRoleUid", "expMemberRoleDropdown", d);
      document.getElementById("expRoleSearch")?.addEventListener("input", (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll("[data-exp-role-row]").forEach((r) => { r.style.display = !q || r.dataset.expRoleRow.includes(q) ? "" : "none"; });
      });
      const runMemberRole = async (action) => {
        try {
          const res = await api(`/api/guild/${d.guild.id}/extra/role`, {
            method: "POST",
            body: {
              action,
              roleId: document.getElementById("expMemberRoleId").value,
              memberId: document.getElementById("expMemberRoleUid").value.trim()
            }
          });
          toast(res.message || "Member role updated.");
          loadDashboardData({ silent: true });
        } catch (e) { toast(e.message, "error"); }
      };
      document.getElementById("expAssignRoleBtn")?.addEventListener("click", () => runMemberRole("assign_member"));
      document.getElementById("expRemoveRoleBtn")?.addEventListener("click", () => runMemberRole("remove_member"));

      document.getElementById("expCreateRoleBtn")?.addEventListener("click", async () => {
        try {
          const res = await api(`/api/guild/${d.guild.id}/moderation/action`, {
            method: "POST",
            body: {
              action: "createrole",
              name: document.getElementById("expNewRoleName").value.trim(),
              color: document.getElementById("expNewRoleColor").value
            }
          });
          toast(res.message || "Role created.");
          loadDashboardData({ silent: true });
        } catch (e) { toast(e.message, "error"); }
      });

      document.querySelectorAll("[data-role-rename]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const next = window.prompt("New role name:", btn.dataset.roleCur || "");
          if (!next) return;
          try {
            const res = await api(`/api/guild/${d.guild.id}/extra/role`, { method: "POST", body: { action: "rename", roleId: btn.dataset.roleRename, name: next } });
            toast(res.message || "Role renamed.");
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });

      document.querySelectorAll("[data-role-act]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (btn.dataset.roleAct === "delete" && !window.confirm("Delete this role permanently?")) return;
          try {
            const res = await api(`/api/guild/${d.guild.id}/extra/role`, { method: "POST", body: { action: btn.dataset.roleAct, roleId: btn.dataset.roleId } });
            toast(res.message || "Role updated.");
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });
    }

    if (sub === "members") {
      document.getElementById("expMemSearch")?.addEventListener("input", (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll("[data-exp-mem-row]").forEach((r) => { r.style.display = !q || r.dataset.expMemRow.includes(q) ? "" : "none"; });
      });
      document.getElementById("expSyncMembersBtn")?.addEventListener("click", async () => {
        try {
          const r = await api(`/api/guild/${d.guild.id}/members?sync=1&limit=200`);
          toast(`Synced ${r.totalCached || 0} server members.`);
          loadDashboardData({ silent: true });
        } catch (e) { toast(e.message, "error"); }
      });
      document.querySelectorAll("[data-mem-nick]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const next = window.prompt("Enter new nickname (blank to clear):", btn.dataset.memCur || "");
          if (next === null) return;
          try {
            const r = await api(`/api/guild/${d.guild.id}/moderation/action`, {
              method: "POST",
              body: { action: "nickname", targetId: btn.dataset.memNick, nickname: next }
            });
            toast(r.message || "Nickname updated.");
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });
      document.querySelectorAll("[data-mem-mod]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const act = btn.dataset.memMod;
          if (act === "kick" && !window.confirm("Kick this member from the server?")) return;
          try {
            const r = await api(`/api/guild/${d.guild.id}/moderation/action`, {
              method: "POST",
              body: { action: act, targetId: btn.dataset.memId, durationMin: 10, reason: "Quick action from Server Explorer" }
            });
            toast(r.message || `${act} executed.`);
            loadDashboardData({ silent: true });
          } catch (e) { toast(e.message, "error"); }
        });
      });
    }
  }

  window.ZoyaOwnerSuite = {
    renderOwnerDeck,
    renderBlacklist,
    renderGiveaways,
    renderExplorer
  };
})();
