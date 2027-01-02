import { genTempDir, given, then, when } from 'test-fns';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneActorOfClone } from './getOneActorOfClone';

describe('getOneActorOfClone', () => {
  given('[case1] two actors, one clone, and a plain file beside them', () => {
    const tree = genTempDir({ slug: 'actor-of-clone' });
    const actors = join(tree, '.agent', '.actors');
    for (const dir of ['actor.via.hash=a1/clones', 'actor.via.slug=tide'])
      mkdirSync(join(actors, dir), { recursive: true });
    mkdirSync(join(actors, 'actor.via.slug=tide/clones/serial=c1'), {
      recursive: true,
    });

    // each repo keeps one here, and it sorts ahead of every actor
    writeFileSync(join(actors, '.gitignore'), '**/clones/\n');

    when('[t0] it is asked whose the clone is', () => {
      then('it names the actor whose dir has it', () => {
        expect(getOneActorOfClone({ clone: 'c1', tree })).toEqual(
          'actor.via.slug=tide',
        );
      });
    });

    when('[t1] no dir has that clone, or there is none', () => {
      then('it names no actor', () => {
        expect(getOneActorOfClone({ clone: 'c2', tree })).toEqual(null);
        expect(getOneActorOfClone({ clone: null, tree })).toEqual(null);
      });
    });
  });
});
