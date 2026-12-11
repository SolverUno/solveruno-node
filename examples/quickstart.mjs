// solver.uno quick start: one Turnstile solve with a free sandbox key.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/quickstart.mjs
import { Client, SolverUnoError } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
try {
  const task = await client.solve('turnstile', {
    websiteURL: 'https://example.com/login',
    websiteKey: '0x4AAAAAAAXXXXXXXXXXXXXX',
  });
  console.log(task.solution.token);
} catch (err) {
  if (!(err instanceof SolverUnoError)) throw err;
  console.error(err.message);
  process.exitCode = 1;
}
