import admin from 'firebase-admin';
import { readFileSync } from 'fs';

// Path to your JSON key (place in root)
const serviceAccount = JSON.parse(readFileSync('./serviceAccountKey.json', 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Set role for a UID (run: node scripts/setRole.js --uid <uid> --role company)
const args = process.argv.slice(2);
const uid = args[args.indexOf('--uid') + 1];
const role = args[args.indexOf('--role') + 1];

if (uid && role) {
  admin.auth().setCustomUserClaims(uid, { role }).then(() => {
    console.log(`✅ Role '${role}' set for UID ${uid}`);
    process.exit(0);
  }).catch(err => {
    console.error('❌ Error setting role:', err.message);
    process.exit(1);
  });
} else {
  console.log('Usage: node scripts/setRole.js --uid <uid> --role company');
  console.log('Example: node scripts/setRole.js --uid "abc123" --role admin');
}