// solver.uno: imperva example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/imperva.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('imperva', {
  websiteURL: 'https://example.com/login',
  scriptUrl: 'https://example.com/_Incapsula_Resource?SWJIYLWA=XXXXXXXXXXXXXXXX',
  cookies: 'visid_incap_XXXXXXX=XXXXXXXX; incap_ses_XXX_XXXXXXX=XXXXXXXX',
  proxy: 'http://user:pass@203.0.113.10:8080',
});

console.log(JSON.stringify(task.solution, null, 2));
