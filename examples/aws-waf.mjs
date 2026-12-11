// solver.uno: aws-waf example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/aws-waf.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('aws-waf', {
  websiteURL: 'https://example.com/login',
  websiteKey: 'AQIDAHjcYuXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  iv: 'CgAFRjIwXXXXXXXX',
  context: 'zPT0jOl1XXXXXXXXXXXXXXXXXXXXXXXX',
});

console.log(JSON.stringify(task.solution, null, 2));
