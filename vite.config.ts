import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/** Dev-only proxy options for the existing ASP.NET MVC site. */
const mvcProxy = (target: string, secure = true) => ({
  target,
  changeOrigin: true,
  secure,
  followRedirects: false,
  cookieDomainRewrite: { "*": "" },
  cookiePathRewrite: { "*": "/" },
  configure: (proxy: {
    on: (
      event: string,
      handler: (res: { headers: Record<string, unknown> }) => void,
    ) => void;
  }) => {
    proxy.on("proxyRes", (res) => {
      // The legacy site redirects to absolute URLs on its own host. Keep the browser on this dev origin so the cookies still apply.
      const location = res.headers["location"];
      if (typeof location === "string" && location.startsWith(target))
        res.headers["location"] = location.slice(target.length) || "/";
      const cookies = res.headers["set-cookie"];
      if (Array.isArray(cookies))
        res.headers["set-cookie"] = cookies.map((cookie: string) =>
          cookie.replace(/;\s*secure/i, ""),
        );
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const liveSite = env.MVC_PROXY_TARGET || env.VITE_LIVE_ORIGIN || "https://www.skycinemaskw.com";
  // Dev only. DEV_ALLOW_INVALID_CERT=true lets the dev proxy talk to a server whose https certificate has expired.
  const secure = env.DEV_ALLOW_INVALID_CERT !== "true";

  return {
    base: "/test/",
    plugins: [react()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      proxy: {
        // The ASMX web services (movies, showtimes, seat plan), same-origin from the browser so there is no CORS or certificate error.
        "/WSVistaWebClientJSON": mvcProxy(liveSite, secure),
        "/api": env.API_PROXY_TARGET || "http://localhost:5192",
        // Read-only: the public film page, from which the trailer id is read (api/trailer.ts).
        // Read-only: the home page, from which the active hero banners and the film each one opens are read (api/banners.ts).
        "/__home": { ...mvcProxy(liveSite, secure), rewrite: () => "/" },
        "/movie-information": mvcProxy(liveSite, secure),
        // The legacy site redirects between these pages (login -> payment -> gateway request -> confirmation). The paths are
        // case-sensitive: the server redirects to lower-case /payment/knetrequest, the gateway returns to /Payment/....
        ...(env.MVC_PROXY_TARGET &&
          Object.fromEntries(
            ["/book-now", "/booknow", "/payment", "/Payment", "/foodandbeverage", "/confirmation", "/error", "/Error", "/register", "/login", "/my-account", "/moviecard", "/rechargeconfirmation", "/contact-us", "/captcha.ashx"].map((path) => [
              path,
              mvcProxy(env.MVC_PROXY_TARGET as string, secure),
            ]),
          )),
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: "./src/test/setup.ts",
    },
  };
});
