import { go } from "./address";

const router = {
  push: (href: string) => go(href),
  replace: (href: string) => go(href, { replace: true }),
};

/** Opens pages from code. Always the same object, so it never makes an effect run again. */
export const useRouter = () => router;
