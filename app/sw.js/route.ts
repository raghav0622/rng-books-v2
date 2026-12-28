import { readFileSync } from "node:fs";
import { join } from "node:path";

// The service worker with this build's name in it, so the browser itself sees every new deployment.
export const dynamic = "force-static";
export const GET = () =>
  new Response(readFileSync(join(process.cwd(), "core/pwa/sw.js"), "utf8").replace("__BUILD__", process.env.NEXT_PUBLIC_BUILD ?? ""), {
    headers: { "content-type": "application/javascript; charset=utf-8" },
  });
