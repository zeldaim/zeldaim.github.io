/* =========================================================
   ZEN (zeldaim) — Security Engineer Portfolio
   Vanilla JS · progressive enhancement only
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

  function applyFilter(filter) {
    var shown = 0;

    projectCards.forEach(function (card) {
      var cats = (card.getAttribute("data-cats") || "").split(/\s+/);
      var match = filter === "all" || cats.indexOf(filter) !== -1;
      if (match) {
        card.removeAttribute("hidden");
        shown += 1;
      } else {
        card.setAttribute("hidden", "");
      }
    });

    filterButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-filter") === filter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (filterStatus) {
      if (filter === "all") {
        filterStatus.textContent =
          "전체 " + shown + "개 프로젝트를 표시 중";
      } else {
        filterStatus.textContent =
          labels[filter] + " · " + shown + "개 프로젝트를 표시 중";
      }
    }

    if (filterEmpty) {
      filterEmpty.hidden = shown !== 0;
    }
  }

  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyFilter(btn.getAttribute("data-filter") || "all");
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

  /* ---------- Expose for quick manual checks ---------- */
  window.__portfolio = {
    applyFilter: applyFilter,
    cardCount: projectCards.length
  };
})();
