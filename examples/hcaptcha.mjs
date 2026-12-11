// solver.uno: hcaptcha example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/hcaptcha.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('hcaptcha', {
  websiteURL: 'https://example.com/login',
  websiteKey: '00000000-0000-0000-0000-000000000000',
});

console.log(JSON.stringify(task.solution, null, 2));
