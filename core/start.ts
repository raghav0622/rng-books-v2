import { LoginPage } from "./auth/loginFile";
import { followSignIn, getSignIn } from "./auth/signIn";
import { companiesOf } from "./company/list";
import { firebase, hasFirebase } from "./firebase";
import { readPlace } from "./navigation/place";
import { openYear } from "./year/sessions";

/**
 * Runs once, as soon as the app's files are in: the sign-in is checked, and the
 * books the address asks for are read from this device, while the first screen
 * is still being made ready.
 */
if (typeof window !== "undefined" && hasFirebase) {
  const { auth, db } = firebase();
  followSignIn(auth, db);
  const { person } = getSignIn();
  if (person) {
    const place = readPlace(window.location.pathname);
    if (place.page === "companies") companiesOf(person.id);
    if (place.page === "year" || place.page === "book") openYear(person.id, place.yearId, db);
  } else {
    LoginPage.fetch().catch(() => undefined);
  }
}
