import { mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { SCHEMAS } from '../src/content/schema.ts';

export const render = (name: keyof typeof SCHEMAS) =>
  JSON.stringify({ title: name, ...z.toJSONSchema(SCHEMAS[name], { io: 'input' }) }, null, 2) + '\n';

if (process.argv[1]?.endsWith('gen-schema.ts')) {
  mkdirSync('content/schema', { recursive: true });
  for (const name of Object.keys(SCHEMAS) as (keyof typeof SCHEMAS)[]) {
    writeFileSync(`content/schema/${name}.schema.json`, render(name));
  }
  console.log(`Wrote ${Object.keys(SCHEMAS).length} schemas to content/schema/`);
}
