import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { now as getNow } from 'iso-time';

import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { setMechSockEventsDropped } from '@src/domain.operations/mech/triggs/socks/setMechSockEventsDropped';

import { asMechSockEventsPickOfFlags } from './asMechSockEventsPickOfFlags';
import { asMechSockOfWord } from './asMechSockOfWord';
import { asMechSockRecipientOfFlag } from './asMechSockRecipientOfFlag';
import type { MechSockEventFlags } from './setMechSockEventFlagsInto';
import { withMechVerb } from './withMechVerb';

/**
 * .what = the act of `rhx del sock://…`: be told no more of an event that failed
 * .why = the short form and `rhx roles triggs socks event del --from-sock …` are one verb
 *
 * .note = one that some skill has yet to run is refused: a `kept` event is never lost (`[i018]`)
 */
export const execMechSockDelVerb = async (input: {
  command: Command;
  raw: string;
  flags: MechSockEventFlags;
}): Promise<void> => {
  const { command, raw, flags } = input;
  const { forTree } = flags;
  await withMechVerb({ command, flags: { forTree } }, async (context) => {
    const { cli, by } = context;
    const trigg = asMechSockOfWord({ raw });
    const recipient = asMechSockRecipientOfFlag({ trigg, flags }, cli);
    const pick = asMechSockEventsPickOfFlags({ flags });
    const { events } = await setMechSockEventsDropped(
      { recipient, pick, by },
      {
        cli,
        places: genMechTreePlaces({ gitroot: cli.gitroot }),
        getNow,
      },
    );
    const [first] = events;
    if (pick.by === 'exid' && first?.word === 'absent')
      throw new ConstraintError(`no event ${pick.exid} is on this sock`, {
        sock: trigg,
        exid: pick.exid,
        hint: `see the ones there are: rhx get ${trigg}`,
      });
    if (pick.by === 'exid' && first?.word === 'owed')
      throw new ConstraintError(
        `${pick.exid} is owed to a skill yet, so it is not dropped`,
        {
          sock: trigg,
          exid: pick.exid,
          hint: `see what it waits for: rhx get ${trigg} --exid ${pick.exid}`,
        },
      );
    return {
      head: `🔌 del ${trigg}`,
      nodes:
        events.length === 0
          ? ['no event failed here']
          : events.flatMap(({ exid, word }) => [
              `${exid} · ${
                {
                  dropped: 'dropped, and no stop tells of it any more',
                  served: 'naught to drop, since it ran well',
                  owed: 'left as it is, since a skill has it yet to run',
                  absent: 'absent',
                }[word]
              }`,
            ]),
      data: { events },
    };
  });
};
