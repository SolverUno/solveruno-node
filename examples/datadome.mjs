// solver.uno: datadome example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/datadome.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('datadome', {
  websiteURL: 'https://example.com/login',
  captchaUrl: 'https://geo.captcha-delivery.com/captcha/?initialCid=xxxxxxxx',
  proxy: 'http://user:pass@203.0.113.10:8080',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
});

console.log(JSON.stringify(task.solution, null, 2));
