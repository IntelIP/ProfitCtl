// Run in the head so the palette matches the browser setting before the first paint.
(() => {
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const render = () => document.documentElement.classList.toggle("dark", darkQuery.matches);
  render();
  darkQuery.addEventListener("change", render);
  addEventListener("pageshow", (event) => { if (event.persisted) render(); });
})();
