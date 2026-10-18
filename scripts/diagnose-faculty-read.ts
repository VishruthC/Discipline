/**
 * Diagnostic: reproduce the faculty case-read failure against the LIVE
 * Firestore rules, using a real Firebase Web SDK session (a minted custom
 * token), exactly as the browser would.
 *
 * Read-only. Nothing is written.
 */
import { resolve } from 'path';
import { readFileSync } from 'fs';
import { createSign } from 'crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import * as dotenv from 'dotenv';
import { initializeApp as initClientApp } from 'firebase/app';
import { getAuth as getClientAuth, signInWithCustomToken } from 'firebase/auth';
import { getFirestore as getClientFirestore, collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';

dotenv.config();

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID as string;
const CLIENT_CONFIG = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const TEST_UID = 'faculty-read-diagnostic-uid';
const TEST_IDENTIFIER = 'FAC-DIAGNOSTIC';

/** firebase-admin 14 no longer exposes getAccessToken, so sign the key directly. */
async function mintAccessToken(): Promise<string> {
  const key = JSON.parse(readFileSync(resolve(process.cwd(), 'serviceAccountKey.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signer.sign(key.private_key, 'base64url')}`,
    }).toString(),
  });
  const body: any = await res.json();
  if (!body.access_token) throw new Error(`token: ${JSON.stringify(body)}`);
  return body.access_token;
}

async function main() {
  // ── 1. Is a ruleset even deployed? ──────────────────────────────────────
  const adminApp = initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) }, 'admin');
  const adminAuth = getAuth(adminApp);

  try {
    const token = await adminAuth.createCustomToken(TEST_UID, {
      role: 'faculty',
      identifier: TEST_IDENTIFIER,
    });
    console.log('Minted a faculty custom token for the diagnostic session.\n');
    await runClientChecks(token);
  } catch (err: any) {
    console.error('Could not mint a custom token:', err?.message || err);
  }

  // ── 2. What does the Rules API say is deployed? ─────────────────────────
  console.log('\n── Deployed rules (Rules API) ──');
  const accessToken = await mintAccessToken();
  const rulesUrl = `https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/releases/cloud.firestore`;
  try {
    const res = await fetch(rulesUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (res.ok) {
      const body: any = await res.json();
      const ruleset = body.rulesetName;
      console.log(`  active release : ${body.name}`);
      console.log(`  ruleset        : ${ruleset}`);
      const setUrl = `https://firebaserules.googleapis.com/v1/${ruleset}`;
      const setRes = await fetch(setUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (setRes.ok) {
        const set: any = await setRes.json();
        console.log('  ---- deployed firestore.rules ----');
        console.log((set.source?.files?.[0]?.content || '(unreadable)').split('\n').slice(0, 200).join('\n'));
      } else {
        console.log(`  ruleset fetch failed: ${setRes.status}`);
      }
    } else {
      console.log(`  ${res.status} ${res.statusText} — the service account cannot read the ruleset`);
    }
  } catch (err: any) {
    console.log(`  Rules API unreachable: ${err?.message || err}`);
  }
}

async function runClientChecks(customToken: string) {
  const app = initClientApp(CLIENT_CONFIG, 'client');
  const auth = getClientAuth(app);
  const db = getClientFirestore(app);

  console.log('── Live reads as a signed-in FACULTY user ──');

  const cred = await signInWithCustomToken(auth, customToken);
  console.log(`  signed in as uid=${cred.user.uid}`);

  // a) a collection every authenticated user may read -> proves the session works
  await attempt('categories (rule: isAuthenticated)', () => getDocs(collection(db, 'categories')));
  await attempt('users (rule: isAuthenticated)', () => getDocs(collection(db, 'users')));

  // b) the exact read the faculty screens perform today
  await attempt('cases — UNFILTERED collection read (what the app does now)', () =>
    getDocs(collection(db, 'cases'))
  );

  // c) a query constrained to the reporter, which Firestore can prove is allowed
  await attempt('cases — where reportedBy == uid', () =>
    getDocs(query(collection(db, 'cases'), where('reportedBy', '==', TEST_UID)))
  );
  await attempt('cases — where reported_by == uid', () =>
    getDocs(query(collection(db, 'cases'), where('reported_by', '==', TEST_UID)))
  );
  await attempt('cases — single doc by id', () => getDoc(doc(db, 'cases', 'nyPE19yCrtrXRUbmJQL2')));
  await attempt('cases — where reportedBy == identifier', () =>
    getDocs(query(collection(db, 'cases'), where('reportedBy', '==', TEST_IDENTIFIER)))
  );
}

async function attempt(label: string, fn: () => Promise<any>) {
  try {
    const snap = await fn();
    const size = snap?.size ?? (snap?.exists ? 1 : 0);
    console.log(`  ALLOWED  ${label}  → ${size} result(s)`);
  } catch (err: any) {
    console.log(`  DENIED   ${label}  → ${err?.code || ''} ${err?.message || err}`);
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Failed:', err?.message || err);
    process.exit(1);
  }
);