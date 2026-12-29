/** pnpm db:migrate */
import './lib/load-env';
import { runMigrations } from './lib/migrate';

runMigrations().then(
  () => console.log('✓ Migrations applied'),
  (error: Error) => {
    console.error('✗ Migration failed:', error.message);
    process.exit(1);
  },
);
