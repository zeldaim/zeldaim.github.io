/* =========================================================
   ZEN (zeldaim) — Security Engineer Portfolio
   Vanilla JS · progressive enhancement only
   KR / EN language switch (?lang=en supported)
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Project category filter ---------- */
  var filterButtons = Array.prototype.slice.call(
    document.querySelectorAll(".filter-btn[data-filter]")
  );
  var projectCards = Array.prototype.slice.call(
    document.querySelectorAll("#project-grid .project-card")
  );
  var filterStatus = document.getElementById("filter-status");
  var filterEmpty = document.getElementById("filter-empty");

  var labels = {
    all: "전체",
    ot: "OT·ICS",
    detection: "Detection·SOC",
    supply: "Supply Chain·AI",
    cloud: "Cloud·API"
  };
  var labelsEn = {
    all: "All",
    ot: "OT·ICS",
    detection: "Detection·SOC",
    supply: "Supply Chain·AI",
    cloud: "Cloud·API"
  };

  var currentFilter = "all";
  var shownCount = projectCards.length;
  var currentLang = "ko";

  function renderFilterStatus() {
    if (!filterStatus) {
      return;
    }
    if (currentLang === "en") {
      filterStatus.textContent =
        currentFilter === "all"
          ? "Showing all " + shownCount + " projects"
          : "Showing " + shownCount + (shownCount === 1 ? " project" : " projects") + " in " + labelsEn[currentFilter];
    } else {
      filterStatus.textContent =
        currentFilter === "all"
          ? "전체 " + shownCount + "개 프로젝트를 표시 중"
          : labels[currentFilter] + " · " + shownCount + "개 프로젝트를 표시 중";
    }
  }

  function applyFilter(filter) {
    currentFilter = filter || "all";
    var shown = 0;

    projectCards.forEach(function (card) {
      var cats = (card.getAttribute("data-cats") || "").split(/\s+/);
      var match = currentFilter === "all" || cats.indexOf(currentFilter) !== -1;
      if (match) {
        card.removeAttribute("hidden");
        shown += 1;
      } else {
        card.setAttribute("hidden", "");
      }
    });

    filterButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-filter") === currentFilter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    shownCount = shown;
    renderFilterStatus();

    if (filterEmpty) {
      filterEmpty.hidden = shown !== 0;
    }
  }

  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyFilter(btn.getAttribute("data-filter") || "all");
    });
  });

  /* ---------- i18n: KR / EN ---------- */
  var EN = window.PORTFOLIO_I18N_EN || {};
  var EN_META = window.PORTFOLIO_I18N_EN_META || {};

  var i18nNodes = Array.prototype.slice.call(
    document.querySelectorAll("[data-i18n]")
  );
  var ariaNodes = Array.prototype.slice.call(
    document.querySelectorAll("[data-i18n-aria]")
  );
  var langButtons = Array.prototype.slice.call(
    document.querySelectorAll(".lang-btn[data-lang]")
  );
  var demoLinks = Array.prototype.slice.call(
    document.querySelectorAll("[data-demo-link]")
  );
  var metaDescription = document.querySelector('meta[name="description"]');
  var metaOgDescription = document.querySelector('meta[property="og:description"]');

  var KO = {
    nodes: [],
    aria: [],
    title: document.title,
    description: metaDescription ? metaDescription.getAttribute("content") : "",
    ogDescription: metaOgDescription ? metaOgDescription.getAttribute("content") : ""
  };

  i18nNodes.forEach(function (el) {
    KO.nodes.push(el.innerHTML);
  });
  ariaNodes.forEach(function (el) {
    KO.aria.push(el.getAttribute("aria-label") || "");
  });

  function hasKey(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function setLanguage(lang, updateUrl) {
    var en = lang === "en";
    currentLang = en ? "en" : "ko";
    document.documentElement.lang = currentLang;

    document.title = en && EN_META.title ? EN_META.title : KO.title;
    if (metaDescription) {
      metaDescription.setAttribute(
        "content",
        en && EN_META.description ? EN_META.description : KO.description
      );
    }
    if (metaOgDescription) {
      metaOgDescription.setAttribute(
        "content",
        en && EN_META.description ? EN_META.description : KO.ogDescription
      );
    }

    i18nNodes.forEach(function (el, i) {
      var key = el.getAttribute("data-i18n");
      el.innerHTML = en && hasKey(EN, key) ? EN[key] : KO.nodes[i];
    });

    ariaNodes.forEach(function (el, i) {
      var key = el.getAttribute("data-i18n-aria");
      el.setAttribute(
        "aria-label",
        en && hasKey(EN, key) ? EN[key] : KO.aria[i]
      );
    });

    langButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    demoLinks.forEach(function (a) {
      a.setAttribute("href", en ? "rtu-demo/?lang=en" : "rtu-demo/");
    });

    renderFilterStatus();

    if (updateUrl && window.history && window.history.replaceState) {
      try {
        var url = new URL(window.location.href);
        if (en) {
          url.searchParams.set("lang", "en");
        } else {
          url.searchParams.delete("lang");
        }
        window.history.replaceState(
          null,
          "",
          url.pathname + (url.search ? url.search : "") + url.hash
        );
      } catch (e) {
        /* ignore URL update failures */
      }
    }
  }

  langButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setLanguage(btn.getAttribute("data-lang") === "en" ? "en" : "ko", true);
    });
  });

  /* ---------- Active navigation highlight ---------- */
  var navLinks = Array.prototype.slice.call(
    document.querySelectorAll(".site-nav a[data-nav]")
  );
  var sections = navLinks
    .map(function (link) {
      return document.getElementById(link.getAttribute("data-nav"));
    })
    .filter(Boolean);

  function setCurrent(id) {
    navLinks.forEach(function (link) {
      if (link.getAttribute("data-nav") === id) {
        link.setAttribute("aria-current", "true");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  if ("IntersectionObserver" in window && sections.length) {
    var visible = {};
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          visible[entry.target.id] = entry.isIntersecting;
        });

        var activeId = null;
        sections.forEach(function (section) {
          if (visible[section.id] && !activeId) {
            activeId = section.id;
          }
        });

        if (activeId) {
          setCurrent(activeId);
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: 0 }
    );

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  /* ---------- Initial state ---------- */
  applyFilter("all");

  var initialLang = "ko";
  try {
    var params = new URLSearchParams(window.location.search);
    if ((params.get("lang") || "").toLowerCase() === "en") {
      initialLang = "en";
    }
  } catch (e) {
    /* ignore URL parsing failures */
  }
  setLanguage(initialLang, false);

  /* ---------- Expose for quick manual checks ---------- */
  window.__portfolio = {
    applyFilter: applyFilter,
    cardCount: projectCards.length,
    setLanguage: function (lang) {
      setLanguage(lang, true);
    },
    getLang: function () {
      return currentLang;
    }
  };
})();
