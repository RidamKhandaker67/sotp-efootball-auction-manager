(async function(){
  const cfg = window.firebaseConfig;
  if(!cfg || cfg.apiKey === "PASTE_HERE") return;
  for(const part of ["app","auth","database"]){
    await new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = `https://www.gstatic.com/firebasejs/10.12.2/firebase-${part}-compat.js`;
      s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }
  firebase.initializeApp(cfg);
  window.liveMode = true;
  const auth = firebase.auth(), base = firebase.database();
  const slug = t => t.name.toLowerCase().replace(/[^a-z0-9]/g,"").replace("velvetharriers","valvetharriers");
  const fail = () => msg("Firebase error. Check the setup.");
  const enter = login, save = persist, adminBid = placeBid;
  let lastBid = null, synced = "";
  // 7 jon minimum (1000 kore taka joma thakbe), 10 jon maximum
  const maxP = () => db.settings.maxP || 10;
  const limit = t => t.players.length >= maxP() ? 0 : t.budget - t.spent - Math.max(0, (db.settings.minP || 7) - 1 - t.players.length) * 1000;

  // screen er niche dekhay data online e save holo kina
  const badge=document.createElement("div");
  badge.style.cssText="position:fixed;left:8px;bottom:8px;z-index:90;font-size:12px;font-weight:700;padding:5px 10px;border-radius:12px;background:#1b1536;color:#c6ff3d;pointer-events:none;max-width:80vw";
  document.body.appendChild(badge);
  const status = (text, bad) => { badge.textContent = text; badge.style.background = bad ? "#ff2d55" : "#1b1536"; badge.style.color = bad ? "#fff" : "#c6ff3d"; };
  status("● ONLINE");
  const notSaved = e => status("NOT SAVED ONLINE: " + ((e && (e.code || e.message)) || "unknown"), true);

  function publish(){
    if(session.role !== "admin") return;
    try {
      // age player/team data save hobe, tarpor auction er tottho
      const copy = Object.assign({}, db, {teams: db.teams.map(t => Object.assign({}, t, {pin: ""}))});
      synced = JSON.stringify(copy);
      status("Saving...");
      base.ref("state").set(synced).then(() => status("✓ Saved online")).catch(notSaved);

      const p = current(), max = {};
      db.teams.forEach(t => { if(slug(t)) max[slug(t)] = limit(t) || 0; });
      const team = p && p.bidTeam ? teamBy(p.bidTeam) : null;
      const leader = team ? slug(team) : "";
      if(!leader) base.ref("bid").remove().catch(fail);
      base.ref("auction").set({active: p ? p.id : 0, bid: p ? Number(p.bid) || 0 : 0, inc: Number(db.settings.increment) || 1000, leader, max, steps: {s500:500, s1000:1000, s5000:5000}}).catch(notSaved);
    } catch(e) { notSaved(e); }
  }
  persist = function(){
    try { save(); }
    catch(e) { render(); }   // browser storage full holeo online e jabe
    publish();
  };

  function apply(){
    const b = lastBid, p = current();
    if(session.role !== "admin" || !b || !p || b.player !== p.id) return;
    const t = db.teams.find(x => slug(x) === b.team);
    if(!t || window.liveOut[slug(t)] === p.id || p.bidTeam === t.id || ![0,500,1000,5000].includes(b.amount - p.bid) || (b.amount === p.bid && p.bidTeam) || (b.amount - p.bid === 5000 && p.bid < 5000) || b.amount > limit(t)) return;
    p.bid = b.amount; p.bidTeam = t.id;
    db.history.unshift({type:"BID", player:p.name, detail:t.name + " placed a bid", price:b.amount, time:Date.now()});
    persist(); msg(t.name + " bid " + cash(b.amount));
  }
  window.liveOut = {};
  base.ref("out").on("value", s => { window.liveOut = s.val() || {}; render(); apply(); });
  window.sendOut = (team, id) => base.ref("out/" + team).set(id).then(() => msg("OUT")).catch(() => msg("Could not go OUT"));
  window.clearOut = id => Object.keys(window.liveOut).forEach(k => { if(!id || window.liveOut[k] === id) base.ref("out/" + k).remove().catch(fail); });
  base.ref("bid").on("value", s => { lastBid = s.val(); apply(); });
  base.ref("state").on("value", s => {
    if(!s.val() || s.val() === synced) return;
    synced = s.val();
    db = JSON.parse(synced);
    // onno admin er change: nijer browser e save kori, abar pathai na
    if(session.role === "admin"){ try { save(); } catch(e) { render(); } return; }
    render();
    if(!session.role) updateLoginTeams();
  });

  login = async function(){
    const role = $("loginRole").value, pass = $("loginPin").value;
    const team = teamBy(Number($("loginTeam").value));
    const email = (role === "admin" ? "admin" : slug(team)) + "@sotp.app";
    try { await auth.signInWithEmailAndPassword(email, pass); }
    catch(e) { return msg("Incorrect password"); }
    if(role === "admin") $("loginPin").value = "1234";
    else team.pin = pass;
    // admin dhukar age Firebase er latest data nei, jate purono data overwrite na kore
    let online = null;
    if(role === "admin"){
      try { online = (await base.ref("state").once("value")).val(); }
      catch(e) { return fail(); }
      if(online){ synced = online; db = JSON.parse(online); try { save(); } catch(e) { render(); } }
    }
    await enter();
    if(role === "owner") $("bidPanel").classList.remove("hidden");
    else { if(!online) publish(); apply(); }
  };

  placeBid = function(step = 1000){
    if(session.role === "admin") return adminBid(step);
    const p = current(), t = teamBy(session.team);
    if(!p) return msg("No player is in the auction");
    if(t.players.length >= maxP()) return msg("Your squad is full");
    if(p.bidTeam === t.id) return msg("Your bid is already the highest");
    if(step === 5000 && p.bid < 5000) return msg("+5000 opens after the bid reaches 5000");
    if(step === 0 && p.bidTeam) return msg("Interest is closed, bid +500 or more");
    const amount = p.bid + step;
    if(amount > limit(t)) return msg("Max bid " + cash(Math.max(0, limit(t))));
    base.ref("bid").set({player:p.id, team:slug(t), amount, step:"s"+step})
      .then(() => msg("Bid " + cash(amount)))
      .catch(() => msg("Bid failed: not enough budget or someone bid first"));
  };
})();
