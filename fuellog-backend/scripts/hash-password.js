// Usage: node scripts/hash-password.js
// Prompts for a password (hidden) and prints a bcrypt hash (10 rounds, same as the app).
// Run this on YOUR machine. Never share the password or the hash.
const bcrypt   = require('bcrypt');
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
rl._writeToOutput = (s) => { if (s.includes('Password')) process.stdout.write(s); };
rl.question('Password: ', async (pw) => {
  rl.close();
  console.log('\n');
  if (!pw || pw.length < 12) { console.error('Use at least 12 characters for the admin password.'); process.exit(1); }
  console.log(await bcrypt.hash(pw, 10));
});
