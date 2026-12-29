/** Runs in the browser before the app's modules. */
import { z } from 'zod';

// Zod compiles parsers with `new Function` when it can. Our CSP blocks eval, so switch that off
// here to avoid a CSP violation on every page.
z.config({ jitless: true });
