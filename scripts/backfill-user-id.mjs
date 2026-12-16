/**
 * Backfill missing userId on company / fy / fy subcollections.
 *
 * Dry-run (default):
 *   node scripts/backfill-user-id.mjs
 *
 * Apply updates:
 *   node scripts/backfill-user-id.mjs --write
 *
 * Requires Application Default Credentials (e.g. GOOGLE_APPLICATION_CREDENTIALS)
 * and access to the Firebase project.
 */
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const WRITE = process.argv.includes("--write");

function missingUserId(data) {
  const userId = data?.userId;
  return typeof userId !== "string" || userId.trim() === "";
}

function initDb() {
  if (!getApps().length) {
    initializeApp();
  }
  return getFirestore();
}

async function main() {
  const db = initDb();
  const pending = [];
  const orphans = [];

  const companies = await db.collection("company").get();
  for (const doc of companies.docs) {
    const data = doc.data();
    if (missingUserId(data)) {
      orphans.push({ path: doc.ref.path, reason: "company has no userId" });
    }
  }

  const fySnap = await db.collection("fy").get();
  for (const fyDoc of fySnap.docs) {
    const fyData = fyDoc.data();
    let fyUserId = fyData.userId;
    if (missingUserId(fyData)) {
      const companySnap = fyData.companyId
        ? await db.collection("company").doc(String(fyData.companyId)).get()
        : null;
      const fromCompany =
        companySnap?.exists && !missingUserId(companySnap.data())
          ? companySnap.data().userId
          : null;
      if (fromCompany) {
        pending.push({
          path: fyDoc.ref.path,
          userId: fromCompany,
          source: "company",
        });
        fyUserId = fromCompany;
      } else {
        orphans.push({ path: fyDoc.ref.path, reason: "fy has no userId and company missing" });
        continue;
      }
    }

    for (const sub of ["accounts", "ledgers", "groups", "vouchers", "entries"]) {
      const subSnap = await fyDoc.ref.collection(sub).get();
      for (const child of subSnap.docs) {
        if (!missingUserId(child.data())) {
          continue;
        }
        if (missingUserId(fyData) && !fyUserId) {
          orphans.push({
            path: child.ref.path,
            reason: "child missing userId and fy header has none",
          });
          continue;
        }
        pending.push({
          path: child.ref.path,
          userId: fyUserId,
          source: "fy",
        });
      }
    }
  }

  console.log(
    `Backfill userId (${WRITE ? "WRITE" : "dry-run"}): ${pending.length} update(s), ${orphans.length} orphan(s).`
  );
  pending.slice(0, 50).forEach((row) => {
    console.log(`  would set userId on ${row.path} from ${row.source}`);
  });
  if (pending.length > 50) {
    console.log(`  ... and ${pending.length - 50} more`);
  }
  orphans.forEach((row) => {
    console.log(`  ORPHAN ${row.path}: ${row.reason}`);
  });

  if (!WRITE) {
    console.log("\nRe-run with --write to apply updates.");
    return;
  }

  const batchSize = 400;
  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = db.batch();
    pending.slice(i, i + batchSize).forEach((row) => {
      batch.update(db.doc(row.path), { userId: row.userId });
    });
    await batch.commit();
  }
  console.log(`Applied ${pending.length} update(s).`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});