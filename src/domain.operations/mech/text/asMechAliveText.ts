import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asMechFigureText } from './asMechFigureText';

/**
 * .what = an invocation that is alive, as a person reads it: which skill, on what, since when, and how long that is
 * .why = by its age a hang is told from a burst, and the two have two cures
 */
export const asMechAliveText = (input: {
  one: {
    skill: string;
    trigg: string;

    /** null on a box that can't say how long ago it booted */
    since: IsoTimeStamp | null;
  };
  now: IsoTimeStamp;
}): string => {
  const { skill, trigg, since } = input.one;
  const age =
    since && getDuration({ of: { range: { since, until: input.now } } });
  return [
    skill,
    trigg,
    since && age
      ? `alive since ${since}, ${asMechFigureText({ figure: age })}`
      : 'alive now',
  ].join(' · ');
};
