// solver.uno: turnstile example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/turnstile.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('turnstile', {
  websiteURL: 'https://example.com/login',
  websiteKey: '0x4AAAAAAAXXXXXXXXXXXXXX',
});

console.log(JSON.stringify(task.solution, null, 2));
