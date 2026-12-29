/** pnpm run doctor — verify configuration, environment, database and providers. */
import './lib/load-env';
import { printChecks, runChecks } from './lib/checks';

runChecks().then((checks) => {
  process.exit(printChecks(checks) ? 0 : 1);
});
