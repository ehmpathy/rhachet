import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the role slugs the repo actor record names, read from its tracked actor.json
 * .why = the record is the one list of ambient roles, so an add or a removal is proven against it
 */
export const getOneFixtureRecordRoles = (input: { dir: string }): string[] =>
  JSON.parse(
    readFileSync(
      join(input.dir, '.agent/.actors/actor.via.repo=ambient/actor.json'),
      'utf-8',
    ),
  ).roles;
