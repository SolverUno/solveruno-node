// solver.uno: recaptcha-mobile example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/recaptcha-mobile.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('recaptcha-mobile', {
  appPackageName: 'com.example.app',
  appKey: '6LcXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  appAction: 'login',
});

console.log(JSON.stringify(task.solution, null, 2));
