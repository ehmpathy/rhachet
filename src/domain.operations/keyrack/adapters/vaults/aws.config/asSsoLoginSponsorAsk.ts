/**
 * .what = what a caller with no live reader must ask its sponsor, per login flow, in one line
 * .why = keyrack notifies no one, so the caller must ask; and the ask differs by flow:
 *        - device-code: the link and the code work on any device, so the caller sends them on
 *        - browser: there is no code, and the link returns to 127.0.0.1 of this box, so it works
 *          only in the tab that opened here; a phone or another box cannot use it
 * .note = one short line, so it fits a terminal under the tree's indent
 */
export const asSsoLoginSponsorAsk = (input: {
  flow: 'browser' | 'device-code';
}): string => {
  if (input.flow === 'browser')
    return 'ask your sponsor to approve, in the tab open on this box';
  return 'send the link and the code to your sponsor';
};
