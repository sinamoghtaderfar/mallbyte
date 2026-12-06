// Parser-blocking, same-origin bootstrap shared with the React selector.
// Keep this independent of auth, application chunks and API availability.
(() => {
  if (window.mallbyteAppearance) return;
  const key = "mallbyte.appearance";
  const root = document.documentElement;
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  // Own this node. React hoists declarative metadata keyed by its content.
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  document.head.append(meta);
  const normalize = value => value === "dark" || value === "light" ? value : "system";
  const read = () => {
    try { return normalize(localStorage.getItem(key)); }
    catch { return "system"; }
  };

  function apply(preference) {
    const theme = preference === "system" ? (media?.matches ? "dark" : "light") : preference;
    if (root.dataset.appearance === preference && root.dataset.theme === theme) return;
    root.dataset.appearance = preference;
    root.dataset.theme = theme;
    meta.setAttribute("content", theme === "dark" ? "#141312" : "#f7f5f0");
    window.dispatchEvent(new Event("mallbyte:appearance"));
  }

  window.mallbyteAppearance = {
    select(value) {
      const preference = normalize(value);
      try { localStorage.setItem(key, preference); } catch { /* Use an in-memory preference. */ }
      apply(preference);
    },
  };
  apply(read());
  media?.addEventListener("change", () => {
    if (root.dataset.appearance === "system") apply("system");
  });
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) apply(read());
  });
})();
