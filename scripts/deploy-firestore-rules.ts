/**
 * Deploy firestore.rules to the live project through the Firebase Rules REST
 * API (equivalent to `firebase deploy --only firestore:rules`).
 *
 * Usage: npm run deploy:rules
 *
 * Authenticates with the service account key by signing its own JWT, so no
 * Firebase CLI or interactive login is required. It reads the rules straight
 * from ./firestore.rules — nothing is hardcoded here.
 */
import { readFileSync } from 'fs';
import { createSign } from 'crypto';
import { resolve } from 'path';
import * as dotenv from 'dotenv';

dotenv.config();

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID as string;
const RULES_FILE = resolve(process.cwd(), 'firestore.rules');
// cloud-platform alone covers the Rules API. Requesting the narrower
// firebaserules scope makes the token endpoint answer with an id_token instead
// of an access_token, which cannot call the API.
const SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

interface KeyFile {
  project_id: string;
  client_email: string;
  private_key: string;
}

/** Exchange the service account's signed assertion for an OAuth access token. */
async function accessToken(key: KeyFile, scope: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: key.client_email,
      scope,
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');

  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const assertion = `${header}.${claims}.${signer.sign(key.private_key, 'base64url')}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
  });

  const body: any = await res.json();
  if (!res.ok || !body.access_token) {
    throw new Error(`Token exchange failed (${res.status}): ${body.error_description || body.error}`);
  }
  return body.access_token;
}

async function rulesRequest(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`https://firebaserules.googleapis.com/v1/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let body: any = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    const detail = body?.error?.message || body?.raw || res.statusText;
    const err: any = new Error(`${res.status} — ${detail}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

async function main() {
  const key: KeyFile = JSON.parse(readFileSync(resolve(process.cwd(), 'serviceAccountKey.json'), 'utf8'));
  if (key.project_id !== PROJECT_ID) {
    throw new Error(
      `Key belongs to project "${key.project_id}" but .env points at "${PROJECT_ID}". Refusing to deploy.`
    );
  }

  const token = await accessToken(key, SCOPE);
  console.log('Authenticated to the Firebase Rules API.\n');

  // 1. Upload the rules as a new immutable ruleset.
  const ruleset = await rulesRequest(`projects/${PROJECT_ID}/rulesets`, token, {
    method: 'POST',
    body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content: readFileSync(RULES_FILE, 'utf8') }] } }),
  });
  console.log(`Created ruleset ${ruleset.name}`);

  // 2. Point the firestore release at it. A project that has never released
  //    rules has no `cloud.firestore` release yet, which must be created with
  //    POST rather than updated with PUT.
  const releaseName = `projects/${PROJECT_ID}/releases/cloud.firestore`;
  let release;
  try {
    release = await rulesRequest(`projects/${PROJECT_ID}/releases/cloud.firestore?updateMask=rulesetName`, token, {
      method: 'PUT',
      body: JSON.stringify({ name: releaseName, rulesetName: ruleset.name }),
    });
    console.log(`Updated release ${release.name} → ${release.rulesetName}`);
  } catch (err: any) {
    if (err.status !== 404) throw err;
    release = await rulesRequest(`projects/${PROJECT_ID}/releases`, token, {
      method: 'POST',
      body: JSON.stringify({ name: releaseName, rulesetName: ruleset.name }),
    });
    console.log(`Created release ${release.name} → ${release.rulesetName}`);
  }

  console.log(`\nDeployed firestore.rules to ${PROJECT_ID}.`);
  console.log('Rules normally take effect within a few seconds.');
}

main().catch((err) => {
  console.error('\nDeployment failed:', err.message);
  if (err.status === 403) {
    console.error(
      'The service account can upload rulesets but cannot change which ruleset a release uses.\n' +
        'Run this once from a machine with a signed-in Google account:\n' +
        '  npx firebase-tools login\n' +
        `  npx firebase-tools deploy --only firestore:rules --project ${PROJECT_ID}\n` +
        '\nThe rules file in this repository is already the corrected version.'
    );
  }
  process.exit(1);
});