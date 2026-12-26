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
    '<input type="search" placeholder="Player ba rank khujun"><select><option value="">Sob status</option><option>AVAILABLE</option><option>SOLD</option><option>UNSOLD</option></select><select></select>');
  const small = make(list, '<input type="search" placeholder="Player ba rank khujun">');
  const [search, status, team] = bar.children;

  function filter(){
    const names = ["", ...db.teams.map(t => t.name)];
    if(team.options.length !== names.length || names.some((n, i) => team.options[i].value !== n)){
      const keep = team.value;
      team.replaceChildren(...names.map(n => new Option(n || "Sob team", n)));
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
