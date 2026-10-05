// Lets `node --test` load the app's extensionless TypeScript imports (Node strips types natively).
import { register } from 'node:module';
register('./ts-resolve.mjs', import.meta.url);
