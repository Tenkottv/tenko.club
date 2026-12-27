// The desktop currently uses inline button and style attributes. Keep inline
// script elements, external origins and forms blocked throughout staging.
const policy =
  "default-src 'none'; script-src 'self'; script-src-attr 'unsafe-inline'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** @param {number} status */
function empty(status) {
  return new Response(null, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** @param {Request} request @param {Env} env */
async function route(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    const response = empty(405);
    response.headers.set("Allow", "GET, HEAD");
    return response;
  }
  const { pathname } = new URL(request.url);
  try {
    if (pathname === "/api/health") {
      await env.DB.prepare("SELECT 1 FROM products LIMIT 1").first();
      return empty(204);
    }
    if (pathname === "/api" || pathname.startsWith("/api/")) return empty(404);
    return await env.ASSETS.fetch(request);
  } catch {
    console.error({ event: "binding_unavailable" });
    return empty(503);
  }
}

/** @satisfies {ExportedHandler<Env>} */
export default {
  /** @param {Request} request @param {Env} env */
  async fetch(request, env) {
    const source = await route(request, env);
    const response = new Response(source.body, source);
    const headers = response.headers;
    headers.set("Content-Security-Policy", policy);
    headers.set(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
    headers.set("X-Frame-Options", "DENY");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  },
};
