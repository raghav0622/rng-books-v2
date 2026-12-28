import createCache from "@emotion/cache";

/** Every style of the app goes into the page through this one. */
export const cache = createCache({ key: "mui" });
