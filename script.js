(function () {
  "use strict";

  var root = document.documentElement;
  var button = document.getElementById("theme");
  var mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function getCurrentTheme() {
    var selectedTheme = root.getAttribute("data-theme");
    return selectedTheme || (mediaQuery.matches ? "dark" : "light");
  }

  function updateButtonLabel() {
    button.textContent = getCurrentTheme() === "dark" ? "Light mode" : "Dark mode";
  }

  function loadSavedTheme() {
    try {
      var savedTheme = localStorage.getItem("theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        root.setAttribute("data-theme", savedTheme);
      }
    } catch (error) {
      // Theme preference remains usable when storage is unavailable.
    }
  }

  function toggleTheme() {
    var nextTheme = getCurrentTheme() === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", nextTheme);

    try {
      localStorage.setItem("theme", nextTheme);
    } catch (error) {
      // The selected theme still applies for the current page view.
    }

    updateButtonLabel();
  }

  loadSavedTheme();
  updateButtonLabel();
  button.addEventListener("click", toggleTheme);
}());
