(function(){
  const q = s => document.querySelector(s);
  const css = document.createElement("style");
  css.textContent = `
.filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.filters input,.filters select{flex:1;min-width:130px;padding:10px;border-radius:6px;border:1px solid var(--line);background:var(--panel);color:var(--txt);font:inherit}
html.light{--bg:#eef1fb;--panel:#fff;--panel2:#fff;--line:#c9cfe6;--txt:#141a2e;--muted:#4f5875;--cyan:#006f86;--lime:#3d6b00;--red:#c4134f;--gold:#8a5800}
html.light body{background:var(--bg)}
html.light header{background:#fff}
html.light :is(.card,.stat,.item,.team,.tab,.field input,.field select,.btn.secondary){background:#fff;color:var(--txt)}
html.light .tab.active{background:#dff4f8;color:var(--cyan)}
html.light .photo{background:#e3e7f7}
html.light #activeName{text-shadow:none}
@media(max-width:600px){
  header{height:auto;min-height:64px;padding:8px 10px;gap:8px}
  .brand b{font-size:12px;letter-spacing:.5px}
  .brand small{letter-spacing:1px}
  .header-right{gap:6px}
  .header-right .btn{padding:8px}
  main{padding:14px 10px 40px}
  .layout{grid-template-columns:minmax(0,1fr)}
  input,select{font-size:16px!important}
  .tab,.btn{min-height:40px}
  .right,#adminAuctionActions{flex-wrap:wrap}
  #adminAuctionActions .btn{flex:1}
  .item{flex-wrap:wrap}
}`;
  document.head.appendChild(css);

  const toggle = document.createElement("button");
  toggle.className = "btn secondary";
  const theme = light => {
    document.documentElement.classList.toggle("light", light);
    toggle.textContent = light ? "🌙" : "☀️";
    toggle.title = light ? "Dark mode" : "Light mode";
    try { localStorage.setItem("sotp_theme", light ? "light" : "dark"); } catch(e) {}
  };
  toggle.onclick = () => theme(!document.documentElement.classList.contains("light"));
  q(".header-right").prepend(toggle);
  let saved; try { saved = localStorage.getItem("sotp_theme"); } catch(e) {}
  theme(saved === "light");

  const make = (before, html) => {
    const box = document.createElement("div");
    box.className = "filters";
    box.innerHTML = html;
    before.before(box);
    return box;
  };
  const table = q("#playersTable"), list = q("#availableList");
  const bar = make(q("#playersPage .tablewrap"),
    '<input type="search" placeholder="Search player or rank"><select><option value="">All status</option><option>AVAILABLE</option><option>SOLD</option><option>UNSOLD</option></select><select></select>');
  const small = make(list, '<input type="search" placeholder="Search player or rank">');
  const [search, status, team] = bar.children;

  function filter(){
    const names = ["", ...db.teams.map(t => t.name)];
    if(team.options.length !== names.length || names.some((n, i) => team.options[i].value !== n)){
      const keep = team.value;
      team.replaceChildren(...names.map(n => new Option(n || "All teams", n)));
      team.value = names.includes(keep) ? keep : "";
    }
    const s = search.value.trim().toLowerCase();
    [...table.rows].forEach(r => {
      const text = (r.cells[0].textContent + " " + r.cells[2].textContent).toLowerCase();
      const ok = text.includes(s)
        && (!status.value || r.cells[4].textContent.trim() === status.value)
        && (!team.value || r.cells[5].textContent.includes(team.value));
      r.style.display = ok ? "" : "none";
    });
    const a = small.firstChild.value.trim().toLowerCase();
    list.querySelectorAll(".item").forEach(el => {
      el.style.display = el.textContent.toLowerCase().includes(a) ? "" : "none";
    });
  }
  bar.addEventListener("input", filter);
  small.addEventListener("input", filter);
  const watch = new MutationObserver(filter);
  watch.observe(table, {childList:true});
  watch.observe(list, {childList:true});
  filter();
})();

/* big popup for the latest bid */
(function(){
  const css = document.createElement("style");
  css.textContent = `
#bidPop{position:fixed;top:50%;left:50%;z-index:100;width:min(92vw,640px);padding:28px 18px;text-align:center;pointer-events:none;border:3px solid #22e4ff;border-radius:16px;background:rgba(10,8,26,.96);color:#fff;box-shadow:0 0 60px rgba(34,228,255,.6);opacity:0;visibility:hidden;transform:translate(-50%,-50%) scale(.7);transition:.25s}
#bidPop.show{opacity:1;visibility:visible;transform:translate(-50%,-50%) scale(1)}
#bidPop small{display:block;letter-spacing:4px;color:#22e4ff;font-size:14px}
#bidPop img{width:90px;height:90px;object-fit:contain;margin-top:10px}
#bidPop b{display:block;font-size:clamp(30px,8vw,56px);margin:8px 0;overflow-wrap:anywhere}
#bidPop strong{display:block;font-size:clamp(40px,12vw,84px);color:#c6ff3d}`;
  document.head.appendChild(css);
  const pop = document.createElement("div");
  pop.id = "bidPop";
  pop.setAttribute("role", "status");
  document.body.appendChild(pop);
  let last = null, timer;
  setInterval(() => {
    if(!session.role){ last = null; pop.classList.remove("show"); return; }
    const p = current(), t = p && teamBy(p.bidTeam);
    const key = t ? p.id + "|" + t.id + "|" + p.bid : "";
    if(last === null){ last = key; return; }
    if(key === last) return;
    last = key;
    if(!t){ pop.classList.remove("show"); return; }
    pop.innerHTML = "<small>LATEST BID</small>";
    const img = new Image();
    img.src = t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"") + ".png";
    img.alt = "";
    img.onerror = () => img.remove();
    const name = document.createElement("b"), amount = document.createElement("strong");
    name.textContent = t.name;
    amount.textContent = "৳" + p.bid.toLocaleString("en-IN");
    pop.append(img, name, amount);
    pop.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => pop.classList.remove("show"), 3000);
  }, 250);
})();

/* auction countdown timer */
(function(){
  const css = document.createElement("style");
  css.textContent = `
#timerBox{position:fixed;right:12px;bottom:12px;z-index:50;width:170px;display:none;flex-wrap:wrap;justify-content:center;gap:6px;padding:10px;border:2px solid var(--cyan);border-radius:12px;background:var(--panel)}
#timerBox .btn{padding:7px 9px;font-size:10px;min-height:0}
@media(max-width:600px){#timerBox{width:140px;right:8px;bottom:8px}#timerText{font-size:30px!important}}
#timerText{width:100%;font-size:38px;font-weight:700;color:var(--cyan);text-align:center}
#timerText.low{color:var(--red)}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "timerBox";
  box.innerHTML = '<span id="timerText" role="timer"></span><button class="btn green">START</button><button class="btn secondary">PAUSE</button><button class="btn secondary">RESET</button><button class="btn secondary"></button>';
  document.body.appendChild(box);
  const text = $("timerText"), [start, pause, reset, power] = box.querySelectorAll("button");

  const set = document.createElement("div");
  set.innerHTML = '<div class="field"><label>COUNTDOWN TIMER (SECONDS)</label><input id="timerSecs" type="number" min="5" max="600"></div><button class="btn">SAVE TIMER</button><hr style="border-color:var(--line);margin:20px 0">';
  document.querySelector("#settingsPage .card .head").after(set);
  const input = $("timerSecs");
  const secs = () => db.timerSecs || 30;

  let offset = 0, watching = false;
  const now = () => Date.now() + offset;
  const mine = () => { const p = current(); return p && db.timer && db.timer.player === p.id ? db.timer : null; };
  const left = () => { const t = mine(); return !t ? secs() * 1000 : t.end ? Math.max(0, t.end - now()) : t.left; };
  const admin = () => session.role === "admin";
  const run = ms => { db.timer = {player: current().id, end: now() + ms}; persist(); };

  set.querySelector("button").onclick = () => {
    const n = Math.round(Number(input.value));
    if(!admin() || n < 5 || n > 600) return msg("Enter 5 to 600 seconds");
    db.timerSecs = n; delete db.timer; persist(); msg("Timer saved: " + n + " seconds");
  };
  start.onclick = () => {
    if(!admin()) return;
    if(!current()) return msg("Select a player first");
    run(left() || secs() * 1000);
  };
  pause.onclick = () => {
    const t = mine();
    if(!admin() || !t || !t.end) return;
    db.timer = {player: t.player, left: left()}; persist();
  };
  reset.onclick = () => { if(admin()){ delete db.timer; persist(); } };

  power.onclick = () => {
    if(!admin()) return;
    db.timerOn = !db.timerOn; delete db.timer; persist();
  };

  let lastBid = "", shown = null;
  setInterval(() => {
    if(!watching && window.firebase && firebase.apps.length){
      watching = true;
      firebase.database().ref(".info/serverTimeOffset").on("value", s => offset = s.val() || 0);
    }
    if(!session.role){ lastBid = ""; shown = null; box.style.display = "none"; return; }
    box.style.display = "flex";
    const on = !!db.timerOn;
    [start, pause, reset].forEach(b => b.style.display = admin() && on ? "" : "none");
    power.style.display = admin() ? "" : "none";
    power.textContent = on ? "TURN OFF" : "TURN ON";
    if(shown !== secs()){ shown = secs(); input.value = shown; }
    const p = current();
    const key = p && p.bidTeam ? p.id + "|" + p.bidTeam + "|" + p.bid : "";
    // a new bid restarts a running timer
    if(admin() && key && key !== lastBid && lastBid.split("|")[0] !== "" && mine() && mine().end) run(secs() * 1000);
    lastBid = p ? key || p.id + "||" : "";
    const s = Math.ceil(left() / 1000);
    text.textContent = p && s === 0 ? "TIME UP" : String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    text.classList.toggle("low", on && !!p && s <= 10);
    if(!on) text.textContent = "🔒 OFF";
  }, 200);
})();

/* duplicate player check + team dashboard */
(function(){
  const norm = s => s.toLowerCase().replace(/\s+/g, " ").trim();
  const add = addPlayer;
  addPlayer = function(){
    const name = norm($("pName").value);
    if(name && db.players.some(p => norm(p.name) === name)) return msg("Duplicate: this player is already registered");
    add();
  };

  const css = document.createElement("style");
  css.textContent = `
#dupWarn{color:var(--red);font-weight:700;margin-bottom:10px}
#dashStats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:14px 0}
#dashHead{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
#dashHead img{width:70px;height:70px;object-fit:contain}`;
  document.head.appendChild(css);

  const warn = document.createElement("div");
  warn.id = "dupWarn";
  document.querySelector("#playersPage .tablewrap").before(warn);

  const tab = document.createElement("button");
  tab.className = "tab";
  tab.dataset.page = "dashPage";
  tab.textContent = "TEAM DASHBOARD";
  $("tabs").appendChild(tab);
  const page = document.createElement("section");
  page.id = "dashPage";
  page.className = "page";
  page.innerHTML = '<div class="card"><div class="field"><label>TEAM</label><select id="dashTeam"></select></div><div id="dashBody"></div></div>';
  $("historyPage").after(page);
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === tab));
    document.querySelectorAll(".page").forEach(x => x.classList.toggle("active", x === page));
  });

  const select = $("dashTeam");
  let drawn = "";
  const money = n => "৳" + Number(n).toLocaleString("en-IN");
  const stat = (label, value) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;

  function update(){
    if(!session.role){ drawn = ""; return; }
    const count = {};
    db.players.forEach(p => count[norm(p.name)] = (count[norm(p.name)] || 0) + 1);
    const dups = [...new Set(db.players.filter(p => count[norm(p.name)] > 1).map(p => p.name))];
    const warning = dups.length ? "Duplicate players: " + dups.join(", ") : "";
    if(warn.textContent !== warning) warn.textContent = warning;

    const owner = session.role === "owner";
    select.parentNode.style.display = owner ? "none" : "";
    const ids = db.teams.map(t => String(t.id) + t.name).join();
    if(select.dataset.ids !== ids){
      const keep = select.value;
      select.replaceChildren(...db.teams.map(t => new Option(t.name, t.id)));
      if(db.teams.some(t => String(t.id) === keep)) select.value = keep;
      select.dataset.ids = ids;
    }
    const t = teamBy(owner ? session.team : Number(select.value));
    if(!t) return;
    const squad = t.players.map(id => db.players.find(p => p.id === id)).filter(Boolean);
    const key = JSON.stringify([t, squad, minP(), maxP()]);
    if(key === drawn) return;
    drawn = key;
    const left = t.budget - t.spent;
    const maxBid = squad.length >= maxP() ? 0 : Math.max(0, left - Math.max(0, minP() - 1 - squad.length) * basePrice());
    const logo = t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"") + ".png";
    $("dashBody").innerHTML =
      `<div id="dashHead"><img src="${esc(logo)}" alt="" onerror="this.remove()"><div><h2 style="margin:0">${esc(t.name)}</h2><span class="muted">Captain: ${esc(t.owner)}</span></div></div>` +
      `<div id="dashStats">${stat("BUDGET LEFT", money(left))}${stat("SPENT", money(t.spent))}${stat("PLAYERS", squad.length + " / " + maxP())}${stat("STILL NEEDED", Math.max(0, minP() - squad.length))}${stat("MAX BID", money(maxBid))}</div>` +
      `<div class="list">${squad.map((p, i) => `<div class="item"><strong>${i + 1}. ${esc(p.name)} (Rank ${esc(p.pos)})</strong><span class="tag">${money(p.bid)}</span></div>`).join("") || '<div class="empty">No players yet.</div>'}</div>`;
  }
  select.addEventListener("change", update);
  setInterval(update, 500);
})();

/* SOLD stamp + team logo wall */
(function(){
  const css = document.createElement("style");
  css.textContent = `
#soldPop{position:fixed;inset:0;z-index:110;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;background:rgba(5,4,14,.88);color:#fff;pointer-events:none}
#soldPop.show{display:flex}
#soldPop .stamp{font-size:clamp(70px,22vw,200px);font-weight:900;letter-spacing:6px;line-height:1;color:#ff3d5f;border:10px double #ff3d5f;border-radius:18px;padding:6px 28px;transform:rotate(-12deg);animation:stamp .45s cubic-bezier(.2,1.4,.4,1);text-shadow:0 0 30px rgba(255,61,95,.6)}
@keyframes stamp{from{opacity:0;transform:rotate(-30deg) scale(3)}}
#soldPop b{font-size:clamp(24px,6vw,48px);margin-top:30px}
#soldPop span{font-size:clamp(18px,4vw,30px);color:#c6ff3d;margin-top:8px}
#logoWall{overflow:hidden;margin:14px 0}
#logoTrack{display:flex;width:max-content;animation:slide 20s linear infinite}
#logoTrack:hover{animation-play-state:paused}
@keyframes slide{to{transform:translateX(-50%)}}
#logoWall #logoTrack>div{flex:none;width:150px;margin-right:10px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:10px 4px;border:1px solid var(--line);border-radius:10px;background:var(--panel);font-size:11px;font-weight:700}
#logoWall img,#logoWall i{width:64px;height:64px;max-width:100%;object-fit:contain}
#logoWall i{display:grid;place-items:center;font-style:normal;font-size:22px;color:var(--cyan)}
@media(max-width:600px){#logoWall #logoTrack>div{width:110px}#logoWall img,#logoWall i{width:48px;height:48px}}`;
  document.head.appendChild(css);

  const pop = document.createElement("div");
  pop.id = "soldPop";
  pop.setAttribute("role", "status");
  document.body.appendChild(pop);
  const wall = document.createElement("div");
  wall.id = "logoWall";
  document.querySelector("#appView .stats").before(wall);

  let known = null, drawn = "", timer;
  setInterval(() => {
    if(!session.role){ known = null; pop.classList.remove("show"); return; }

    const key = db.teams.map(t => t.name + (t.logo || "")).join();
    if(key !== drawn){
      drawn = key;
      const track = document.createElement("div");
      track.id = "logoTrack";
      // the list is repeated so the slide loops without a gap
      track.append(...[...db.teams, ...db.teams, ...db.teams, ...db.teams].map(t => {
        const card = document.createElement("div"), img = new Image(), name = document.createElement("span");
        img.src = t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"") + ".png";
        img.alt = "";
        img.onerror = () => {
          const initials = document.createElement("i");
          initials.textContent = t.name.split(" ").map(w => w[0]).join("").slice(0, 3);
          img.replaceWith(initials);
        };
        name.textContent = t.name;
        card.append(img, name);
        return card;
      }));
      wall.replaceChildren(track);
    }

    const sold = db.players.filter(p => p.status === "sold");
    const fresh = known ? sold.filter(p => !known.has(p.id)) : [];
    known = new Set(sold.map(p => p.id));
    if(fresh.length !== 1) return;
    const p = fresh[0], t = teamBy(p.team);
    if(!t) return;
    pop.innerHTML = '<div class="stamp">SOLD</div><b></b><span></span>';
    pop.querySelector("b").textContent = p.name;
    pop.querySelector("span").textContent = t.name + " • ৳" + p.bid.toLocaleString("en-IN");
    $("bidPop").classList.remove("show");
    pop.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => pop.classList.remove("show"), 3500);
  }, 250);
})();

/* squad size setting */
(function(){
  const set = document.createElement("div");
  set.innerHTML = '<div class="formgrid"><div class="field"><label>MINIMUM PLAYERS</label><input id="minPlayers" type="number" min="1" max="30"></div><div class="field"><label>MAXIMUM PLAYERS</label><input id="maxPlayers" type="number" min="1" max="30"></div></div><button class="btn">SAVE SQUAD SIZE</button><hr style="border-color:var(--line);margin:20px 0">';
  document.querySelector("#settingsPage .card .head").after(set);
  const min = $("minPlayers"), max = $("maxPlayers");
  set.querySelector("button").onclick = () => {
    const a = Number(min.value), b = Number(max.value);
    if(session.role !== "admin") return;
    if(!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a || b > 30) return msg("Enter 1 to 30, and minimum cannot exceed maximum");
    db.minPlayers = a; db.maxPlayers = b; persist(); render(); msg("Squad size saved");
  };
  let shown = "";
  setInterval(() => {
    if(!session.role){ shown = ""; return; }
    const key = minP() + "-" + maxP();
    if(key !== shown){ shown = key; min.value = minP(); max.value = maxP(); render(); }
  }, 500);
})();

/* change my password */
(function(){
  const open = document.createElement("button");
  open.className = "btn secondary";
  open.id = "passOpen";
  open.textContent = "PASSWORD";
  open.style.display = "none";
  $("logoutBtn").before(open);

  const box = document.createElement("div");
  box.className = "card";
  box.style.cssText = "display:none;position:fixed;top:80px;right:10px;z-index:120;width:min(300px,92vw)";
  box.innerHTML = '<div class="field"><label>CURRENT PASSWORD</label><input type="password" autocomplete="current-password"></div><div class="field"><label>NEW PASSWORD (AT LEAST 6 CHARACTERS)</label><input type="password" autocomplete="new-password"></div><div class="field"><label>NEW PASSWORD AGAIN</label><input type="password" autocomplete="new-password"></div><button class="btn">CHANGE</button> <button class="btn ghost">CLOSE</button>';
  document.body.appendChild(box);
  const [now, next, again] = box.querySelectorAll("input"), [save, close] = box.querySelectorAll("button");
  const hide = () => { box.style.display = "none"; now.value = next.value = again.value = ""; };
  open.onclick = () => { box.style.display === "none" ? box.style.display = "block" : hide(); };
  close.onclick = hide;

  save.onclick = async () => {
    const user = firebase.auth().currentUser;
    if(!user) return msg("Log in again first");
    if(next.value.length < 6) return msg("New password needs at least 6 characters");
    if(next.value !== again.value) return msg("New passwords do not match");
    try {
      await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, now.value));
    } catch(e) { return msg("Current password is incorrect"); }
    try { await user.updatePassword(next.value); }
    catch(e) { return msg("Could not change password: " + (e.code || e.message)); }
    hide(); msg("Password changed");
  };

  setInterval(() => {
    const show = session.role === "admin" && !!window.liveMode;
    open.style.display = show ? "" : "none";
    if(!show) hide();
  }, 500);
})();

/* base price and bid amounts */
(function(){
  const set = document.createElement("div");
  set.innerHTML = '<div class="field"><label>BASE PRICE</label><input id="setBase" type="number" min="1"></div><div class="field"><label>BID BUTTONS (SEPARATE WITH COMMAS)</label><input id="setSteps" placeholder="200, 500, 1000, 5000"></div><p class="notice">Up to 8 buttons. Amounts of 5000 or more open once the current bid reaches them.</p><button class="btn">SAVE PRICES</button><hr style="border-color:var(--line);margin:20px 0">';
  document.querySelector("#settingsPage .card .head").after(set);
  const baseInput = $("setBase"), stepInput = $("setSteps");
  set.querySelector("button").onclick = () => {
    if(session.role !== "admin") return;
    const base = Number(baseInput.value);
    const list = [...new Set(stepInput.value.split(/[,\s]+/).filter(Boolean).map(Number))].sort((x, y) => x - y);
    if(![base, ...list].every(n => Number.isInteger(n) && n > 0) || !list.length || list.length > 8) return msg("Enter 1 to 8 whole amounts, like 200, 500, 1000");
    if(base * minP() > 100000) return msg("Base price is too high for the minimum squad");
    if(current() && current().bidTeam) return msg("Finish the current player first");
    db.basePrice = base; db.steps = list;
    db.players.forEach(p => { if(p.status !== "sold"){ p.base = base; p.bid = base; p.bidTeam = null; } });
    persist(); render(); msg("Prices saved");
  };
  let shown = "";
  setInterval(() => {
    if(!session.role){ shown = ""; return; }
    const key = [basePrice(), ...steps()].join();
    if(key !== shown){
      shown = key;
      baseInput.value = basePrice(); stepInput.value = steps().join(", ");
      $("pPrice").value = $("bidIncrement").value = basePrice();
      render();
    }
  }, 500);
})();

/* team poster maker */
(function(){
  const open = document.createElement("button");
  open.className = "btn green";
  open.id = "posterOpen";
  open.textContent = "MAKE TEAM POSTER";
  $("dashBody").after(open);

  const box = document.createElement("div");
  box.id = "posterBox";
  box.style.cssText = "display:none;position:fixed;inset:0;z-index:130;overflow:auto;background:rgba(3,3,8,.96);padding:14px";
  const range = (id, label, min, max) => `<div class="field"><label>${label}</label><input id="${id}" type="range" min="${min}" max="${max}"></div>`;
  box.innerHTML = '<div style="max-width:520px;margin:auto"><canvas id="posterCanvas" style="width:100%;border-radius:8px"></canvas>' +
    '<div class="field"><label>STYLE</label><select id="posterStyle"><option value="hex">Hexagon (team logo in the middle)</option><option value="line">Line-up (stadium)</option><option value="gold">Black and gold cards</option></select></div><div class="field"><label>TITLE</label><input id="posterTitle" value="SOTP BID 2K26"></div><div class="field"><label>SUBTITLE</label><input id="posterSub" value="SEASON 4"></div><div class="field"><label>SLOGAN</label><input id="posterSlogan" value="ONE TEAM, ONE DREAM!"></div>' +
    '<div class="field"><label>EDIT PLAYER PHOTO</label><select id="posterWho"></select></div><div class="field"><label>CHOOSE A NEW PHOTO</label><input id="posterFile" type="file" accept="image/*"></div>' +
    range("posterZoom", "ZOOM", 100, 300) + range("posterX", "MOVE LEFT / RIGHT", -100, 100) + range("posterY", "MOVE UP / DOWN", -100, 100) + range("posterLight", "BRIGHTNESS", 50, 160) +
    '<button class="btn green">DOWNLOAD PNG</button> <button class="btn secondary">CLOSE</button></div>';
  document.body.appendChild(box);
  const canvas = $("posterCanvas"), who = $("posterWho"), [save, close] = box.querySelectorAll("button");
  const sliders = {zoom: $("posterZoom"), x: $("posterX"), y: $("posterY"), light: $("posterLight")};
  const edits = {};
  let team = null, squad = [], logo = null;

  const load = src => new Promise(done => {
    if(!src) return done(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
  const edit = id => edits[id] || (edits[id] = {zoom: 100, x: 0, y: 0, light: 100, img: null});

  function draw(){
    const g = canvas.getContext("2d");
    if(!g || !team) return;
    if($("posterStyle").value === "hex") return hex(g);
    if($("posterStyle").value === "line") return lineUp(g);
    const W = 1080, cols = 3, cw = 320, ch = 420, gap = 30, top = 560;
    const rows = Math.max(1, Math.ceil(squad.length / cols));
    canvas.width = W;
    canvas.height = top + rows * (ch + gap) + 170;
    const H = canvas.height;
    const bg = g.createRadialGradient(W / 2, 380, 50, W / 2, 500, H * .75);
    bg.addColorStop(0, "#4a3612"); bg.addColorStop(.45, "#17110a"); bg.addColorStop(1, "#050403");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for(let i = 0; i < 260; i++){
      g.fillStyle = "rgba(255,200,90," + (.08 + (i % 7) / 18) + ")";
      g.beginPath(); g.arc((i * 397) % W, (i * 631) % H, 1 + i % 3, 0, 7); g.fill();
    }
    const gold = g.createLinearGradient(0, 0, W, 0);
    gold.addColorStop(0, "#8a6424"); gold.addColorStop(.5, "#ffe29a"); gold.addColorStop(1, "#8a6424");
    g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(18, 18, W - 36, H - 36);
    const text = (s, y, size, color, x = W / 2, max = 1000) => {
      g.fillStyle = color; g.textAlign = "center";
      g.font = "bold " + size + "px 'Chakra Petch', Arial, sans-serif";
      g.fillText(s, x, y, max);
    };
    text($("posterTitle").value, 130, 100, gold);
    text($("posterSub").value, 190, 38, "#f5e6c4");
    text("eFOOTBALL TOURNAMENT", 235, 26, "#d9d2c3");
    if(logo){
      const k = Math.min(240 / logo.width, 240 / logo.height);
      g.drawImage(logo, W / 2 - logo.width * k / 2, 265 + (240 - logo.height * k) / 2, logo.width * k, logo.height * k);
    }
    text(team.name, 545, 52, gold);
    squad.forEach((p, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, squad.length - row * cols);
      const x = (W - inRow * cw - (inRow - 1) * gap) / 2 + (i % cols) * (cw + gap);
      const y = top + 20 + row * (ch + gap), e = edit(p.id), img = e.img;
      g.save();
      g.beginPath(); g.rect(x, y, cw, ch); g.clip();
      g.fillStyle = "#1d160c"; g.fillRect(x, y, cw, ch);
      if(img){
        const k = Math.max(cw / img.width, ch / img.height) * e.zoom / 100;
        const w = img.width * k, h = img.height * k;
        g.filter = "brightness(" + e.light + "%)";
        g.drawImage(img, x + (cw - w) / 2 + e.x / 100 * cw / 2, y + (ch - h) / 2 + e.y / 100 * ch / 2, w, h);
        g.filter = "none";
      } else text(p.name.slice(0, 1).toUpperCase(), y + 220, 150, "#6d5426", x + cw / 2);
      const shade = g.createLinearGradient(0, y + ch - 160, 0, y + ch);
      shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "#000");
      g.fillStyle = shade; g.fillRect(x, y + ch - 160, cw, 160);
      g.restore();
      g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(x, y, cw, ch);
      g.fillStyle = "#0b0805"; g.fillRect(x + 12, y + ch - 92, cw - 24, 80); g.strokeRect(x + 12, y + ch - 92, cw - 24, 80);
      text("NAME:", y + ch - 66, 18, "#d9d2c3", x + cw / 2);
      text(p.name.toUpperCase(), y + ch - 26, 38, gold, x + cw / 2, cw - 44);
    });
    text($("posterSlogan").value, H - 90, 58, gold);
    text("WE PLAY. WE WIN. " + team.name, H - 46, 24, "#d9d2c3");
  }

  function hex(g){
    const W = 1080, H = 1350, r = 132, dx = r * Math.sqrt(3) + 14;
    canvas.width = W; canvas.height = H;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#071b2e"); bg.addColorStop(1, "#1b0b33");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const text = (s, x, y, size, color, max) => {
      g.fillStyle = color; g.textAlign = "center";
      g.font = "bold " + size + "px 'Chakra Petch', Arial, sans-serif";
      g.fillText(s, x, y, max);
    };
    text($("posterTitle").value, W / 2, 75, 62, "#ffffff", 1000);
    text(team.name, W / 2, 135, 48, "#22e4ff", 1000);
    text($("posterSub").value, W / 2, 172, 24, "#a59dc8", 1000);
    const slots = [];
    [3, 2, 3, 2, 3].forEach((n, row) => {
      for(let i = 0; i < n; i++) slots.push([W / 2 + (i - (n - 1) / 2) * dx, 330 + row * (r * 1.5 + 14)]);
    });
    const middle = slots.splice(6, 1)[0];
    // fill the cells around the logo first
    slots.sort((a, b) => Math.hypot(a[0] - middle[0], a[1] - middle[1]) - Math.hypot(b[0] - middle[0], b[1] - middle[1]) || a[1] - b[1] || a[0] - b[0]);
    const path = (x, y) => {
      g.beginPath();
      for(let i = 0; i < 6; i++){
        const a = Math.PI / 3 * i - Math.PI / 2;
        g[i ? "lineTo" : "moveTo"](x + r * Math.cos(a), y + r * Math.sin(a));
      }
      g.closePath();
    };
    const cell = (x, y, fill, stroke) => {
      path(x, y); g.fillStyle = fill; g.fill();
      g.strokeStyle = stroke; g.lineWidth = 5; g.stroke();
    };
    slots.forEach(([x, y], i) => {
      const p = squad[i];
      cell(x, y, "#111a33", p ? "#22e4ff" : "#2a3355");
      if(!p) return;
      const e = edit(p.id), img = e.img, w0 = r * Math.sqrt(3), h0 = r * 2;
      g.save(); path(x, y); g.clip();
      if(img){
        const k = Math.max(w0 / img.width, h0 / img.height) * e.zoom / 100;
        g.filter = "brightness(" + e.light + "%)";
        g.drawImage(img, x - img.width * k / 2 + e.x / 100 * w0 / 2, y - img.height * k / 2 + e.y / 100 * h0 / 2, img.width * k, img.height * k);
        g.filter = "none";
      } else text(p.name.slice(0, 1).toUpperCase(), x, y + 25, 90, "#3d5a80");
      g.fillStyle = "rgba(5,8,20,.85)"; g.fillRect(x - r, y + 48, r * 2, 46);
      text(p.name.toUpperCase(), x, y + 80, 27, "#ffffff", 190);
      g.restore();
      path(x, y); g.strokeStyle = "#22e4ff"; g.lineWidth = 5; g.stroke();
    });
    cell(middle[0], middle[1], "#0a0f22", "#ffc83d");
    if(logo){
      const k = Math.min(190 / logo.width, 190 / logo.height);
      g.drawImage(logo, middle[0] - logo.width * k / 2, middle[1] - logo.height * k / 2, logo.width * k, logo.height * k);
    } else text(team.name, middle[0], middle[1] + 10, 30, "#ffc83d", 200);
    text($("posterSlogan").value, W / 2, H - 14, 28, "#ffc83d", 1000);
  }

  function lineUp(g){
    const W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#040814"); bg.addColorStop(.55, "#0d2450"); bg.addColorStop(1, "#04110c");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    [80, 300, 780, 1000].forEach(x => {
      const light = g.createRadialGradient(x, 330, 4, x, 330, 260);
      light.addColorStop(0, "rgba(220,240,255,.75)"); light.addColorStop(.12, "rgba(120,190,255,.25)"); light.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = light; g.fillRect(x - 260, 70, 520, 520);
    });
    const text = (s, x, y, size, color, max) => {
      g.fillStyle = color; g.textAlign = "center";
      g.font = "bold " + size + "px 'Chakra Petch', Arial, sans-serif";
      g.fillText(s, x, y, max);
    };
    text($("posterTitle").value, W / 2, 70, 58, "#ffffff", 1000);
    text($("posterSub").value, W / 2, 108, 26, "#9fc4ff", 1000);
    if(logo){
      const k = Math.min(180 / logo.width, 180 / logo.height);
      g.drawImage(logo, W / 2 - logo.width * k / 2, 125, logo.width * k, logo.height * k);
    }
    text(team.name, W / 2, 365, 64, "#ffc83d", 1000);
    const rows = Math.max(1, Math.ceil(squad.length / 4)), per = Math.ceil(squad.length / rows);
    const rowH = Math.min(520, 860 / rows);
    for(let row = 0; row < rows; row++){
      const list = squad.slice(row * per, (row + 1) * per), w = 1040 / Math.max(list.length, 1);
      const base = 400 + (row + 1) * rowH - 50;
      list.forEach((p, i) => {
        const x = 20 + w * (i + .5), e = edit(p.id), img = e.img, boxH = rowH - 60;
        if(img){
          const k = Math.min(w * 1.15 / img.width, boxH / img.height) * e.zoom / 100;
          g.filter = "brightness(" + e.light + "%)";
          g.drawImage(img, x - img.width * k / 2 + e.x / 100 * w / 2, base - img.height * k + e.y / 100 * boxH / 2, img.width * k, img.height * k);
          g.filter = "none";
        } else text(p.name.slice(0, 1).toUpperCase(), x, base - boxH / 3, Math.min(150, boxH * .6), "#2f4d85", w);
        g.fillStyle = "rgba(3,7,18,.92)"; g.fillRect(x - w / 2 + 6, base, w - 12, 44);
        g.fillStyle = "#ffc83d"; g.fillRect(x - w / 2 + 6, base, w - 12, 4);
        text(p.name.toUpperCase(), x, base + 33, 28, "#ffffff", w - 24);
      });
    }
    text($("posterSlogan").value, W / 2, H - 30, 46, "#ffc83d", 1000);
  }

  const sync = () => { const e = edit(Number(who.value)); for(const k in sliders) sliders[k].value = e[k]; };
  open.onclick = async () => {
    team = teamBy(session.role === "owner" ? session.team : Number($("dashTeam").value));
    if(!team) return;
    squad = team.players.map(id => db.players.find(p => p.id === id)).filter(Boolean);
    if(!squad.length) return msg("This team has no players yet");
    who.replaceChildren(...squad.map(p => new Option(p.name, p.id)));
    sync();
    box.style.display = "block";
    draw();
    logo = await load(team.logo || team.name.toLowerCase().replace(/[^a-z0-9]/g,"") + ".png");
    await Promise.all(squad.map(async p => { const e = edit(p.id); if(!e.img) e.img = await load(p.photo); }));
    draw();
  };
  who.onchange = sync;
  for(const k in sliders) sliders[k].oninput = () => { edit(Number(who.value))[k] = Number(sliders[k].value); draw(); };
  ["posterStyle", "posterTitle", "posterSub", "posterSlogan"].forEach(id => $(id).oninput = draw);
  $("posterFile").onchange = ev => {
    const file = ev.target.files[0];
    if(!file) return;
    const id = Number(who.value), reader = new FileReader();
    reader.onload = async () => { edit(id).img = await load(reader.result); draw(); };
    reader.readAsDataURL(file);
    ev.target.value = "";
  };
  save.onclick = () => {
    try {
      canvas.toBlob(blob => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = team.name.replace(/\s+/g, "-") + "-poster.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
    } catch(e) { msg("Could not download. Upload the photos instead of using web links."); }
  };
  close.onclick = () => box.style.display = "none";
})();

/* player user ID + device */
(function(){
  const css = document.createElement("style");
  css.textContent = "#idPage input[type=text],#idPage input[type=search],#idPage textarea{width:100%;min-width:110px;padding:9px;border-radius:6px;border:1px solid var(--line);background:var(--panel);color:var(--txt);font:inherit}#activeExtra{margin-top:10px;font-weight:700;color:var(--cyan)}";
  document.head.appendChild(css);
  const tab = document.createElement("button");
  tab.className = "tab"; tab.dataset.page = "idPage"; tab.textContent = "ID & DEVICE";
  $("tabs").appendChild(tab);
  const page = document.createElement("section");
  page.id = "idPage"; page.className = "page";
  page.innerHTML = '<div class="card"><div class="filters"><input type="search" id="idSearch" placeholder="Search player"><select id="idTeam"></select></div><div class="tablewrap"><table><thead><tr><th>PLAYER</th><th>TEAM</th><th>USER ID</th><th>DEVICE</th><th></th></tr></thead><tbody id="idRows"></tbody></table></div></div>' +
    '<div class="card" id="idBulk"><div class="field"><label>PASTE THE LIST: NAME, USER ID, DEVICE (ONE PLAYER PER LINE)</label><textarea id="idText" rows="6"></textarea></div><button class="btn">SAVE LIST</button></div>';
  $("historyPage").after(page);
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === tab));
    document.querySelectorAll(".page").forEach(x => x.classList.toggle("active", x === page));
    draw(true);
  });
  const extra = document.createElement("div");
  extra.id = "activeExtra";
  $("activeMeta").after(extra);

  let online = null, watching = false, drawn = "";
  const editing = new Set(), drafts = {};
  const warn = document.createElement("p");
  warn.style.cssText = "color:var(--red);font-weight:700";
  page.firstElementChild.prepend(warn);
  const blocked = "Firebase is blocking ID and device. Publish the new firebase-rules.txt in Realtime Database > Rules, then log in as admin.";
  const info = id => (online || db.info || {})["p" + id] || {uid: "", device: ""};
  const admin = () => session.role === "admin";
  const allowed = p => admin() || !!window.sotpCan?.("ids") || (session.role === "owner" && p.team === session.team && !window.sotpLocked);

  async function store(p, uid, device){
    const value = {uid: uid.trim().slice(0, 40), device: device.trim().slice(0, 60)};
    if(window.liveMode){
      await firebase.database().ref("info/p" + p.id).set(value);
    } else {
      if(!allowed(p)) throw new Error("offline");
      db.info = Object.assign({}, db.info, {["p" + p.id]: value}); persist();
    }
  }

  function draw(force){
    if(!session.role) return;
    $("idBulk").style.display = admin() ? "" : "none";
    const q = $("idSearch").value.trim().toLowerCase();
    const pick = $("idTeam"), names = ["All teams", ...db.teams.map(t => t.name)];
    if([...pick.options].map(o => o.text).join() !== names.join()){
      const keep = pick.value;
      pick.replaceChildren(new Option("All teams", ""), ...db.teams.map(t => new Option(t.name, t.id)));
      pick.value = db.teams.some(t => String(t.id) === keep) ? keep : "";
    }
    const list = db.players.filter(p => p.name.toLowerCase().includes(q) && (!pick.value || String(p.team) === pick.value));
    const key = JSON.stringify([window.sotpLocked, window.sotpCan?.("ids"), session.role, session.team, q, pick.value, [...editing], list.map(p => [p.id, p.name, p.team, info(p.id)])]);
    if(!force && (key === drawn || $("idRows").contains(document.activeElement))) return;
    drawn = key;
    $("idRows").replaceChildren(...list.map(p => {
      const row = document.createElement("tr"), value = info(p.id), can = allowed(p);
      // saved rows stay locked until UPDATE is clicked
      const edit = can && (editing.has(p.id) || !(value.uid || value.device));
      const cell = child => { const td = document.createElement("td"); td.append(child); row.append(td); };
      const field = text => {
        if(!edit) return text || "—";
        const input = document.createElement("input");
        input.type = "text";
        const id = p.id + "|" + (row.cells.length === 2 ? "uid" : "device");
        input.value = drafts[id] ?? text;
        input.maxLength = row.cells.length === 2 ? 40 : 60;
        input.oninput = () => drafts[id] = input.value;
        return input;
      };
      const uid = field(value.uid), device = field(value.device);
      cell(p.name); cell(teamBy(p.team)?.name || "—"); cell(uid); cell(device);
      const button = document.createElement("button");
      button.className = "btn " + (edit ? "green" : "secondary"); button.textContent = edit ? "SAVE" : "UPDATE";
      button.onclick = async () => {
        if(!edit){ editing.add(p.id); return draw(true); }
        try { await store(p, uid.value, device.value); editing.delete(p.id); delete drafts[p.id + "|uid"]; delete drafts[p.id + "|device"]; warn.textContent = ""; msg("Saved: " + p.name); draw(true); }
        catch(e) {
          console.error(e);
          if(/permission/i.test(e.code || e.message)) warn.textContent = blocked;
          msg("Could not save: " + (e.code || e.message));
        }
      };
      cell(can ? button : "");
      return row;
    }));
  }
  $("idSearch").oninput = () => draw(true);
  $("idTeam").onchange = () => draw(true);
  page.querySelector("#idBulk button").onclick = async () => {
    if(!admin()) return;
    const failed = [];
    let saved = 0;
    for(const line of $("idText").value.split("\n").filter(l => l.trim())){
      const [name, uid = "", device = ""] = line.split(line.includes("\t") ? "\t" : ",").map(x => x.trim());
      const p = db.players.find(x => x.name.toLowerCase() === name.toLowerCase());
      if(!p){ failed.push(line); continue; }
      try { await store(p, uid, device); saved++; } catch(e) { failed.push(line); }
    }
    $("idText").value = failed.join("\n");
    msg(saved + " saved" + (failed.length ? ", " + failed.length + " not saved (left in the box)" : ""));
    draw(true);
  };

  setInterval(() => {
    if(!watching && window.firebase && firebase.apps.length){
      watching = true;
      firebase.database().ref("info").on("value", s => { online = s.val() || {}; warn.textContent = ""; if(session.role === "admin") db.info = online; }, () => warn.textContent = blocked);
    }
    if(!session.role){ drawn = ""; return; }
    const p = current(), v = p && info(p.id);
    const line = v && (v.uid || v.device) ? "User ID: " + (v.uid || "—") + "  •  Device: " + (v.device || "—") : "";
    if(extra.textContent !== line) extra.textContent = line;
    if(page.classList.contains("active")) draw(false);
  }, 500);
})();

/* delete a player from admin settings */
(function(){
  const set = document.createElement("div");
  set.innerHTML = '<div class="field"><label>DELETE A PLAYER</label><select id="delPlayer"></select></div><button class="btn red">DELETE PLAYER</button><hr style="border-color:var(--line);margin:20px 0">';
  document.querySelector("#settingsPage .card .head").after(set);
  const pick = $("delPlayer");
  let drawn = "";
  const fill = () => {
    if(!session.role) return;
    const rows = db.players.map(p => [p.id, p.name + (p.status === "sold" ? " (" + (teamBy(p.team)?.name || "sold") + ")" : "")]);
    const key = JSON.stringify(rows);
    if(key === drawn) return;
    drawn = key;
    const keep = pick.value;
    pick.replaceChildren(new Option("Select a player", ""), ...rows.map(([id, name]) => new Option(name, id)));
    pick.value = rows.some(r => String(r[0]) === keep) ? keep : "";
  };
  set.querySelector("button").onclick = () => {
    if(session.role !== "admin") return;
    const p = db.players.find(x => String(x.id) === pick.value);
    if(!p) return msg("Select a player first");
    const sold = p.status === "sold";
    if(!confirm("Delete " + p.name + "?" + (sold ? " The team gets the money back." : ""))) return;
    if(sold){
      const t = teamBy(p.team);
      if(t){ t.players = t.players.filter(id => id !== p.id); t.spent = Math.max(0, t.spent - p.bid); }
    }
    db.players = db.players.filter(x => x.id !== p.id);
    if(db.active === p.id) db.active = null;
    if(window.liveMode) firebase.database().ref("info/p" + p.id).remove().catch(() => {});
    else if(db.info) delete db.info["p" + p.id];
    persist(); fill(); msg("Deleted: " + p.name);
  };
  setInterval(fill, 500);
})();

/* sign in from the header */
(function(){
  const card = $("loginView"), app = $("appView"), out = $("logoutBtn"), role = $("roleLabel");
  const button = document.createElement("button");
  button.className = "btn";
  button.id = "signInBtn";
  button.textContent = "SIGN IN";
  out.before(button);
  const home = document.createElement("div");
  home.id = "homeView";
  home.style.cssText = "text-align:center;padding:20px 0";
  home.innerHTML = '<div class="eyebrow">LIVE BID AUCTION</div><h1>SOTP BID TOURNAMENT</h1><div id="homeLive"></div>';
  card.before(home);
  card.style.marginTop = "0";
  let open = false;
  function update(){
    const signedOut = app.classList.contains("hidden");
    if(!signedOut) open = false;
    button.style.display = signedOut ? "" : "none";
    out.style.display = role.style.display = signedOut ? "none" : "";
    card.style.display = signedOut && open ? "" : "none";
    home.style.display = signedOut && !open ? "" : "none";
  }
  button.onclick = () => { open = true; update(); scrollTo(0, 0); };
  new MutationObserver(update).observe(app, {attributes: true, attributeFilter: ["class"]});
  update();
})();

/* public home page: everyone can watch without signing in */
(function(){
  const css = document.createElement("style");
  css.textContent = `
#homeLive{text-align:left}
.homeSlide{overflow:hidden;margin:14px 0}
.homeTrack{display:flex;width:max-content;animation:slide 20s linear infinite}
.homeTrack>div{flex:none;width:130px;margin-right:10px;text-align:center;font-size:11px;font-weight:700}
.homeTrack img{width:80px;height:80px;object-fit:contain;display:block;margin:0 auto 6px}
#homeLive td img{width:34px;height:34px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px}`;
  document.head.appendChild(css);
  const box = $("homeLive");
  box.innerHTML = '<div class="homeSlide"></div><div class="card" id="homeNow"></div><div class="card"><div class="head"><h3>ALL PLAYERS</h3></div><input type="search" id="homeSearch" placeholder="Search player or team" style="width:100%;padding:10px;margin-bottom:10px;border-radius:6px;border:1px solid var(--line);background:var(--panel);color:var(--txt)"><div class="tablewrap"><table><thead><tr><th>PLAYER</th><th>TEAM</th><th>PRICE</th><th>USER ID</th><th>DEVICE</th></tr></thead><tbody></tbody></table></div></div>';
  const slide = box.querySelector(".homeSlide"), rows = box.querySelector("tbody"), search = $("homeSearch");
  let online = null, watching = false, logos = "", drawn = "";
  const pick = document.createElement("select");
  pick.style.cssText = search.style.cssText;
  search.after(pick);
  pick.onchange = () => update();
  const money = n => "৳" + Number(n).toLocaleString("en-IN");
  const logoOf = t => t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"") + ".png";

  function update(){
    if(!watching && window.firebase && firebase.apps.length){
      watching = true;
      firebase.database().ref("info").on("value", s => online = s.val() || {}, () => {});
    }
    if(session.role) return;
    const key = db.teams.map(logoOf).join();
    const teamKey = db.teams.map(t => t.name).join();
    if(pick.dataset.key !== teamKey){
      const keep = pick.value;
      pick.replaceChildren(new Option("All teams", ""), ...db.teams.map(t => new Option(t.name, t.name)));
      pick.value = db.teams.some(t => t.name === keep) ? keep : "";
      pick.dataset.key = teamKey;
    }
    if(key !== logos){
      logos = key;
      const card = t => `<div><img src="${esc(logoOf(t))}" alt="" onerror="this.style.visibility='hidden'">${esc(t.name)}</div>`;
      slide.innerHTML = '<div class="homeTrack">' + [1, 2, 3, 4].map(() => db.teams.map(card).join("")).join("") + '</div>';
    }
    const p = current(), leader = p && teamBy(p.bidTeam);
    const now = p ? `<span class="live">LIVE AUCTION</span><h2>${esc(p.name)}</h2><p>Current bid: <b>${money(p.bid)}</b> • ${leader ? esc(leader.name) : "No bids yet"}</p>` : '<span class="muted">No player in the auction right now.</span>';
    const q = search.value.trim().toLowerCase();
    const list = db.players.map(x => {
      const t = teamBy(x.team), v = (online || db.info || {})["p" + x.id] || {};
      return {name: x.name, photo: x.photo, team: t ? t.name : x.status === "unsold" ? "Unsold" : "Not sold yet", price: x.status === "sold" ? money(x.bid) : "—", uid: v.uid || "—", device: v.device || "—"};
    }).filter(x => (!pick.value || x.team === pick.value) && (x.name + " " + x.team).toLowerCase().includes(q));
    const all = JSON.stringify([now, list]);
    if(all === drawn) return;
    drawn = all;
    $("homeNow").innerHTML = now;
    rows.innerHTML = list.map(x => `<tr><td>${x.photo ? `<img src="${esc(x.photo)}" alt="" onerror="this.remove()">` : ""}<b>${esc(x.name)}</b></td><td>${esc(x.team)}</td><td>${x.price}</td><td>${esc(x.uid)}</td><td>${esc(x.device)}</td></tr>`).join("") || '<tr><td colspan="5">No players yet.</td></tr>';
  }
  search.oninput = update;
  setInterval(update, 500);
  update();
})();

/* referee login, referee access, ID lock */
(function(){
  let perms = {}, locked = false, sent = "";
  const slug = n => n.toLowerCase().replace(/[^a-z0-9]/g,"");
  const ref = () => session.role === "referee";
  window.sotpCan = k => ref() && perms[k] === true;

  $("loginRole").add(new Option("Referee", "referee"));

  const setting = document.createElement("div");
  setting.className = "card adminOnly hidden";
  const list = [["ids","Edit player User ID and device"],["lock","Lock / unlock ID and device"],["score","Match draw and score"],["auction","Auction control (select, sold, unsold)"]];
  setting.innerHTML = '<div class="head"><h3>REFEREE ACCESS</h3></div><div class="field"><label>REFEREE NAME</label><input id="refName"></div>' +
    list.map(([k,t]) => `<label style="display:block;padding:7px 0"><input type="checkbox" data-k="${k}"> ${t}</label>`).join("") +
    '<button class="btn">SAVE ACCESS</button>';
  document.querySelector("#settingsPage .layout").appendChild(setting);

  const lockBtn = document.createElement("button");
  const note = document.createElement("p");
  lockBtn.style.marginBottom = "10px";
  document.querySelector("#idPage .card").prepend(note, lockBtn);

  const panel = document.createElement("div");
  panel.className = "card";
  $("auctionPage").before(panel);

  function show(){
    lockBtn.className = "btn " + (locked ? "green" : "red");
    lockBtn.textContent = locked ? "🔓 UNLOCK ID & DEVICE" : "🔒 LOCK ID & DEVICE";
    lockBtn.style.display = session.role === "admin" || sotpCan("lock") ? "" : "none";
    note.textContent = locked ? "🔒 Locked: team owners cannot edit." : "Unlocked: team owners can update any time.";
    panel.style.display = ref() ? "" : "none";
    if(!ref()) return;
    const allowed = list.filter(([k]) => perms[k]).map(x => x[1]);
    panel.textContent = "Referee: " + (perms.name || "—") + " • Access: " + (allowed.join(", ") || "view only");
    $("roleLabel").textContent = "REFEREE";
    $("adminAuctionActions").classList.toggle("hidden", !perms.auction);
  }

  function addMatches(){
    const page = $("fixPage");
    page?.querySelector("#refMatches")?.remove();
    if(!page || !sotpCan("score")) return;
    const f = db.fix || {};
    const rows = [...(f.league||[]), ...(f.semi||[]), ...(f.final||[])].map(m =>
      `<div class="item"><span>${esc(m.label)}: ${esc(teamBy(m.a)?.name)} vs ${esc(teamBy(m.b)?.name)}</span><button class="btn" onclick="${m.pairs?.length ? "scoreMatch" : "drawMatch"}('${m.id}')">${m.pairs?.length ? "SCORE" : "DRAW"}</button></div>`).join("");
    page.insertAdjacentHTML("afterbegin", `<div class="card" id="refMatches"><div class="head"><h3>REFEREE: MATCHES</h3></div><div class="list">${rows || "No fixtures yet."}</div></div>`);
  }

  // ID and device inside PLAYER DETAILS cards
  function details(info){
    document.querySelectorAll("#detailPage .item strong, #publicFix .item strong").forEach(el => {
      const p = db.players.find(x => x.name === el.textContent);
      if(!p || !el.parentNode.textContent.includes("COBEG Rank")) return;
      let line = el.parentNode.querySelector(".pid");
      if(!line){ line = document.createElement("small"); line.className = "pid"; el.parentNode.appendChild(line); }
      const v = info["p" + p.id] || {};
      const text = "User ID: " + (v.uid || "—") + " • Device: " + (v.device || "—");
      if(line.textContent !== text) line.textContent = text;
    });
  }

  // live.js loads late, so hook in only after it is ready
  const wait = setInterval(() => {
    if(!window.liveMode || !window.firebase || !firebase.apps.length) return;
    clearInterval(wait);
    const data = firebase.database();
    let info = {};
    data.ref("info").on("value", s => info = s.val() || {});
    data.ref("lock").on("value", s => { locked = window.sotpLocked = s.val() === true; show(); });
    data.ref("perms").on("value", s => {
      perms = s.val() || {};
      $("refName").value = perms.name || "";
      setting.querySelectorAll("[data-k]").forEach(c => c.checked = !!perms[c.dataset.k]);
      if(session.role) render();
    });

    // run an admin action for a referee, then redraw as referee
    const act = (fn, a) => {
      session.role = "admin";
      try { return fn(...a); }
      finally { session.role = "referee"; render(); }
    };
    const guard = (name, k) => {
      const old = window[name];
      window[name] = (...a) => sotpCan(k) ? act(old, a) : old(...a);
    };
    ["selectPlayer","sellPlayer","markUnsold","deselectPlayer","adjustBid"].forEach(n => guard(n, "auction"));
    ["scoreMatch","drawMatch"].forEach(n => guard(n, "score"));
    const save = persist;
    persist = () => sotpCan("score") || sotpCan("auction") ? act(save, []) : save();

    const draw = render;
    render = function(){ draw(); if(session.role){ show(); addMatches(); } };

    const enter = login;
    login = async function(){
      if($("loginRole").value !== "referee") return enter();
      try { await firebase.auth().signInWithEmailAndPassword("referee@sotp.app", $("loginPin").value); }
      catch(e) { return msg("Incorrect password"); }
      session = {role: "referee", team: null};
      $("loginView").classList.add("hidden");
      $("appView").classList.remove("hidden");
      $("adminTools").classList.add("hidden");
      document.querySelectorAll(".adminOnly").forEach(e => e.classList.add("hidden"));
      $("bidPanel").classList.add("hidden");
      $("loginPin").value = "";
      render();
    };

    lockBtn.onclick = () => data.ref("lock").set(!locked).catch(() => msg("Publish the new Firebase rules"));
    setting.querySelector("button").onclick = () => {
      if(session.role !== "admin") return;
      const value = {name: $("refName").value.trim().slice(0, 60)};
      setting.querySelectorAll("[data-k]").forEach(c => value[c.dataset.k] = c.checked);
      db.ms = Object.assign({}, db.ms, {ref: value.name});
      persist();
      data.ref("perms").set(value).then(() => msg("Referee access saved")).catch(() => msg("Publish the new Firebase rules"));
    };

    setInterval(() => {
      details(info);
      if(session.role !== "admin") return;
      // which team may edit which player, used by the database rules
      const owners = {};
      db.players.forEach(p => { const t = teamBy(p.team); if(t) owners["p" + p.id] = slug(t.name); });
      const key = JSON.stringify(owners);
      if(key !== sent){ sent = key; data.ref("owners").set(owners).catch(() => sent = ""); }
    }, 1000);
    show();
  }, 100);
})();
