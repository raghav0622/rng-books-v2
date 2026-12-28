import { fetchForm } from "@/rng-form";
import { ownFile } from "../navigation/ownFile";

/** The login page, together with its form. Only a device nobody has signed in on needs these files. */
export const LoginPage = ownFile<object>(async () => {
  const [file] = await Promise.all([import("./LoginPage"), fetchForm()]);
  return { default: file.LoginPage };
});
