export function createLabHost({ root, load, context, showError }) {
  let latest=null, active = null, generation = 0, closed = false;
  const sessions = new Map();
  function clear() {
    active?.dispose();
    active = null;
    root.replaceChildren();
  }
  async function visit(route) {
    if (closed) return;
    latest=route;
    if (active?.lab === route.lab) {
      active.updateRoute?.(route);
      return;
    }
    const token = ++generation;
    clear();
    if (route.lab === 'missing') { showError(root); return; }
    const current = () => !closed && token === generation;
    try {
      const module = await load(route.lab);
      if (!current()) return;
      if (!sessions.has(route.lab)) sessions.set(route.lab, module.createSession());
      const mounted = module.mount(root, { ...context, route, session: sessions.get(route.lab), current });
      if (!current()) { mounted.dispose(); return; }
      active = { ...mounted, lab: route.lab };
    } catch (error) {
      if (current()) { clear(); showError(root, error); }
    }
  }
  return {
    visit, retry(){if(!closed&&latest){clear();return visit(latest);}}, dispose() {
      if (closed) return;
      closed = true; generation++; clear(); sessions.clear();
    }
  };
}
