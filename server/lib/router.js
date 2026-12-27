/** Maps "METHOD /path/:param" patterns to handlers. */
export function createRouter() {
  const routes = [];
  return {
    add(method, pattern, handler, options = {}) {
      const names = [];
      const source = pattern.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)'; });
      routes.push({ method, regex: new RegExp(`^${source}$`), names, handler, options });
    },
    match(method, path) {
      let pathExists = false;
      for (const route of routes) {
        const found = route.regex.exec(path);
        if (!found) continue;
        pathExists = true;
        if (route.method !== method) continue;
        const params = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(found[i + 1])]));
        return { ...route, params };
      }
      return pathExists ? 'method-not-allowed' : null;
    },
  };
}
