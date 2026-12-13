import { given, then } from 'test-fns';

import { asActorOndiskManifestText } from './asActorOndiskManifestText';
import { ACTOR_MANIFEST_SCHEMA_VERSION } from './constants';

describe('asActorOndiskManifestText', () => {
  const TEST_CASES: Array<{
    description: string;
    given: Parameters<typeof asActorOndiskManifestText>[0];
    expect: { parsed: Record<string, unknown> };
  }> = [
    {
      description: 'an uncurated actor with no delta omits rolesCurated',
      given: {
        brain: 'claude',
        roles: ['mechanic'],
        rolesDelta: null,
        rolesCurated: false,
      },
      expect: {
        parsed: {
          schemaVersion: ACTOR_MANIFEST_SCHEMA_VERSION,
          brain: 'claude',
          roles: ['mechanic'],
          rolesDelta: null,
        },
      },
    },
    {
      description: 'the repo actor record carries rolesCurated: true',
      given: {
        brain: 'claude',
        roles: ['any', 'mechanic'],
        rolesDelta: null,
        rolesCurated: true,
      },
      expect: {
        parsed: {
          schemaVersion: ACTOR_MANIFEST_SCHEMA_VERSION,
          brain: 'claude',
          roles: ['any', 'mechanic'],
          rolesDelta: null,
          rolesCurated: true,
        },
      },
    },
    {
      description: 'a delta actor keeps its delta',
      given: {
        brain: 'claude',
        roles: ['mechanic'],
        rolesDelta: ['-driver'],
        rolesCurated: false,
      },
      expect: {
        parsed: {
          schemaVersion: ACTOR_MANIFEST_SCHEMA_VERSION,
          brain: 'claude',
          roles: ['mechanic'],
          rolesDelta: ['-driver'],
        },
      },
    },
    {
      description: 'a curated delta carries both',
      given: {
        brain: 'claude',
        roles: [],
        rolesDelta: ['+lens'],
        rolesCurated: true,
      },
      expect: {
        parsed: {
          schemaVersion: ACTOR_MANIFEST_SCHEMA_VERSION,
          brain: 'claude',
          roles: [],
          rolesDelta: ['+lens'],
          rolesCurated: true,
        },
      },
    },
  ];

  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      const text = asActorOndiskManifestText(thisCase.given);

      then('it parses back to the declared fields, in order', () => {
        expect(Object.keys(JSON.parse(text))).toEqual(
          Object.keys(thisCase.expect.parsed),
        );
        expect(JSON.parse(text)).toEqual(thisCase.expect.parsed);
      });

      then(
        'it is indented two spaces, one role per line, with a final newline',
        () => {
          expect(text.endsWith('}\n')).toEqual(true);
          expect(text).toContain('\n  "brain": "claude",\n');
          thisCase.given.roles.forEach((role) =>
            expect(text).toContain(`\n    "${role}"`),
          );
        },
      );
    }),
  );

  given('[case5] the repo actor record, as it lands in a diff', () => {
    then('the text matches the snapshot', () => {
      expect(
        asActorOndiskManifestText({
          brain: 'claude',
          roles: ['any', 'mechanic', 'persona.carol'],
          rolesDelta: null,
          rolesCurated: true,
        }),
      ).toMatchSnapshot();
    });
  });
});
