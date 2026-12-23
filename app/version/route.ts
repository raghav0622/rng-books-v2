// Made at build time: an open app compares it with its own to see a new version.
export const dynamic = "force-static";
export const GET = () => new Response(process.env.NEXT_PUBLIC_BUILD ?? "", { headers: { "content-type": "text/plain" } });
