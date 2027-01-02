import { ConstraintError } from 'helpful-errors';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechQuarantineReasonText } from '@src/domain.operations/mech/quarantine/asMechQuarantineReasonText';
import { asMechQuarantineSetByText } from '@src/domain.operations/mech/quarantine/asMechQuarantineSetByText';
import { asMechQuarantineLiftNode } from '@src/domain.operations/mech/text/asMechQuarantineLiftNode';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { asMechSockRecipientText } from './asMechSockRecipientText';
import type { MechSockQuarantine } from './getAllMechSockQuarantines';

const { sockEventSize, sockLedgerSize, sockRate } = MECH_BUILTIN_LIMITS.socks;

/**
 * .what = an event was turned away → what a person is told: why, that it is theirs still, and the fix
 * .why = the reply is one word, for a program. whoever wrote the publisher reads this, and mends it at that call
 */
export const asMechSockRefusedError = (input: {
  recipient: MechSockRecipientRef;

  /** the clone of the recipient, with the slug it has, or null for the tree */
  clone: { serial: string; slug: string | null } | null;
  line: string;
  reply: Extract<MechSockReply, { word: 'refused' }>;
  tree: string;

  /** each clone that could take it, as a person addresses it */
  takers: string[];

  /** what the triggs on this sock want, each once */
  filters: string[];

  /** each quarantine that keeps its skills from it: none but where that is the cause */
  quarantines: MechSockQuarantine[];
}): ConstraintError => {
  const { recipient, clone, line, reply, tree, takers, filters, quarantines } =
    input;
  const { trigg } = recipient;
  const read = asJsonParsedOrNull({ content: line.trim() });
  const exid =
    typeof read === 'object' && read !== null && 'exid' in read
      ? read.exid
      : undefined;
  const asError = (of: {
    lack: string;
    fix: string;
    more?: Record<string, unknown>;
  }): ConstraintError => {
    const metadata: ConstructorParameters<typeof ConstraintError>[1] = {
      hint: of.fix,
      sock: trigg,
      ...(typeof exid === 'string' ? { exid } : {}),
      ...of.more,
      'your event': 'not kept',
    };
    return new ConstraintError(of.lack, metadata);
  };

  switch (reply.cause) {
    case 'no-sock':
      // a clone's own role may read it where no role of the tree does. then no init of socks is the cure
      if (recipient.clone === null && takers.length > 0)
        return asError({
          lack: `no role of the tree itself reads ${trigg}, and a role of a clone does`,
          fix: `send it to a clone that could take it, as --for-clone ${takers[0]}, or give the tree that role by rhx init`,
          more: { tree, 'could take it': takers },
        });
      return asError({
        lack: `no socket of ${trigg.replace(/^sock:\/\//, '')} is bound in this tree`,
        fix: "install the role's socks in this tree: rhx init --mechs socks",
        more: { tree },
      });
    case 'no-body':
      return asError({
        lack: 'this event has no body',
        fix: 'send all of it on one line, as {"exid":"gh:82c4","kind":"review","body":{"pr":42}}; body may be null, and may not be absent',
      });
    case 'no-exid':
      return asError({
        lack: 'this event has no exid',
        fix: "give it an exid, unique within this sock, taken from the upstream's own item, so a repeat is known as one",
      });
    case 'no-kind':
      return asError({
        lack: 'this event has no kind, and a trigg here filters this sock by kind',
        fix: 'give it a kind, a word that says what happened, as "kind":"review"',
        more: { filter: filters },
      });
    case 'bad-time':
      return asError({
        lack: 'the occurredAt of this event is no moment',
        fix: 'write it as iso has it, its zone in it, or leave it out',
      });
    case 'too-large':
      return asError({
        lack: `this event is larger than ${sockEventSize}`,
        fix: 'send where the rest is, a path or a url, and let the skill read that',
        more: { size: `B ${Buffer.byteLength(line, 'utf8')}` },
      });
    case 'too-many':
      return asError({
        lack: `this sock takes ${sockRate} for one recipient, and had as many this minute`,
        fix: 'keep it, and send it again a minute from now',
      });
    case 'sock-full':
      return asError({
        lack: `the events that wait here ${asMechSockRecipientText({ clone })} have ${sockLedgerSize}, all that they may`,
        fix: `keep it, and see what they wait for: rhx get ${trigg}`,
      });
    case 'no-recipient':
      return asError({
        lack: 'the clone it is for is not alive, or has no role that reads this sock',
        fix: 'send it to a clone that could take it, or leave --for-clone out: then it is for the tree',
        more: { clone: recipient.clone, 'could take it': takers },
      });
    case 'trigg-gone':
      return asError({
        lack: 'the skill that was to have it is gone from this sock',
        fix: "install the role's socks in this tree: rhx init --mechs socks",
        more: { tree },
      });
    case 'quarantined': {
      const names = Array.from(reply.by, (address) => asMechName({ address }));
      return asError({
        lack: `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'} quarantined on ${trigg}`,
        // none is left where someone lifted it just now
        fix:
          quarantines.length === 0
            ? 'it was lifted since: send it again'
            : quarantines
                .flatMap(({ reach, order }) => {
                  const lift = asMechQuarantineLiftNode({
                    reach,
                    reason: order ? 'known' : 'unread',
                  });
                  return [`${lift.text}: ${lift.below[0]}`];
                })
                .join(' ; '),
        more: {
          skill: reply.by,
          ...(quarantines.length === 0
            ? {}
            : {
                'quarantined by': quarantines.flatMap(({ order }) => [
                  order
                    ? asMechQuarantineSetByText({ order })
                    : 'not known, since its marker cannot be read',
                ]),
                reason: quarantines.flatMap(({ order }) => [
                  order
                    ? asMechQuarantineReasonText({
                        grounds: order.grounds,
                        trigg: order.trigg ?? trigg,
                      })
                    : 'not known, since its marker cannot be read',
                ]),
              }),
          see: `rhx get ${trigg}`,
        },
      });
    }
  }
};
