(function () {
  "use strict";

  // ---------- Publications, from Google Scholar (data/publications.js) ----------
  var data = window.SCHOLAR_DATA || { publications: [] };
  var overrides = window.PUB_OVERRIDES || {};
  var extras = window.EXTRA_PUBS || [];

  function key(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var overrideByKey = {};
  Object.keys(overrides).forEach(function (t) { overrideByKey[key(t)] = overrides[t]; });

  // Short venue names for common venues; anything else shows Scholar's text.
  var VENUES = [
    [/neural information processing|neurips|nips/i, "NeurIPS"],
    [/international conference on learning representations|\biclr\b/i, "ICLR"],
    [/international conference on machine learning|\bicml\b/i, "ICML"],
    [/computer vision and pattern recognition|\bcvpr\b/i, "CVPR"],
    [/international conference on computer vision|\biccv\b/i, "ICCV"],
    [/european conference on computer vision|\beccv\b/i, "ECCV"],
    [/association for computational linguistics|\bacl\b/i, "ACL"],
    [/empirical methods in natural language|\bemnlp\b/i, "EMNLP"],
    [/north american chapter|\bnaacl\b/i, "NAACL"],
    [/conference on robot learning|\bcorl\b/i, "CoRL"],
    [/\baaai\b/i, "AAAI"],
    [/joint conference on artificial intelligence|\bijcai\b/i, "IJCAI"],
    [/acm web conference|world wide web|\bwww\b/i, "WWW"],
    [/knowledge discovery and data mining|\bkdd\b/i, "KDD"],
    [/transactions on machine learning research|\btmlr\b/i, "TMLR"],
    [/arxiv/i, "arXiv"],
  ];
  function shortVenue(v) {
    for (var i = 0; i < VENUES.length; i++) if (VENUES[i][0].test(v || "")) return VENUES[i][1];
    return null;
  }

  function normalize(p) {
    var o = overrideByKey[key(p.title)] || {};
    if (o.hide) return null;
    var short = shortVenue(p.venue);
    var venue = o.venue || (short ? short + (p.year ? ", " + p.year : "") : [p.venue, p.year].filter(Boolean).join(", "));
    var links = (o.links || p.links || []).slice();
    return {
      title: o.title || p.title,
      authors: o.authors || p.authors || "",
      year: p.year || 0,
      venue: venue,
      note: o.note || "",
      url: o.url || p.url || (links[0] && links[0].url) || null,
      links: links,
    };
  }

  function renderPub(p, i) {
    var title = p.url
      ? '<a href="' + esc(p.url) + '" target="_blank">' + esc(p.title) + "</a>"
      : esc(p.title);
    var authors = esc(p.authors).replace(/\b(Jie Cai|J\.? ?Cai)\b/, "<strong>$1</strong>");
    var venue = esc(p.venue) + (p.note ? " (" + esc(p.note) + ")" : "");
    var links = p.links.map(function (l) {
      return '[<a href="' + esc(l.url) + '" target="_blank">' + esc(l.label) + "</a>]";
    }).join(" ");
    return '<div class="publication' + (i % 2 ? " alt" : "") + '">' +
      '<div class="publication-title">' + title + "</div>" +
      '<div class="publication-details">' + authors + "</div>" +
      '<div class="publication-venue">' + venue + (links ? " " + links : "") + "</div></div>";
  }

  function renderPublications() {
    var list = document.getElementById("pub-list");
    var pubs = (data.publications || []).map(normalize).filter(Boolean)
      .concat(extras.map(normalize).filter(Boolean));
    if (!pubs.length) return;
    pubs.sort(function (a, b) { return b.year - a.year; });
    list.innerHTML = pubs.map(renderPub).join("");

    if (data.updated) {
      var d = new Date(data.updated + "T12:00:00");
      document.getElementById("pub-sync").textContent = "Updated automatically from Google Scholar on " +
        d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) + ".";
    }
  }

  renderPublications();

  // ---------- Navigation highlighting and smooth scrolling (original template) ----------
  var navLinks = document.querySelectorAll(".nav-link");
  var sections = document.querySelectorAll("section");

  window.addEventListener("scroll", function () {
    var current = "";
    sections.forEach(function (section) {
      if (window.pageYOffset >= section.offsetTop - 200) current = section.getAttribute("id");
    });
    if (current === "about") current = "home";
    navLinks.forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("href").slice(1) === current);
    });
  });

  navLinks.forEach(function (link) {
    link.addEventListener("click", function (e) {
      var target = document.getElementById(this.getAttribute("href").slice(1));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });
})();
