// Runs before first paint so a saved dark theme does not flash white.
(() => {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch { /* storage can be blocked */ }
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
})();
