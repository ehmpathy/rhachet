import { given, then, when } from 'test-fns';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechKeeperRelayLine } from './asMechKeeperRelayLine';
import type { MechKeeperRelayWord } from './execMechKeeperRelay';

/** one of each; the compiler refuses this where a word has none */
const SAID: {
  [Word in MechKeeperRelayWord['word']]: Extract<
    MechKeeperRelayWord,
    { word: Word }
  >;
} = {
  box: { word: 'box', node: 'rhachet.slice/a.slice' },
  quarantined: { word: 'quarantined' },
  plain: { word: 'plain', why: 'systemd says no\n100%' },
  unkept: { word: 'unkept', key: 'proc.depth' },
  env: { word: 'env', name: 'DOCKER_HOST', value: 'unix:///a\tb' },
  said: { word: 'said', text: 'one\ntwo' },
  ready: { word: 'ready' },
};

describe('asMechKeeperRelayLine', () => {
  given('[case1] the list that the gate’s own reader is judged by', () => {
    when('[t0] each word is written', () => {
      then('its line is the one on the list, and the list has no other', () => {
        const listed = readFileSync(
          join(__dirname, '../../../.test/assets/mech/relayWords.tsv'),
          'utf8',
        )
          .split('\n')
          .filter((line) => line.startsWith('relay\t'))
          .flatMap((line) => [
            `${line.slice('relay\t'.length).replace(/<tab>/g, '\t')}\n`,
          ]);
        expect(
          Object.values(SAID).flatMap((said) => [
            asMechKeeperRelayLine({ said }),
          ]),
        ).toEqual(listed);
      });
    });
  });
});
