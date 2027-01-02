import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { genSampleRoleSkillFound } from '@src/.test/assets/genSampleRoleSkillFound';
import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';

import { asMechSockEventAgain } from './asMechSockEventAgain';

const at = (
  status: MechSockEventAtTrigg['status'],
  of: Partial<MechSockEventAtTrigg> = {},
): MechSockEventAtTrigg => ({
  ...{ status, tries: status === 'failed' ? 3 : 0 },
  ...{ cause: status === 'failed' ? 'exit 1' : null, invocation: 'a-1-1' },
  ...of,
});

type Triggs = Parameters<typeof asMechSockEventAgain>[0];
const seen = (
  trigg8: string,
  filter: string | null = null,
): Triggs['seen'][number] => {
  const declared = genSampleMechTriggDeclared({ filter });
  return {
    ...{ sight: 'seen', declared, args: [] },
    installed: genSampleMechTriggInstalled({ trigg8, of: declared }),
    skill: genSampleRoleSkillFound({}),
  };
};
const unseen = (trigg8: string): Triggs['unseen'][number] => ({
  installed: genSampleMechTriggInstalled({ trigg8 }),
  sight: 'unseen',
});

/** an event of kind `review`, at these triggs, with these there to have it */
const again = (
  triggs: Record<string, MechSockEventAtTrigg>,
  here: Partial<Omit<Triggs, 'event'>> = {},
) => {
  const { word, event } = asMechSockEventAgain({
    event: genSampleMechSockEvent({
      ...{ exid: 'gh:1', trigg8: 'x', status: 'kept' },
      of: { kind: 'review', triggs },
    }),
    ...{ seen: [], unseen: [], uninstalled: [] },
    ...here,
  });
  return { word, triggs: event?.triggs ?? null };
};
const owed = at('kept', { invocation: null });

describe('asMechSockEventAgain', () => {
  const CASES: {
    about: string;
    got: ReturnType<typeof again>;
    want: ReturnType<typeof again>;
  }[] = [
    {
      about: 'one that failed has all its tries again, and its last words',
      got: again({ a: at('failed') }, { seen: [seen('a')] }),
      want: { word: 'again', triggs: { a: at('kept') } },
    },
    {
      about: 'a peer that ran it well never has it twice',
      got: again(
        { a: at('failed'), b: at('served') },
        { seen: [seen('a'), seen('b')] },
      ),
      want: { word: 'again', triggs: { a: at('kept'), b: at('served') } },
    },
    {
      about: 'a trigg that is gone hands it to one that wants it',
      got: again(
        { a: at('failed') },
        { seen: [seen('b', 'review'), seen('c', 'check')] },
      ),
      want: { word: 'again', triggs: { b: owed } },
    },
    {
      about: 'a trigg that failed and is here still hands it to no other',
      got: again({ a: at('failed') }, { seen: [seen('a'), seen('b')] }),
      want: { word: 'again', triggs: { a: at('kept') } },
    },
    {
      about: 'one that cannot be asked has it, and is judged later',
      got: again({ a: at('failed') }, { unseen: [unseen('a')] }),
      want: { word: 'again', triggs: { a: at('kept', { cause: 'unseen' }) } },
    },
    {
      about: 'one that is owed is left as it is',
      got: again({ a: at('kept') }, { seen: [seen('a')] }),
      want: { word: 'owed', triggs: null },
    },
    {
      about: 'one that ran well is left as it is',
      got: again({ a: at('served') }, { seen: [seen('a')] }),
      want: { word: 'served', triggs: null },
    },
    {
      about: 'one that an init would install is told apart',
      got: again(
        { a: at('failed') },
        { uninstalled: [genSampleMechTriggDeclared({ filter: 'review' })] },
      ),
      want: { word: 'not-installed', triggs: null },
    },
    {
      about: 'one that no trigg wants any more has a del alone',
      got: again({ a: at('failed') }, { seen: [seen('b', 'check')] }),
      want: { word: 'unwanted', triggs: null },
    },
  ];
  for (const { about, got, want } of CASES)
    test(about, () => {
      expect(got).toEqual(want);
    });
});
