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
  const slug = t => t.name.toLowerCase().replace(/[^a-z0-9]/g,"");
  const fail = () => msg("Firebase error. Setup check korun.");
  const enter = login, save = persist, adminBid = placeBid;
  let lastBid = null;

  function publish(){
    if(session.role !== "admin") return;
    const p = current(), max = {};
    db.teams.forEach(t => max[slug(t)] = t.budget - t.spent - Math.max(0, 5 - t.players.length) * 10000);
    const leader = p && p.bidTeam ? slug(teamBy(p.bidTeam)) : "";
    const copy = Object.assign({}, db, {teams: db.teams.map(t => Object.assign({}, t, {pin: ""}))});
    if(!leader) base.ref("bid").remove().catch(fail);
    base.ref("auction").set({active: p ? p.id : 0, bid: p ? p.bid : 0, inc: Number(db.settings.increment), leader, max}).catch(fail);
    base.ref("state").set(JSON.stringify(copy)).catch(fail);
  }
  persist = function(){ save(); publish(); };

  function apply(){
    const b = lastBid, p = current();
    if(session.role !== "admin" || !b || !p || b.player !== p.id) return;
    const t = db.teams.find(x => slug(x) === b.team);
    if(!t || p.bidTeam === t.id || b.amount !== p.bid + Number(db.settings.increment)) return;
    p.bid = b.amount; p.bidTeam = t.id;
    db.history.unshift({type:"BID", player:p.name, detail:t.name + " placed a bid", price:b.amount, time:Date.now()});
    persist(); msg(t.name + " bid " + cash(b.amount));
  }
  base.ref("bid").on("value", s => { lastBid = s.val(); apply(); });
  base.ref("state").on("value", s => {
    if(!s.val() || session.role === "admin") return;
    db = JSON.parse(s.val());
    render();
    if(!session.role) updateLoginTeams();
  });

  login = async function(){
    const role = $("loginRole").value, pass = $("loginPin").value;
    const team = teamBy(Number($("loginTeam").value));
    const email = (role === "admin" ? "admin" : slug(team)) + "@sotp.app";
    try { await auth.signInWithEmailAndPassword(email, pass); }
    catch(e) { return msg("Password bhul"); }
    if(role === "admin") $("loginPin").value = "1234";
    else team.pin = pass;
    await enter();
    if(role === "owner") $("bidPanel").classList.remove("hidden");
    else { publish(); apply(); }
  };

  placeBid = function(){
    if(session.role === "admin") return adminBid();
    const p = current(), t = teamBy(session.team);
    if(!p) return msg("Ekhon kono player auction-e nei");
    if(p.bidTeam === t.id) return msg("Apnar bid-i ekhon highest");
    const amount = p.bid + Number(db.settings.increment);
    base.ref("bid").set({player:p.id, team:slug(t), amount})
      .then(() => msg("Bid " + cash(amount)))
      .catch(() => msg("Bid hoy ni: budget sesh ba onno keu age bid koreche"));
  };
})();
