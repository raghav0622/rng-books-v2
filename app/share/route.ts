// Shared files are taken by the service worker (core/pwa/sw.js). This answers only
// when it was not running: the app opens and asks for the file again.
export const POST = () => new Response(null, { status: 303, headers: { Location: "/?do=shared" } });
export const GET = POST;
