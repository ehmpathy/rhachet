import { ConstraintError, MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';
import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';

import { mkdirSync, rmdirSync } from 'node:fs';
import { getOneCloneByRef } from '../getOneCloneByRef';
import { delCloneBrainPin } from './delCloneBrainPin';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { getOneCloneBrainPin } from './getOneCloneBrainPin';
import { setCloneBrainChoice } from './setCloneBrainChoice';
import { setCloneBrainPin } from './setCloneBrainPin';

/**
 * .what = a say that records each message and returns a fixed verdict
 * .why = the domain rule is proven apart from the socket pipe it is handed
 */
const genSayRecorder = (): {
  said: string[];
  sayToClone: (input: { message: string }) => Promise<{ verdict: string }>;
} => {
  const said: string[] = [];
  return {
    said,
    sayToClone: async ({ message }) => {
      said.push(message);
      return { verdict: 'released' };
    },
  };
};

/**
 * .what = a restore-fault reporter for a case where no restore may run
 * .why = a call here is a defect in the rule under test, so it fails loud
 */
const onRestoreFaultNever = (): void => {
  throw new MalfunctionError('no restore fault was expected in this case', {
    hint: 'the say succeeded, so the restore should never have run',
  });
};

describe('setCloneBrainChoice (integration)', () => {
  given('[case1] a clone on disk', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'clone-brain-set' });
      const fixture = await genSampleCloneOndisk({
        repoPath,
        serial: getUuid(),
        slug: 'seat',
      });
      const clone = getOneCloneByRef({
        repoPath,
        ref: { by: 'serial', serial: fixture.serial },
      });
      if (!clone)
        throw new MalfunctionError('fixture clone not found by serial', {
          serial: fixture.serial,
          hint: 'genSampleCloneOndisk wrote no clone for this serial; check its .serials/ index write',
        });
      return { clone };
    });

    when('[t0] a set without --pin on an unpinned seat', () => {
      then('it says the swap and writes no pin', async () => {
        const say = genSayRecorder();
        const result = await setCloneBrainChoice(
          {
            clone: scene.clone,
            choice: 'haiku',
            pinFlag: false,
            pinBy: 'human',
          },
          { sayToClone: say.sayToClone, onRestoreFault: onRestoreFaultNever },
        );
        expect(say.said).toEqual(['/model haiku']);
        expect(result.pinOutcome).toEqual({ outcome: 'none' });
        expect(result.pinNow).toBeNull();
        expect(getOneCloneBrainPin({ clone: scene.clone })).toBeNull();
      });
    });

    when('[t1] a first --pin, then the same choice, then another', () => {
      then('the first --pin writes the pin before the say', async () => {
        const say = genSayRecorder();
        const pinSeenAtSay: string[] = [];
        const result = await setCloneBrainChoice(
          {
            clone: scene.clone,
            choice: 'opus',
            pinFlag: true,
            pinBy: 'human',
          },
          {
            sayToClone: async (input) => {
              pinSeenAtSay.push(
                getOneCloneBrainPin({ clone: scene.clone })?.choice ?? 'none',
              );
              return say.sayToClone(input);
            },
            onRestoreFault: onRestoreFaultNever,
          },
        );
        expect(pinSeenAtSay).toEqual(['opus']);
        expect(result.pinOutcome.outcome).toEqual('held');
        expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
          'opus',
        );
      });
      then(
        'the same choice keeps the prior pin, its since untouched',
        async () => {
          const pinBefore = getOneCloneBrainPin({ clone: scene.clone });
          const result = await setCloneBrainChoice(
            {
              clone: scene.clone,
              choice: 'opus',
              pinFlag: true,
              pinBy: '@:peer',
            },
            {
              sayToClone: genSayRecorder().sayToClone,
              onRestoreFault: onRestoreFaultNever,
            },
          );
          expect(result.pinOutcome.outcome).toEqual('unchanged');
          expect(getOneCloneBrainPin({ clone: scene.clone })).toEqual(
            pinBefore,
          );
        },
      );
      then('another choice moves the pin, with the new author', async () => {
        const result = await setCloneBrainChoice(
          {
            clone: scene.clone,
            choice: 'haiku',
            pinFlag: true,
            pinBy: '@:peer',
          },
          {
            sayToClone: genSayRecorder().sayToClone,
            onRestoreFault: onRestoreFaultNever,
          },
        );
        expect(result.pinOutcome.outcome).toEqual('moved');
        const pinNow = getOneCloneBrainPin({ clone: scene.clone });
        expect(pinNow?.choice).toEqual('haiku');
        expect(pinNow?.by).toEqual('@:peer');
      });
    });

    when('[t2] a set without --pin on a pinned seat', () => {
      then('it is refused before any say, and the pin stays', async () => {
        const say = genSayRecorder();
        const error = await getError(
          setCloneBrainChoice(
            {
              clone: scene.clone,
              choice: 'sonnet',
              pinFlag: false,
              pinBy: 'human',
            },
            { sayToClone: say.sayToClone, onRestoreFault: onRestoreFaultNever },
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(say.said).toEqual([]);
        expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
          'haiku',
        );
      });
    });

    when('[t3] a --pin whose say is withheld, so it never landed', () => {
      then('the prior pin is restored and the say error surfaces', async () => {
        const sayError = new ConstraintError('the say was withheld', {
          delivered: false,
          verdict: 'withheld',
          hint: 'a stub fault, before delivery',
        });
        const error = await getError(
          setCloneBrainChoice(
            {
              clone: scene.clone,
              choice: 'sonnet',
              pinFlag: true,
              pinBy: 'human',
            },
            {
              sayToClone: async () => {
                throw sayError;
              },
              onRestoreFault: onRestoreFaultNever,
            },
          ),
        );
        expect(error).toBe(sayError);
        expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
          'haiku',
        );
      });
    });

    when('[t4] a --pin whose say fails and whose restore faults', () => {
      then(
        'the fault is reported, and the say error still surfaces',
        async () => {
          delCloneBrainPin({ clone: scene.clone });
          setCloneBrainPin({
            clone: scene.clone,
            pin: genSampleCloneBrainPin(),
          });
          const pinPath = getCloneBrainPinPath({ clone: scene.clone });
          const sayError = new ConstraintError('the say was withheld', {
            delivered: false,
            verdict: 'withheld',
            hint: 'a stub fault, before delivery',
          });
          const faults: Error[] = [];
          const error = await getError(
            setCloneBrainChoice(
              {
                clone: scene.clone,
                choice: 'sonnet',
                pinFlag: true,
                pinBy: 'human',
              },
              {
                sayToClone: async () => {
                  // a dir where the pin file sits makes the restore's read fault
                  delCloneBrainPin({ clone: scene.clone });
                  mkdirSync(pinPath);
                  throw sayError;
                },
                onRestoreFault: ({ error: fault }) => faults.push(fault),
              },
            ),
          );
          rmdirSync(pinPath);
          expect(error).toBe(sayError);
          expect(faults).toHaveLength(1);
          expect(faults[0]).toMatchObject({ code: 'EISDIR' });
        },
      );
    });

    when('[t5] a --pin set with a choice the brain may not know', () => {
      then(
        'the choice is pinned as typed, since rhachet does not own the brain names',
        async () => {
          delCloneBrainPin({ clone: scene.clone });
          const say = genSayRecorder();
          const gates: string[] = [];
          const result = await setCloneBrainChoice(
            {
              clone: scene.clone,
              choice: 'opuss',
              pinFlag: true,
              pinBy: 'human',
            },
            {
              sayToClone: async (input) => {
                gates.push(input.pinGate);
                return say.sayToClone(input);
              },
              onRestoreFault: onRestoreFaultNever,
            },
          );
          expect(say.said).toEqual(['/model opuss']);
          // the rule that rules on the pin mints the pass it hands the say
          expect(gates).toEqual(['owner-moves-pin']);
          expect(result.pinNow?.choice).toEqual('opuss');
          expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
            'opuss',
          );
        },
      );
    });

    when('[t6] two --pin sets race on one seat', () => {
      then(
        'they take turns: the says never overlap, and the second reads the first pin',
        async () => {
          delCloneBrainPin({ clone: scene.clone });
          const events: string[] = [];
          const sayWith = (input: { name: string }) => async () => {
            events.push(`${input.name}:start`);
            await new Promise((done) => setTimeout(done, 200));
            events.push(`${input.name}:end`);
            return { verdict: 'released' };
          };
          const [first, second] = await Promise.all([
            setCloneBrainChoice(
              {
                clone: scene.clone,
                choice: 'opus',
                pinFlag: true,
                pinBy: 'human',
              },
              {
                sayToClone: sayWith({ name: 'a' }),
                onRestoreFault: onRestoreFaultNever,
              },
            ),
            setCloneBrainChoice(
              {
                clone: scene.clone,
                choice: 'haiku',
                pinFlag: true,
                pinBy: 'human',
              },
              {
                sayToClone: sayWith({ name: 'b' }),
                onRestoreFault: onRestoreFaultNever,
              },
            ),
          ]);

          // each say ends before the next starts
          expect(events).toHaveLength(4);
          expect(events[0]?.split(':')[0]).toEqual(events[1]?.split(':')[0]);
          expect(events[2]?.split(':')[0]).toEqual(events[3]?.split(':')[0]);

          // one wrote the first pin; the other met it and moved it
          const outcomes = [
            first.pinOutcome.outcome,
            second.pinOutcome.outcome,
          ];
          expect(outcomes.sort()).toEqual(['held', 'moved']);
          expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
            events[2]?.startsWith('a') ? 'opus' : 'haiku',
          );
        },
      );
    });

    when('[t7] a --pin whose say fails after its bytes landed', () => {
      then(
        'the new pin is kept, since the swap may be taken, and the say error surfaces',
        async () => {
          delCloneBrainPin({ clone: scene.clone });
          setCloneBrainPin({
            clone: scene.clone,
            pin: genSampleCloneBrainPin(),
          });
          const sayError = new MalfunctionError('the say was not seen', {
            delivered: true,
            verdict: 'absent',
            hint: 'a stub fault, after delivery',
          });
          const error = await getError(
            setCloneBrainChoice(
              {
                clone: scene.clone,
                choice: 'sonnet',
                pinFlag: true,
                pinBy: 'human',
              },
              {
                sayToClone: async () => {
                  throw sayError;
                },
                onRestoreFault: onRestoreFaultNever,
              },
            ),
          );
          expect(error).toBe(sayError);
          expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
            'sonnet',
          );
        },
      );
    });

    when('[t8] a --pin whose say wedges, with no delivery fact', () => {
      then(
        'the new pin is kept, since a wedged say may have landed, and the say error surfaces',
        async () => {
          delCloneBrainPin({ clone: scene.clone });
          setCloneBrainPin({
            clone: scene.clone,
            pin: genSampleCloneBrainPin(),
          });
          const sayError = new MalfunctionError('the say wedged', {
            hint: 'a stub reach fault, with no delivery fact',
          });
          const error = await getError(
            setCloneBrainChoice(
              {
                clone: scene.clone,
                choice: 'haiku',
                pinFlag: true,
                pinBy: 'human',
              },
              {
                sayToClone: async () => {
                  throw sayError;
                },
                onRestoreFault: onRestoreFaultNever,
              },
            ),
          );
          expect(error).toBe(sayError);
          expect(getOneCloneBrainPin({ clone: scene.clone })?.choice).toEqual(
            'haiku',
          );
        },
      );
    });
  });
});
