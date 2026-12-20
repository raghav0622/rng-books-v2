/**
 * Upload the security rules to Firebase.
 *
 *   npm run rules:check    check the rules with Firebase, upload nothing
 *   npm run rules:deploy   upload firestore.rules, its indexes and storage.rules
 *
 * Uses the Firebase login of this computer (npx firebase-tools login).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const OLD_APP_PROJECT = "rng-books-test";
const check = process.argv.includes("--check");

const stop = (message) => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

const project = JSON.parse(readFileSync(".firebaserc", "utf8")).projects?.default;
if (!/^[a-z0-9-]+$/.test(project ?? "")) {
  stop("No project is set in .firebaserc.");
}
if (project === OLD_APP_PROJECT) {
  stop(`${project} is the old app's project. Its rules are never changed from here.`);
}
// The app and its rules must point at the same project.
if (existsSync(".env.local")) {
  const inApp = readFileSync(".env.local", "utf8")
    .match(/^NEXT_PUBLIC_FIREBASE_PROJECT_ID=(.*)$/m)?.[1]
    .trim()
    .replace(/^["']|["']$/g, "");
  if (inApp && inApp !== project) {
    stop(`.env.local uses ${inApp}, but .firebaserc uses ${project}. Make them the same first.`);
  }
}

console.log(`${check ? "Checking" : "Uploading"} rules: ${project}`);

// One by one: Storage may not be switched on yet, and must not hold back Firestore.
const parts = [
  { name: "Firestore", only: "firestore" },
  { name: "Storage", only: "storage", hint: `Is Storage switched on? https://console.firebase.google.com/project/${project}/storage` },
];
const failed = parts.filter(({ name, only }) => {
  console.log(`\n--- ${name} ---`);
  const command = `npx --yes firebase-tools@16 deploy --only ${only} --project ${project} --non-interactive${check ? " --dry-run" : ""}`;
  return spawnSync(command, { stdio: "inherit", shell: true }).status !== 0;
});

console.log("");
parts.forEach((part) => {
  const bad = failed.includes(part);
  console.log(`${bad ? "✗" : "✓"} ${part.name}: ${bad ? "failed" : check ? "rules are fine" : "uploaded"}`);
  if (bad && part.hint) console.log(`  ${part.hint}`);
});
if (failed.length) {
  console.log(`
If it says 403 or "permission", this computer is signed in to Firebase with another account:
  npx firebase-tools login:list              see the accounts
  npx firebase-tools login:use EMAIL         use another one for this folder
  npx firebase-tools login:add               add the account that owns ${project}`);
}
process.exit(failed.length ? 1 : 0);
