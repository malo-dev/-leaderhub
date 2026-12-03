// ROUTER — maps "METHOD /path/:param" to a handler function.
// Each module (src/modules/*) declares its routes with router.get(), .post()...

import type { SessionUser } from "../modules/users/service";

export type Context = {
  req: Request;
  url: URL;
  /** Values of the ":name" parts of the route path. */
  params: Record<string, string>;
  /** The logged-in user. Always set when the route is not public. */
  user: SessionUser;
  sessionId: string;
  ip: string;
};

export type Handler = (ctx: Context) => Response | Promise<Response>;

export type RouteOptions = {
  /** No login needed (the default is: login required). */
  public?: boolean;
  /** Only these roles may call the route. */
  roles?: string[];
};

type Route = {
  method: string;
  path: string;
  segments: string[];
  handler: Handler;
  options: RouteOptions;
};

export class Router {
  readonly routes: Route[] = [];

  private add(method: string, path: string, handler: Handler, options: RouteOptions = {}) {
    this.routes.push({ method, path, segments: path.split("/"), handler, options });
  }

  get(path: string, handler: Handler, options?: RouteOptions) {
    this.add("GET", path, handler, options);
  }
  post(path: string, handler: Handler, options?: RouteOptions) {
    this.add("POST", path, handler, options);
  }
  patch(path: string, handler: Handler, options?: RouteOptions) {
    this.add("PATCH", path, handler, options);
  }
  delete(path: string, handler: Handler, options?: RouteOptions) {
    this.add("DELETE", path, handler, options);
  }

  /**
   * Finds the route for a request. When the path exists but not with this
   * method, `allowed` lists the methods that do (for a 405 answer).
   */
  match(method: string, pathname: string) {
    const parts = pathname.split("/");
    const allowed: string[] = [];

    for (const route of this.routes) {
      const params = matchSegments(route.segments, parts);
      if (!params) continue;
      if (route.method === method) return { route, params, allowed };
      allowed.push(route.method);
    }

    return { route: null, params: {}, allowed };
  }
}

function matchSegments(pattern: string[], parts: string[]) {
  if (pattern.length !== parts.length) return null;

  const params: Record<string, string> = {};

  for (let i = 0; i < pattern.length; i++) {
    const expected = pattern[i]!;
    const actual = parts[i]!;

    if (expected.startsWith(":")) {
      if (!actual) return null;
      params[expected.slice(1)] = decodeURIComponent(actual);
    } else if (expected !== actual) {
      return null;
    }
  }

  return params;
}
