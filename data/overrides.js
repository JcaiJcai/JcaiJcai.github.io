// Hand-edited additions to the publication list. The list itself comes from
// Google Scholar (data/publications.js, updated automatically every day).
//
// PUB_OVERRIDES: keyed by paper title (case and punctuation don't matter).
//   url:     where the paper title links to (otherwise its Google Scholar page)
//   venue:   short label shown in the venue tag, e.g. "NeurIPS 2026"
//   note:    extra text after the venue, e.g. "Survey Track", "Oral"
//   links:   extra links after the venue, e.g. [{ label: "Code", url: "..." }]
//   authors: replaces the author list from Scholar
//   hide:    true to leave a Scholar entry off the page
window.PUB_OVERRIDES = {
  "AgentLens: Interpretable Safety Steering via Mechanistic Subspaces for Multi-Turn Coding Agent": {
    url: "https://arxiv.org/abs/2606.22673",
    links: [{ label: "Code", url: "https://github.com/EddyLuo1232/AgentMechSuits" }],
  },
  "Domain-oriented time series inference agents for reasoning and automated analysis": {
    url: "https://openreview.net/forum?id=yhy7Vigjcf",
    links: [{ label: "Code", url: "https://github.com/wen-ye-xwz/TS-Reasoner" }],
  },
  "A Survey on Actionable Interpretability in Large Language Models": {
    url: "https://www.ijcai.org/proceedings/2026/865",
    venue: "IJCAI-ECAI 2026",
    note: "Survey Track",
  },
  "Multimodal graph neural architecture search under distribution shifts": {
    url: "https://ojs.aaai.org/index.php/AAAI/article/view/28663",
  },
  "AutoGL: A library for automated graph learning": {
    url: "https://arxiv.org/abs/2104.04987",
    links: [{ label: "Code", url: "https://github.com/THUMNLab/AutoGL" }],
  },
  "Knowledge graph completion with counterfactual augmentation": {
    url: "https://dl.acm.org/doi/abs/10.1145/3543507.3583401",
  },
  "Multimodal continual graph learning with neural architecture search": {
    url: "https://dl.acm.org/doi/abs/10.1145/3485447.3512176",
  },
};

// EXTRA_PUBS: papers that aren't on Scholar yet (preprints, under review).
// Shown in their own group below the Scholar list. Example:
//   { title: "...", authors: "Jie Cai, ...", venue: "Under review", year: 2026,
//     links: [{ label: "arXiv", url: "https://arxiv.org/abs/..." }] },
window.EXTRA_PUBS = [];
