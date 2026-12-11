// solver.uno: mtcaptcha example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/mtcaptcha.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('mtcaptcha', {
  websiteURL: 'https://example.com/login',
  websiteKey: 'MTPublic-XXXXXXXXX',
});

console.log(JSON.stringify(task.solution, null, 2));
