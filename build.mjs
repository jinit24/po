import { writeFileSync } from 'node:fs';
import { render } from './app.mjs';
writeFileSync('Poochho.html',render());
