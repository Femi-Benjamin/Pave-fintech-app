/* Applies the saved theme before the first paint. External file because the
   Content-Security-Policy (script-src 'self') blocks inline scripts. */
(function () {
  try {
    var t = localStorage.getItem("theme");
    var dark =
      t === "dark" ||
      (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    }
  } catch (e) {}
})();
