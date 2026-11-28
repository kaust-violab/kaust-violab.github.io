// Loads data/*.json, then lab.js and app.js. admin.js is only fetched on demand.
(async function(){
  // no-store so edits show up right away
  const plain = p => fetch(p + "?v=" + Date.now(), { cache: "no-store" })
    .then(r => { if(!r.ok) throw new Error(p+" "+r.status); return r.json().catch(() => { throw new Error(p+" is not valid JSON"); }); });
  // logged-in admins read data straight from the repo (no Pages delay)
  let adm = {}; try{ adm = JSON.parse(localStorage.getItem("violab-admin") || "{}"); }catch(e){}
  const fromGitHub = (adm.token && adm.repo) ? p => fetch(`https://api.github.com/repos/${adm.repo.trim().replace(/^\/+|\/+$/g,"")}/contents/${(adm.root ? adm.root.replace(/\/$/,"") + "/" : "") + p}?ref=${encodeURIComponent(adm.branch || "main")}`,
      { headers: { Authorization: `Bearer ${adm.token}`, Accept: "application/vnd.github.raw+json" }, cache: "no-store" })
      .then(r => { if(!r.ok) throw new Error(p); return r.json(); }) : null;
  const get = p => (fromGitHub && p.startsWith("data/")) ? fromGitHub(p).catch(() => plain(p)) : plain(p);
  try{
    const [papers, people, news, topics, software, positions, labs, floor, furniture, rooms] = await Promise.all([
      get("data/papers.json"), get("data/people.json"), get("data/news.json"), get("data/topics.json"),
      get("data/software.json"), get("data/positions.json"), get("data/labs.json").catch(() => []), get("floor/floor.json"), get("floor/furniture.json"), get("floor/rooms.json")]);
    window.SITE = { pubs: papers, people, news, topics, positions, labs,
      software: software.filter(s => ["Application","Code","GitHub"].includes(s.kind)),
      models:   software.filter(s => ["Mesoscale model","Dataset"].includes(s.kind)) };
    window.IMAGES = new Proxy({}, { get: (t, k) => (typeof k === "string" && k && k !== "undefined" && k !== "null") ? (t[k] || k) : undefined });
    window.FLOOR = floor; window.MESHES = furniture; window.ROOMS = rooms; window.FLOOR_PNG = "floor/floor.png"; window.FLOOR_LABELS = "floor/labels.png";
  } catch(e){
    console.error("VIOLAB: could not load the site data:", e.message);   // the details are only in the console
    document.getElementById("main").insertAdjacentHTML("afterbegin",
      '<div class="wrap" style="padding:64px 0;text-align:center"><h2>Sorry, the website could not load right now.</h2>'
      + '<p style="color:var(--muted)">Please try again in a few minutes.</p>'
      + '<p><button class="btn primary" type="button" onclick="location.reload()">Try again</button></p></div>');
    return;
  }
  const load = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src + "?v=" + Date.now(); s.onload = ok; s.onerror = no; document.body.appendChild(s); });
  await load("assets/js/lab.js");
  // touch controls
  if(matchMedia("(pointer: coarse)").matches || /[?&#]phone=1\b/.test(location.href)) await load("assets/js/phone.js").catch(() => {});
  await load("assets/js/app.js");

  // here 'Adm"
  let adminLoading = null;
  const loadAdmin = () => adminLoading || (adminLoading = load("assets/js/admin.js").catch(e => { adminLoading = null; throw e; }));
  document.addEventListener("keydown", e => {
    if(!e.shiftKey || (e.key !== "P" && e.key !== "p")) return;
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || "") || e.target.isContentEditable) return;
    e.preventDefault();
    loadAdmin().then(() => window.VIOLAB_ADMIN && VIOLAB_ADMIN.open());
  });
  const adminHash = () => { if(location.hash === "#admin") loadAdmin(); };
  window.addEventListener("hashchange", adminHash); adminHash();
})();
