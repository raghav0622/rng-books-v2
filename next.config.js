const path = require("path");
const readers = require("./scripts/copy-readers")();

// One name for this build. Kept in the environment because Next reads this file
// again in its worker processes.
const BUILD = (process.env.RNG_BUILD =
  process.env.RNG_BUILD || process.env.VERCEL_DEPLOYMENT_ID || Date.now().toString(36));

/** Lists every file of the app, so the service worker can keep all of it for offline use. */
class AppFilesPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap("AppFiles", (compilation) => {
      const { Compilation, sources } = compiler.webpack;
      compilation.hooks.processAssets.tap(
        { name: "AppFiles", stage: Compilation.PROCESS_ASSETS_STAGE_REPORT },
        (assets) => {
          const files = Object.keys(assets)
            .filter((name) => name.startsWith("static/") && !name.endsWith(".map"))
            .map((name) => "/_next/" + name);
          compilation.emitAsset(`static/app-files-${BUILD}.json`, new sources.RawSource(JSON.stringify(files)));
        }
      );
    });
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  env: { NEXT_PUBLIC_BUILD: BUILD, NEXT_PUBLIC_PDF_READER: readers.pdf, NEXT_PUBLIC_TEXT_READER: readers.text },
  poweredByHeader: false,
  // Private books: no search engine lists, caches or quotes any address here.
  // There is no robots.txt block on purpose: a crawler kept out never sees this.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
    // The version is in the address: these files never change.
    { source: "/readers/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
  // Lets a production build run next to `next dev` without sharing .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Every page is drawn in the browser (screens/AppPages.tsx); the server sends
  // one empty frame for all of them, ready at the edge for any address.
  rewrites: async () => [{ source: "/company/:path*", destination: "/" }],
  // `next dev` forgets a page after a minute and compiles it again. Keep them.
  onDemandEntries: { maxInactiveAge: 60 * 60 * 1000, pagesBufferLength: 40 },
  // The icons are made with our own light block (components/ui).
  turbopack: { resolveAlias: { "@mui/material/utils": "./components/ui/muiUtils.tsx" } },
  modularizeImports: {
    "@mui/icons-material": {
      transform: "@mui/icons-material/{{member}}",
    },
  },
  webpack: (config, { isServer, dev }) => {
    config.resolve.alias["@mui/material/utils$"] = path.join(__dirname, "components/ui/muiUtils.tsx");
    if (!isServer) {
      config.output.globalObject = "self";
      if (!dev) config.plugins.push(new AppFilesPlugin());
    }
    return config;
  },
};

module.exports = nextConfig;
