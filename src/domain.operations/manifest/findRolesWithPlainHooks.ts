import type { RoleRegistry } from '@src/domain.objects/RoleRegistry';
import type { RoleReleaseFault } from '@src/domain.objects/RoleReleaseFault';
import { BRAIN_HOOK_EVENTS } from '@src/domain.operations/brains/dispatch/constants';
import { asCallOfInvoke } from '@src/domain.operations/invoke/asCallOfInvoke';
import { asWordsOfCommand } from '@src/domain.operations/invoke/asWordsOfCommand';
import { getOneTailAfterBin } from '@src/domain.operations/invoke/getOneTailAfterBin';
import { asPlaceOfMechTrigg } from '@src/domain.operations/mech/manifest/asPlaceOfMechTrigg';

import { basename } from 'node:path';

/**
 * .what = each hook of a package, in either place one is declared, whose command is no single `rhx` call
 *   of a skill, with the move to make
 * .why = a plain command is known by a path or a hash, so its package can't write a budget for it, and no
 *   one can type its name (F303)
 *
 * .note = an `rhx` call that is still under `hooks.onBrain` is sound: an older rhachet reads that place
 *   alone, so to refuse it there would take guards away from whoever has not upgraded
 */
export const findRolesWithPlainHooks = (input: {
  registry: RoleRegistry;
}): RoleReleaseFault[] =>
  input.registry.roles.flatMap((role) => {
    const hooks = [
      ...BRAIN_HOOK_EVENTS.flatMap((event) =>
        Array.from(role.hooks?.onBrain?.[event] ?? [], ({ command }, at) => ({
          place: `hooks.onBrain.${event}[${at}]`,
          command,
        })),
      ),
      ...Array.from(role.mech?.triggs?.hook ?? [], ({ source, invoke }) => ({
        place: `mech.${asPlaceOfMechTrigg({ kind: 'hook', source, invoke })}`,
        command: invoke,
      })),
    ];
    return hooks.flatMap(({ place, command }): RoleReleaseFault[] => {
      const { lack } = asCallOfInvoke({ invoke: command });
      if (lack === null) return [];
      return [
        {
          role: role.slug,
          place,
          what: `\`${command}\` is no single \`rhx\` call of a skill, since ${lack}. ${asMoveOfCommand({ command })}`,
        },
      ];
    });
  });

/**
 * .what = what an author does to have a plain command be a skill
 */
const asMoveOfCommand = (input: { command: string }): string => {
  const { words } = asWordsOfCommand(input);
  const file = words ? asFileRunByWords({ words }) : null;
  if (!file)
    return 'put that line in a new `skills/<name>.sh`, and have the hook call `rhx <name>`';
  const call = [`rhx ${file.slug}`, ...file.args].join(' ');
  return `move ${file.from} to \`skills/${file.slug}.sh\`, and have the hook call \`${call}\`. to keep it out of each boot, add it under \`not:\` of the skills in \`boot.yml\``;
};

/**
 * .what = the one file of the role that a plain command runs, and the args it hands it; null where it
 *   runs none
 */
const asFileRunByWords = (input: {
  words: string[];
}): { from: string; slug: string; args: string[] } | null => {
  const { words } = input;

  // `rhachet run --init <name>`, whose other words are the init's own
  const tail = getOneTailAfterBin({ words, bin: 'rhachet' }) ?? [];
  const at = tail.indexOf('--init') + 1;
  const init = at > 0 ? tail[at] : undefined;
  if (tail[0] === 'run' && init)
    return {
      from: `the init \`${init}\``,
      slug: basename(init, '.sh'),
      args: tail.slice(at + 1),
    };

  // `bash <file>`, or the file itself
  const [path = '', ...args] = words[0] === 'bash' ? words.slice(1) : words;
  if (!path.endsWith('.sh')) return null;
  return { from: `\`${path}\``, slug: basename(path, '.sh'), args };
};
