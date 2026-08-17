/** SPA compatibility: re-attach page listeners when the DOM changes or the
 *  History API is used (client-side navigation), so selection capture keeps
 *  working on React/Vue/Angular apps that never do a full page load. */

type Hook = () => void;

export function hookSpa(init: Hook): () => void {
  let scheduled = false;
  const run = () => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      init();
    }, 250);
  };

  const observer = new MutationObserver(run);
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  const patch = (method: "pushState" | "replaceState") => {
    const original = history[method].bind(history);
    history[method] = ((...args: Parameters<History["pushState"]>) => {
      const result = original(...args);
      run();
      return result;
    }) as History["pushState"];
  };
  patch("pushState");
  patch("replaceState");
  window.addEventListener("popstate", run);

  return () => {
    observer.disconnect();
    window.removeEventListener("popstate", run);
  };
}
