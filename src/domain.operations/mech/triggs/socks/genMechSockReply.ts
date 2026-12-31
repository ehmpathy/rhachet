import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import {
  type MechSockEventAtTrigg,
  MechSockEventRecord,
  type MechSockRecipientRef,
} from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechSockEventRefusedRecord } from '@src/domain.objects/mech/MechSockEventRefusedRecord';
import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';
import { setMechInvocationTurnedAway } from '@src/domain.operations/mech/invocation/setMechInvocationTurnedAway';
import type { MechLedgerCheck } from '@src/domain.operations/mech/ledger/setMechLedgerRecord';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';

import { asMechSockLineChecked } from './asMechSockLineChecked';
import { getAllMechSockTriggsOfRecipient } from './getAllMechSockTriggsOfRecipient';
import { isMechSockTriggMatched } from './isMechSockTriggMatched';
import { setMechSockEventAdmitted } from './setMechSockEventAdmitted';
import { setMechSockEventRefused } from './setMechSockEventRefused';

const OWED: MechSockEventAtTrigg = {
  status: 'kept',
  tries: 0,
  cause: null,
  invocation: null,
};

/**
 * .what = one event that a sock was sent → its reply, and the event on disk where that is `kept`
 * .why = its sender asks one question: may i forget it now? so each answer is sure by the time it goes out, and
 *   waits on no skill (`[i017]`, `[i018]`)
 *
 * .note = a trigg that is out of view can't be asked whether it wants the event. so it is kept for that one, to be
 *   judged once it is back, and no one is told `filtered` by half of the triggs (F266)
 * .note = where each in view that wants it is quarantined, its sender has it still, for both (F273)
 * .note = `no-sock` is on no record here: its sender may try on, and writes it as it gives up
 */
export const genMechSockReply = async (
  input: { recipient: MechSockRecipientRef; line: string },
  context: ContextMechSock,
): Promise<{
  reply: MechSockReply;
  checks: MechLedgerCheck[];

  /** whether events that are done are due for a look at their age and size */
  ledger: MechLedgerCheck;
}> => {
  const { recipient, line } = input;
  const { trigg: address, clone } = recipient;
  const { tree, runtime } = context.places;
  const asEnd = (reply: MechSockReply, checks: MechLedgerCheck[] = []) =>
    ({ reply, checks, ledger: 'not-due' }) as const;
  const asRefused = (cause: MechSockEventRefusedRecord['cause']) =>
    asEnd({ word: 'refused', cause, by: [] }, [
      setMechSockEventRefused({ trigg: address, cause }, context).check,
    ]);
  const asNoSock = () => asEnd({ word: 'refused', cause: 'no-sock', by: [] });

  // is it whole, and new?
  const { event, lack } = asMechSockLineChecked({ line });
  if (lack !== null) return asRefused(lack);
  const { exid, kind } = event;
  if (daoMechSockEvent.get.one({ tree: tree.tree, ...recipient, exid }))
    return asEnd({ word: 'repeat', exid });

  // who may have it here?
  const found = await getAllMechSockTriggsOfRecipient({ recipient }, context);
  if (found.lack !== null)
    return found.lack === 'no-sock' ? asNoSock() : asRefused(found.lack);

  // who wants it?
  const { seen, unseen } = found;
  if (kind === null && seen.some(({ declared }) => declared.filter !== null))
    return asRefused('no-kind');
  const fits = seen.filter(({ declared: { filter } }) =>
    isMechSockTriggMatched({ kind, filter }),
  );
  if (fits.length + unseen.length === 0)
    return asEnd({ word: 'filtered', exid });

  // and may it run?
  const isQuarantined = ({
    installed: { skill },
  }: (typeof fits)[number]): boolean =>
    getAllMechQuarantineOrdersInReach(
      { skill, trigg: address, clone },
      { tree: tree.tree, runtime },
    ).length > 0;
  const barred = fits.filter(isQuarantined);
  const free = fits.filter((one) => !barred.includes(one));
  const skipped = barred.flatMap(({ installed: { skill } }) => [skill]);
  if (barred.length > 0 && free.length === 0) {
    const checks = barred.flatMap(({ installed, declared }) => {
      const { skill, role, trigg8 } = installed;
      const turned = setMechInvocationTurnedAway(
        {
          skill,
          trigg: {
            kind: 'sock',
            address,
            invoke: declared.invoke,
            role,
            trigg8,
            strikes: 'no',
          },
          clone,
          now: context.getNow(),
        },
        context.places,
      );
      return turned ? [turned.check] : [];
    });
    return asEnd(
      { word: 'refused', cause: 'quarantined', by: skipped },
      checks,
    );
  }

  const { word, ledger } = await setMechSockEventAdmitted(
    {
      event: new MechSockEventRecord({
        ...recipient,
        exid,
        kind,
        line,
        occurredAt: event.occurredAt,
        observedAt: context.getNow(),
        triggs: Object.fromEntries([
          ...free.flatMap(({ installed: { trigg8 } }) => [
            [trigg8, OWED] as const,
          ]),
          ...unseen.flatMap(({ installed: { trigg8 } }) => [
            [trigg8, { ...OWED, cause: 'unseen' as const }] as const,
          ]),
        ]),
        dropped: null,
      }),
    },
    context,
  );
  if (word === 'kept')
    return { reply: { word, exid, skipped }, checks: [], ledger };
  if (word === 'repeat') return asEnd({ word, exid });
  return word === 'no-sock' ? asNoSock() : asRefused(word);
};
