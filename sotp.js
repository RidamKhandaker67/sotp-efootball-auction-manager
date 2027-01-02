(function(){
  const original = render;
  const file = t => t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"").replace("velvetharriers","valvetharriers") + ".png";
  function add(el){
    const t = db.teams.find(x => x.name === el.textContent.trim());
    if(!t) return;
    const img = new Image();
    img.src = file(t);
    img.alt = "";
    img.style.cssText = "width:28px;height:28px;object-fit:contain;vertical-align:middle;margin-right:7px";
    img.onerror = () => img.remove();
    el.prepend(img);
  }
  render = function(){
    original();
    document.querySelectorAll("#budgetGrid .teamtop b, #teamDetails .teamtop strong, #highBidder, #playersTable td:nth-child(6)").forEach(add);
  };
  render();
})();
(function(){
  const MIN = 6, BASE = 10000;
  const bid = placeBid, draw = render;
  placeBid = function(){
    const p = current(), t = teamBy(Number($("bidTeam").value));
    if(p && t){
      const next = p.bid + Number(db.settings.increment);
      const keep = Math.max(0, MIN - t.players.length - 1) * BASE;
      if(next > t.budget - t.spent - keep)
        return msg("Max bid " + cash(Math.max(0, t.budget - t.spent - keep)) + " (minimum player rule)");
    }
    bid();
  };
  render = function(){
    draw();
    const step = cash(db.settings.increment);
    document.querySelector("#bidPanel .head span").textContent = "Minimum increment: " + step;
    document.querySelector("#bidPanel button").textContent = "CONFIRM BID +" + step;
    const b = document.querySelectorAll("#adminAuctionActions button");
    b[0].textContent = "− " + step;
    b[1].textContent = "+ " + step;
    document.querySelectorAll("#budgetGrid .team").forEach((el,i) => {
      const n = db.teams[i].players.length;
      el.querySelector("small").textContent = db.teams[i].owner + " • " + n + "/" + MIN + " signed";
    });
  };
  $("pPrice").value = BASE;
  render();
})();
(function(){
  const draw = render, enter = login, fill = updateLoginTeams;
  const load = () => fetch("data.json?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
  const own = () => { try { return JSON.parse(localStorage.getItem("ea_full_db")) } catch(e) { return null } };
  async function pick(){
    if(window.liveMode) return;
    if($("loginRole").value === "owner"){ db = await load() || own() || db }
    else { db = own() || db }
  }
  updateLoginTeams = async function(){ await pick(); fill(); };
  login = async function(){
    const chosen = $("loginTeam").value;
    await pick();
    if($("loginRole").value === "owner"){ fill(); $("loginTeam").value = chosen; }
    enter();
  };
  render = function(){
    draw();
    if(!session.role) return;
    $("teamDetails").innerHTML = db.teams.map(t => {
      const list = t.players.map(id => db.players.find(p => p.id === id)).filter(Boolean)
        .map((p, i) => `<div class="item"><strong>${i + 1}. ${esc(p.name)} (${esc(p.pos)})</strong><span class="tag">${cash(p.bid)}</span></div>`).join("");
      return `<div class="item" data-team="${t.id}" style="display:block"><div class="teamtop"><strong>${esc(t.name)}</strong><span class="cash">${cash(t.budget - t.spent)} left</span></div><small>${t.players.length} player(s) signed</small><div class="list" style="margin-top:10px">${list || '<span class="muted">No players yet.</span>'}</div></div>`;
    }).join("");
    $("playersTable").innerHTML = db.players.map(p => {
      const t = teamBy(p.team);
      const action = session.role === "admin" && p.status !== "sold" ? `<button class="btn secondary" onclick="deletePlayer(${p.id})">DELETE</button>` : "—";
      return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.game || "—")}</td><td>${esc(p.pos)}</td><td>${cash(p.base)}</td><td><span class="tag">${esc(p.status.toUpperCase())}</span></td><td>${t ? esc(t.name) : "—"}</td><td>${action}</td></tr>`;
    }).join("");
    document.querySelectorAll("#teamDetails .teamtop strong, #playersTable td:nth-child(6)").forEach(el => {
      const t = db.teams.find(x => x.name === el.textContent.trim());
      if(!t) return;
      const img = new Image();
      img.src = t.logo || t.name.toLowerCase().replace(/[^a-z0-9]/g,"").replace("velvetharriers","valvetharriers") + ".png";
      img.style.cssText = "width:28px;height:28px;object-fit:contain;vertical-align:middle;margin-right:7px";
      img.onerror = () => img.remove();
      el.prepend(img);
    });
  };
})();

document.addEventListener("click", e => {
  const el = e.target.closest("#budgetGrid .team, #playersTable td:nth-child(6), #highBidder");
  if(!el) return;
  const name = (el.querySelector("b") && el.id !== "highBidder" ? el.querySelector("b") : el).textContent.trim();
  const i = db.teams.findIndex(t => t.name === name);
  if(i < 0) return;
  document.querySelector(".tab[data-page='teamsPage']").click();
  [...document.getElementById("teamDetails").children].forEach((c, n) => c.style.borderColor = n === i ? "#22e4ff" : "");
  document.getElementById("teamDetails").children[i].scrollIntoView({behavior:"smooth", block:"center"});
});

(function(){
  const fix = () => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while((n = w.nextNode())){
      if(n.parentNode.tagName === "SCRIPT") continue;
      const s = n.nodeValue
        .replace(/([\d,]+) coins/g, (m, x) => "৳" + Number(x.replace(/,/g,"")).toLocaleString("en-IN"))
        .replace("(COINS)", "(৳)");
      if(s !== n.nodeValue) n.nodeValue = s;
    }
  };
  new MutationObserver(fix).observe(document.body, {childList:true, subtree:true, characterData:true});
  fix();
})();

(function(){
  const demo = ["Thunder FC","Shadow United","Velocity XI","Elite Strikers"];
  if(!db.teams.every(t => demo.includes(t.name))) return;
  const names = ["AB WARRIORS","AURA FARMER","GOAT7","DARK EMPIRE","TEAM ALPHA","VELVET HARRIERS"];
  db.teams = names.map((name,i) => ({id:i+1, name, owner:"Owner 0"+(i+1), pin:"0000", budget:1000000, spent:0, players:[]}));
  db.players = db.players.filter(p => ![101,102,103].includes(p.id)).map(p => Object.assign(p, {status:"available", team:null, bidTeam:null, bid:p.base}));
  db.settings = {name:"SAINTS OF THE PITCH", increment:10000};
  db.history = [];
  db.active = null;
  persist();
  updateLoginTeams();
})();

(function(){
  // Captain names: put each name between the quotes
  const captains = window.captainNames = {
    "AB WARRIORS": "AB SUNNY",
    "AURA FARMER": "SAFWAN HOSSAIN",
    "GOAT7": "IMTIAZ HOSSAIN AMAN",
    "DARK EMPIRE": "FAYEZ GONI",
    "TEAM ALPHA": "SHAHRIAR HRIDOY",
    "VELVET HARRIERS": "AKTAR HOSSAIN"
  };
  const draw = render;
  render = function(){
    db.teams.forEach(t => { if(t.name === "VALVET HARRIERS") t.name = "VELVET HARRIERS"; });
    db.teams.forEach(t => { if(captains[t.name] && !t.cap && !t.captain) t.owner = captains[t.name]; });
    draw();
    if(session.role === "owner"){
      const t = teamBy(session.team);
      $("welcomeText").textContent = "Welcome • " + t.owner.toUpperCase() + " • " + t.name;
    }
  };
})();

(function(){
  const draw = render, fill = updateLoginTeams;
  render = function(){
    draw();
    if(!session.role) return;
    [...$("teamDetails").children].forEach((card, i) => {
      const small = document.createElement("small");
      small.textContent = db.teams[i].owner;
      small.style.cssText = "margin:0 auto 0 6px;align-self:center";
      card.querySelector(".teamtop strong").after(small);
    });
  };
  const label = () => [...$("loginTeam").options].forEach(o => {
    const t = teamBy(Number(o.value));
    if(t) o.textContent = t.name + " • " + t.owner;
  });
  updateLoginTeams = async function(){
    db.teams.forEach(t => { if(t.name === "VALVET HARRIERS") t.name = "VELVET HARRIERS"; });
    await fill();
    db.teams.forEach(t => { if(t.name === "VALVET HARRIERS") t.name = "VELVET HARRIERS"; });
    
    db.teams.forEach(t => { if(captainNames[t.name] && !t.cap && !t.captain) t.owner = captainNames[t.name]; });
    label();
  };
})();
db.teams.forEach(t => { if(captainNames[t.name] && !t.cap && !t.captain) t.owner = captainNames[t.name]; });
[...$("loginTeam").options].forEach(o => { const t = teamBy(Number(o.value)); if(t) o.textContent = t.name + " • " + t.owner; });

(function(){
  const input = document.createElement("input");
  input.id = "pPos";
  input.placeholder = "COBEG rank";
  $("pPos").parentNode.querySelector("label").textContent = "COBEG RANK";
  $("pPos").replaceWith(input);
  document.querySelector("#playersPage th:nth-child(3)").textContent = "COBEG RANK";
  const draw = render, add = addPlayer;
  render = function(){
    draw();
    $("activeMeta").textContent = $("activeMeta").textContent.replace("Position:", "COBEG Rank:");
  };
  addPlayer = function(){
    const count = db.players.length;
    add();
    if(db.players.length > count) input.value = "";
  };
})();

(function(){
  const style = document.createElement("style");
  style.textContent = "#playersPage th:nth-child(2),#playersPage td:nth-child(2){display:none}";
  document.head.appendChild(style);
  $("pGame").parentNode.style.display = "none";
  const draw = render;
  render = function(){
    draw();
    $("activeMeta").textContent = $("activeMeta").textContent.replace(/^Game ID: .*? • (?=COBEG)/, "");
    const free = db.players.filter(p => p.status === "available");
    document.querySelectorAll("#availableList .item small").forEach((el, i) => {
      el.textContent = "Rank " + free[i].pos + " • Base " + cash(free[i].base);
    });
  };
})();
