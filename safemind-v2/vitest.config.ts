import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['tests/**/*.test.ts'],coverage:{include:['src/model.ts','src/vault.ts','src/records.ts','src/reports.ts','src/personalization.ts','src/local-tools.ts'],thresholds:{lines:90,statements:90,branches:90,functions:90}}}});
