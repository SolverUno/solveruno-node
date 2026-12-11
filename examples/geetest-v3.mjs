// solver.uno: geetest-v3 example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/geetest-v3.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('geetest-v3', {
  websiteURL: 'https://example.com/login',
  gt: '022397c99c9f646f6477822485f30404',
  challenge: 'a66f31a53a4ab5e4b0e5e7e5b8d1e4c2',
});

console.log(JSON.stringify(task.solution, null, 2));
