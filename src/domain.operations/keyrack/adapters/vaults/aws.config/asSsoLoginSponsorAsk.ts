/**
 * .what = what a caller with no live reader must ask its sponsor, per login flow
 * .why = keyrack notifies no one, so the caller must ask; and the ask differs by flow:
 *        - device-code: the link and the code work on any device, so the caller passes them on
 *        - browser: there is no code, and the link returns to 127.0.0.1 of this box, so it works
 *          only in the tab that opened here; a phone or another box cannot use it
 */
export const asSsoLoginSponsorAsk = (input: {
  flow: 'browser' | 'device-code';
}): { tree: string; hint: string } => {
  if (input.flow === 'browser')
    return {
      tree: 'ask your sponsor to approve in the browser tab that opened on this box; the link works only on this box, and keyrack does not notify them',
      hint: 'ask your sponsor to approve in the browser tab that opened on this box',
    };
  return {
    tree: 'pass the link and the code to your sponsor, who approves on any device; keyrack does not notify them',
    hint: 'pass the link and the code to your sponsor',
  };
};
