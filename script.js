(function () {
  "use strict";

  var root = document.documentElement;
  var emailAddress = "reantasomarcgian@gmail.com";
  var projects = {
    pseudopy: {
      title: "PseudoPy",
      summary: "A pseudocode-to-Python translator and offline-first PWA for learning and teaching programming.",
      problem: "Beginners need useful feedback while learning logic, even when connectivity is unreliable.",
      solution: "A deterministic translator handles IF/ELSE, FOR, WHILE, FUNCTION, SET, and DISPLAY, then runs Python in-browser with Skulpt.",
      decisions: ["Service Worker and IndexedDB support offline use.", "Student, instructor, and admin dashboards keep the learning workflow together.", "Errors are explained instead of silently producing invalid output."],
      stack: "Vanilla JavaScript, Skulpt, Service Worker, IndexedDB"
    },
    fruituu: {
      title: "Fruit-Tuu Bites",
      summary: "Online storefront and ordering flow for a handmade puto business.",
      problem: "Customers need a simple way to choose puto flavors by the box and prepare an order for pickup or delivery.",
      solution: "I built a storefront with flavor selection, live box and peso totals, customer details, and a generated order message that can be copied and sent to the owners.",
      decisions: ["The catalog presents ube, pandan, and mango puto as distinct box choices.", "Cart state updates the running box count and total as customers adjust quantities.", "The order flow keeps pickup or delivery details in the generated message without requiring a checkout account."],
      stack: "HTML, CSS and JavaScript (no package.json present)",
      role: "Co-founder and developer"
    },
    agriguard: {
      title: "AgriGuard",
      summary: "A precision-agriculture IoT platform for sensor monitoring, crop analysis, and field alerts.",
      problem: "Farm teams need a mobile-first view of field conditions and actionable alerts.",
      solution: "A Vite-powered dashboard connects the monitoring experience to relational data and authenticated server behavior.",
      decisions: ["Four relational tables organize the application data.", "bcrypt hashes and HTTP-only JWT cookies protect authentication.", "The system is deployed as one Vercel project."],
      stack: "React, TypeScript, Vite, Tailwind CSS, Neon PostgreSQL, Drizzle ORM"
    },
    cadet: {
      title: "CaDeT",
      summary: "A career digital twin with an explainable alignment model and what-if simulator.",
      problem: "Career planning is easier to trust when the reasoning behind an alignment score is visible.",
      solution: "Five weighted signals are shown on screen, while accepted plans become concrete 14-day experiments.",
      decisions: ["Skills, project evidence, experience, ACTOR progress, and declared intent remain inspectable.", "IndexedDB keeps the tool local-first with no account required.", "Vitest supports confidence in the scoring behavior."],
      stack: "React, TypeScript, Vite, Dexie, Vitest"
    },
    wastelink: {
      title: "WasteLink PH",
      summary: "An offline-first PWA designed for informal waste pickers in low-connectivity environments.",
      problem: "Field records must remain safe and usable when the signal drops or devices are constrained.",
      solution: "A custom Service Worker, IndexedDB storage, and a thumb-first layout keep the core workflow available.",
      decisions: ["Safe-area-aware CSS supports mobile devices.", "Minimal dependencies keep installation small.", "Local persistence protects field records between connections."],
      stack: "React 18, Vite, IndexedDB, Service Worker"
    },
    gian: {
      title: "GIAN",
      summary: "A personal finance and net-worth tracker deployed on Vercel.",
      problem: "Personal money tracking benefits from a simple place to review balances and net worth.",
      solution: "A focused tracker provides a straightforward view of personal financial information.",
      decisions: ["The experience prioritizes clarity over unnecessary complexity.", "The public deployment is available to try on Vercel."],
      stack: "Deployed on Vercel"
    }
  };

  function getCurrentTheme() {
    var selectedTheme = root.getAttribute("data-theme");
    return selectedTheme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }

  function setupImageAccessibility() {
    var portrait = document.querySelector(".mascot img");
    if (portrait && !portrait.alt) portrait.alt = "Portrait of Marc Gian R. Reantaso";
  }

  function setupTheme() {
    var button = document.getElementById("theme");
    if (!button) return;
    try {
      var savedTheme = localStorage.getItem("theme");
      if (savedTheme === "light" || savedTheme === "dark") root.setAttribute("data-theme", savedTheme);
    } catch (error) {
      console.warn("Theme preference could not be loaded.", error);
    }
    function updateLabel() {
      var nextMode = getCurrentTheme() === "dark" ? "light" : "dark";
      button.setAttribute("aria-label", "Switch to " + nextMode + " mode");
      button.setAttribute("title", "Switch to " + nextMode + " mode");
    }
    button.addEventListener("click", function () {
      var nextTheme = getCurrentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", nextTheme);
      try {
        localStorage.setItem("theme", nextTheme);
      } catch (error) {
        console.warn("Theme preference could not be saved.", error);
      }
      updateLabel();
    });
    updateLabel();
  }

  function setupMobileNavigation() {
    var toggle = document.getElementById("menu-toggle");
    var navigation = document.getElementById("main-nav");
    if (!toggle || !navigation) return;
    function closeMenu() {
      toggle.classList.remove("is-open");
      navigation.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation menu");
    }
    toggle.addEventListener("click", function () {
      var isOpen = navigation.classList.toggle("is-open");
      toggle.classList.toggle("is-open", isOpen);
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    });
    navigation.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });
    document.addEventListener("click", function (event) {
      if (!navigation.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 760) closeMenu();
    });
  }

  function setupProgressAndReveals() {
    var progress = document.getElementById("scroll-progress");
    var backToTop = document.getElementById("back-to-top");
    var revealItems = document.querySelectorAll(".reveal");
    var observer = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) entry.target.classList.add("visible");
      });
    }, { threshold: 0.12 }) : null;
    revealItems.forEach(function (item) {
      if (observer) observer.observe(item);
      else item.classList.add("visible");
    });
    function updateScrollState() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var percent = max > 0 ? (window.scrollY / max) * 100 : 0;
      if (progress) progress.style.width = percent + "%";
      if (backToTop) backToTop.classList.toggle("visible", window.scrollY > 500);
    }
    window.addEventListener("scroll", updateScrollState, { passive: true });
    if (backToTop) backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    updateScrollState();
  }

  function setupRoleText() {
    var role = document.getElementById("role-text");
    if (!role) return;
    var roles = ["Web Developer", "Software Developer", "Digital Product Builder", "SEO Specialist", "Web & PWA Developer", "Computer Science Researcher", "Offline-first Builder"];
    var index = 0;
    window.setInterval(function () {
      index = (index + 1) % roles.length;
      role.classList.add("role-changing");
      window.setTimeout(function () {
        role.textContent = roles[index];
        role.classList.remove("role-changing");
      }, 180);
    }, 3200);
  }

  function setupFilters() {
    document.querySelectorAll("[data-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        var filter = button.dataset.filter;
        document.querySelectorAll("[data-filter]").forEach(function (item) { item.classList.toggle("active", item === button); });
        document.querySelectorAll(".project[data-category]").forEach(function (project) {
          project.classList.toggle("is-hidden", filter !== "all" && !project.dataset.category.split(" ").includes(filter));
        });
        document.querySelectorAll(".project-group[data-group]").forEach(function (label) {
          var cards = document.querySelectorAll('.project[data-group="' + label.dataset.group + '"]');
          var hasVisibleCard = Array.prototype.some.call(cards, function (card) {
            return !card.classList.contains("is-hidden");
          });
          label.hidden = !hasVisibleCard;
        });
      });
    });
    document.querySelectorAll("[data-skill-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        var filter = button.dataset.skillFilter;
        document.querySelectorAll("[data-skill-filter]").forEach(function (item) { item.classList.toggle("active", item === button); });
        document.querySelectorAll(".skill-card[data-skill]").forEach(function (card) {
          var visible = filter === "all" || card.dataset.skill === filter || (filter === "frontend" && card.dataset.skill === "languages") || (filter === "backend" && card.dataset.skill === "languages");
          card.classList.toggle("is-hidden", !visible);
        });
      });
    });
  }

  function setupProjectModal() {
    var modal = document.getElementById("project-modal");
    var title = document.getElementById("modal-title");
    var content = document.getElementById("modal-content");
    if (!modal || !title || !content) return;
    function openProject(key) {
      var project = projects[key];
      if (!project) return;
      title.textContent = project.title;
      content.innerHTML = "<p>" + project.summary + "</p><h3>Problem</h3><p>" + project.problem + "</p><h3>Solution and implementation</h3><p>" + project.solution + "</p><h3>Engineering decisions</h3><ul>" + project.decisions.map(function (item) { return "<li>" + item + "</li>"; }).join("") + "</ul><p><strong>Stack:</strong> " + project.stack + "</p>";
      modal.showModal();
    }
    document.querySelectorAll("[data-project-open]").forEach(function (button) {
      button.addEventListener("click", function () { openProject(button.dataset.projectOpen); });
    });
    document.getElementById("modal-close").addEventListener("click", function () { modal.close(); });
    modal.addEventListener("click", function (event) {
      if (event.target === modal) modal.close();
    });
  }

  function setupTerminal() {
    var form = document.getElementById("terminal-form");
    var input = document.getElementById("terminal-input");
    var output = document.getElementById("terminal-output");
    if (!form || !input || !output) return;
    var history = [];
    var commands = {
      help: "Commands: about, skills, projects, pseudopy, fruituu, agriguard, cadet, wastelink, gian, education, achievements, contact, github, clear",
      about: "Marc is a Computer Science student and software developer focused on practical, offline-first systems.",
      skills: "TypeScript, JavaScript, Java, Python, SQL, React, Vite, Node.js, PostgreSQL, IndexedDB, Service Workers, Vitest.",
      projects: "Projects: PseudoPy, Fruit-Tuu Bites, AgriGuard, CaDeT, WasteLink PH, and GIAN. Use the project section for details.",
      pseudopy: projects.pseudopy.summary,
      fruituu: projects.fruituu.summary,
      agriguard: projects.agriguard.summary,
      cadet: projects.cadet.summary,
      wastelink: projects.wastelink.summary,
      gian: projects.gian.summary,
      education: "BS Computer Science at Pamantasan ng Cabuyao, College of Computing Studies.",
      achievements: "Champion of The Great Flavor Byte, the ACCS × Lucky Me Idea Noodling Competition, for AgriGuard.",
      contact: "Email: " + emailAddress,
      github: "https://github.com/marcreantaso"
    };
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var command = input.value.trim().toLowerCase();
      if (!command) return;
      history.push(command);
      output.insertAdjacentHTML("beforeend", "<p class=\"command\">$ " + command.replace(/[&<>]/g, "") + "</p>");
      if (command === "clear") output.innerHTML = "";
      else output.insertAdjacentHTML("beforeend", "<p class=\"" + (commands[command] ? "" : "error") + "\">" + (commands[command] || "Unknown command. Type help for available commands.") + "</p>");
      input.value = "";
      output.scrollTop = output.scrollHeight;
    });
    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowUp" && history.length) input.value = history[history.length - 1];
    });
  }

  function setupCommandPalette() {
    var palette = document.getElementById("command-palette");
    var openButton = document.getElementById("command-open");
    var input = document.getElementById("palette-input");
    var results = document.getElementById("palette-results");
    if (!palette || !openButton || !input || !results) return;
    var options = [
      ["About", "#about"], ["Projects", "#projects"], ["Skills", "#skills"], ["Awards", "#awards"], ["Terminal", "#terminal"], ["Contact", "#contact"]
    ];
    function render(query) {
      results.innerHTML = options.filter(function (option) { return option[0].toLowerCase().includes(query.toLowerCase()); }).map(function (option) {
        return "<button type=\"button\" data-target=\"" + option[1] + "\">" + option[0] + "</button>";
      }).join("");
      results.querySelectorAll("button").forEach(function (button) {
        button.addEventListener("click", function () { palette.close(); document.querySelector(button.dataset.target).scrollIntoView({ behavior: "smooth" }); });
      });
    }
    function openPalette() { palette.showModal(); input.value = ""; render(""); input.focus(); }
    openButton.addEventListener("click", openPalette);
    input.addEventListener("input", function () { render(input.value); });
    document.addEventListener("keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openPalette(); }
    });
  }

  function setupContact() {
    var form = document.getElementById("contact-form");
    var status = document.getElementById("form-status");
    var copyButton = document.getElementById("copy-email");
    if (form && status) form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var subject = encodeURIComponent(data.get("subject"));
      var body = encodeURIComponent("Name: " + data.get("name") + "\nEmail: " + data.get("email") + "\n\n" + data.get("message"));
      window.location.href = "mailto:" + emailAddress + "?subject=" + subject + "&body=" + body;
      status.textContent = "Your email client should open with the message prepared.";
    });
    if (copyButton) copyButton.addEventListener("click", function () {
      navigator.clipboard.writeText(emailAddress).then(function () {
        copyButton.setAttribute("aria-label", "Email copied");
        copyButton.setAttribute("title", "Email copied");
        setTimeout(function () {
          copyButton.setAttribute("aria-label", "Copy email");
          copyButton.setAttribute("title", "Copy email");
        }, 1800);
      }).catch(function () {
        window.location.href = "mailto:" + emailAddress;
      });
    });
  }

  function setupResearch() {
    var copyButton = document.getElementById("copy-citation");
    var citation = document.getElementById("citation-text");
    if (!copyButton || !citation || !navigator.clipboard) return;
    copyButton.addEventListener("click", function () {
      navigator.clipboard.writeText(citation.textContent).then(function () {
        copyButton.textContent = "Citation copied";
        window.setTimeout(function () { copyButton.textContent = "Copy citation"; }, 1800);
      }).catch(function () {
        copyButton.textContent = "Copy unavailable";
        window.setTimeout(function () { copyButton.textContent = "Copy citation"; }, 1800);
      });
    });
  }

  function setupGithub() {
    var grid = document.getElementById("github-grid");
    if (!grid) return;
    var repositoryDescriptions = {
      PseudoPy: "An offline-first pseudocode-to-Python translator for programming education.",
      "marcreantaso-porftfolio": "The source code for Marc Gian Reantaso's interactive developer portfolio.",
      CaDeT: "A career digital twin with explainable alignment and what-if planning.",
      AgriGuard: "A precision-agriculture platform for field monitoring, crop analysis, and alerts.",
      Scheduler: "A Progressive Web App for organizing schedules and tasks.",
      LibrarySystem: "A Java project for managing library records and lending workflows."
    };
    var controller = new AbortController();
    window.setTimeout(function () { controller.abort(); }, 7000);
    fetch("https://api.github.com/users/marcreantaso/repos?sort=updated&per_page=6", {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal
    }).then(function (response) {
      if (!response.ok) throw new Error("GitHub returned " + response.status);
      return response.json();
    }).then(function (repositories) {
      if (!Array.isArray(repositories) || repositories.length === 0) {
        grid.innerHTML = '<div class="card">No public repositories were returned right now. Visit <a href="https://github.com/marcreantaso">GitHub</a> to browse projects.</div>';
        return;
      }
      grid.innerHTML = repositories.map(function (repository) {
        var description = repository.description || repositoryDescriptions[repository.name] || "An open-source software project by Marc Gian Reantaso.";
        return '<article class="card github-card reveal visible"><h3>' + repository.name + '</h3><p>' + description.replace(/[&<>]/g, "") + '</p><div class="repo-meta"><span>' + (repository.language || "Mixed") + '</span><span>★ ' + repository.stargazers_count + '</span><span>⑂ ' + repository.forks_count + '</span></div><div class="links"><a href="' + repository.html_url + '">View repository <i class="pixel-arrow" aria-hidden="true"></i></a></div></article>';
      }).join("");
    }).catch(function (error) {
      grid.innerHTML = '<div class="card">GitHub activity is unavailable right now. <a href="https://github.com/marcreantaso">Open GitHub profile <i class="pixel-arrow" aria-hidden="true"></i></a></div>';
      console.warn("GitHub repositories could not be loaded.", error);
    });
  }

  function setupContributions() {
    var widget = document.getElementById("contribution-widget");
    var grid = document.getElementById("contribution-grid");
    var total = document.getElementById("contribution-total");
    var year = document.getElementById("contribution-year");
    var months = document.getElementById("contribution-months");
    var close = document.getElementById("contribution-close");
    var toggle = document.getElementById("contribution-toggle");
    var scroll = document.getElementById("contribution-scroll");
    var tooltip = document.getElementById("contribution-tooltip");
    var calendar = widget && widget.querySelector(".contribution-calendar");
    if (!widget || !grid || !total || !year || !months || !close || !toggle || !scroll || !tooltip || !calendar) return;

    var cellSize = parseFloat(getComputedStyle(calendar).getPropertyValue("--cell")) || 10;
    var gapSize = parseFloat(getComputedStyle(calendar).getPropertyValue("--gap")) || 3;

    function parseDate(value) { return new Date(value + "T00:00:00Z"); }
    function addDays(date, days) {
      var next = new Date(date.getTime());
      next.setUTCDate(next.getUTCDate() + days);
      return next;
    }
    function daysBetween(from, to) { return Math.round((to - from) / 86400000); }
    function formatDate(date) {
      return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
    }
    function setVisibility(isVisible) {
      widget.classList.toggle("is-hidden", !isVisible);
      toggle.classList.toggle("is-visible", !isVisible);
      toggle.setAttribute("aria-expanded", String(isVisible));
    }
    function showError(message) {
      widget.setAttribute("aria-busy", "false");
      total.textContent = "Unavailable";
      year.textContent = "GitHub activity";
      grid.classList.add("is-error");
      grid.innerHTML = '<p class="contribution-error">' + message + '</p>';
      months.innerHTML = "";
    }
    function hideTooltip() { tooltip.hidden = true; }
    function showTooltip(cell) {
      var date = parseDate(cell.dataset.date);
      var count = Number(cell.dataset.count) || 0;
      var level = Number(cell.dataset.level) || 0;
      tooltip.textContent = "";
      var heading = document.createElement("strong");
      heading.textContent = formatDate(date);
      var detail = document.createElement("span");
      detail.textContent = count + " contribution" + (count === 1 ? "" : "s") + " · intensity " + level + " of 4";
      tooltip.appendChild(heading);
      tooltip.appendChild(document.createElement("br"));
      tooltip.appendChild(detail);
      tooltip.hidden = false;

      var cellRect = cell.getBoundingClientRect();
      var left = cellRect.left + cellRect.width / 2 - tooltip.offsetWidth / 2;
      left = Math.max(4, Math.min(left, window.innerWidth - tooltip.offsetWidth - 4));
      var top = cellRect.top - tooltip.offsetHeight - 8;
      if (top < 4) top = cellRect.bottom + 8;
      tooltip.style.left = left + "px";
      tooltip.style.top = top + "px";
    }

    grid.addEventListener("mouseover", function (event) {
      var cell = event.target.closest ? event.target.closest(".contribution-cell") : null;
      if (cell) showTooltip(cell);
    });
    grid.addEventListener("mouseleave", hideTooltip);
    scroll.addEventListener("scroll", hideTooltip, { passive: true });

    function renderContributions(payload) {
      var contributions = Array.isArray(payload.contributions) ? payload.contributions.filter(function (item) {
        return item && /^\d{4}-\d{2}-\d{2}$/.test(item.date);
      }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }) : [];
      if (!contributions.length) {
        widget.setAttribute("aria-busy", "false");
        total.textContent = "0";
        year.textContent = "in the last year";
        grid.classList.add("is-error");
        grid.innerHTML = '<p class="contribution-error">No contribution data available for the last year.</p>';
        months.textContent = "";
        return;
      }

      var byDate = {};
      contributions.forEach(function (item) { byDate[item.date] = item; });
      var startDate = parseDate(contributions[0].date);
      var endDate = parseDate(contributions[contributions.length - 1].date);
      var leading = startDate.getUTCDay();
      var dayCount = daysBetween(startDate, endDate) + 1;
      var weeks = Math.ceil((leading + dayCount) / 7);
      var gridStart = addDays(startDate, -leading);

      calendar.style.setProperty("--weeks", String(weeks));
      grid.classList.remove("is-error");
      grid.textContent = "";
      months.textContent = "";
      hideTooltip();

      var sum = 0;
      for (var i = 0; i < weeks * 7; i += 1) {
        var date = addDays(gridStart, i);
        var key = date.toISOString().slice(0, 10);
        var inRange = i >= leading && i < leading + dayCount;
        var item = inRange ? byDate[key] : null;
        var count = item ? Math.max(0, Number(item.count) || 0) : 0;
        var level = item ? Math.max(0, Math.min(4, Number(item.level) || 0)) : 0;
        if (inRange) sum += count;

        var cell = document.createElement("span");
        cell.className = "contribution-cell level-" + level;
        cell.dataset.date = key;
        cell.dataset.count = String(count);
        cell.dataset.level = String(level);
        cell.setAttribute("role", "img");
        cell.setAttribute("aria-label", formatDate(date) + ": " + count + " contribution" + (count === 1 ? "" : "s") + ", intensity " + level + " of 4");
        grid.appendChild(cell);
      }

      var lastColumn = -4;
      for (var cursor = new Date(startDate.getTime()); cursor <= endDate; cursor = addDays(cursor, 1)) {
        if (cursor.getUTCDate() !== 1) continue;
        var column = Math.floor(daysBetween(gridStart, cursor) / 7);
        if (column - lastColumn < 2) continue;
        var label = document.createElement("span");
        label.textContent = cursor.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
        label.style.left = (column * (cellSize + gapSize)) + "px";
        months.appendChild(label);
        lastColumn = column;
      }

      total.textContent = sum.toLocaleString();
      year.textContent = "in the last year";
      widget.setAttribute("aria-busy", "false");
    }

    var controller = "AbortController" in window ? new AbortController() : null;
    var timeout = controller ? window.setTimeout(function () { controller.abort(); }, 8000) : null;
    fetch("https://github-contributions-api.jogruber.de/v4/marcreantaso?y=last", {
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (!response.ok) throw new Error("Contribution service returned " + response.status);
      return response.json();
    }).then(function (payload) {
      if (timeout) window.clearTimeout(timeout);
      renderContributions(payload);
    }).catch(function (error) {
      if (timeout) window.clearTimeout(timeout);
      showError('Live activity is temporarily unavailable. <a href="https://github.com/marcreantaso">Open GitHub <i class="pixel-arrow" aria-hidden="true"></i></a>');
      console.warn("GitHub contributions could not be loaded.", error);
    });

    close.addEventListener("click", function () {
      hideTooltip();
      setVisibility(false);
    });
    toggle.addEventListener("click", function () {
      setVisibility(true);
    });
  }

  function setupSpidermanScene() {
    var host = document.querySelector("[data-spiderman-scene]");
    if (!host || !("IntersectionObserver" in window)) return;
    var stage = host.querySelector(".spiderman-stage");
    var canvasHost = host.querySelector(".spiderman-canvas");
    if (!stage || !canvasHost) return;

    var supportsWebGL = false;
    try {
      var probe = document.createElement("canvas");
      supportsWebGL = Boolean(window.WebGLRenderingContext && (probe.getContext("webgl2") || probe.getContext("webgl")));
    } catch (error) {
      supportsWebGL = false;
    }
    if (!supportsWebGL) return;

    var reduceMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var started = false;
    var disposed = false;
    var cleanup = null;
    var observer = new IntersectionObserver(function (entries) {
      if (started || !entries.some(function (entry) { return entry.isIntersecting; })) return;
      started = true;
      observer.disconnect();
      import("./spiderman-scene.js").then(function (module) {
        if (disposed) return;
        return module.createSpiderManScene(canvasHost, { stage: stage, reduceMotion: reduceMotion }).then(function (disposeScene) {
          cleanup = disposeScene;
        });
      }).catch(function (error) {
        console.warn("3D scene could not be loaded; keeping the static fallback.", error);
      });
    }, { rootMargin: "200px" });
    observer.observe(host);

    window.addEventListener("pagehide", function () {
      disposed = true;
      if (cleanup) cleanup();
    }, { once: true });
  }

  setupImageAccessibility();
  setupTheme();
  setupMobileNavigation();
  setupProgressAndReveals();
  setupRoleText();
  setupFilters();
  setupProjectModal();
  setupTerminal();
  setupCommandPalette();
  setupContact();
  setupResearch();
  setupGithub();
  setupContributions();
  setupSpidermanScene();
}());
