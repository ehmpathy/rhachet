import { asTriggOfAddress } from './asTriggOfAddress';

describe('asTriggOfAddress', () => {
  describe('an address, and the kind it is', () => {
    for (const [address, kind] of [
      ['hook://brain.onBoot', 'hook'],
      ['hook://brain.onTool', 'hook'],
      ['hook://brain.onStop', 'hook'],
      ['hook://brain.onTalk', 'hook'],
      ['cron://PT1H', 'cron'],
      ['cron://P1W', 'cron'],
      ['sock://github.events', 'sock'],
      ['sock://quarantine-hits_2', 'sock'],
      ['call', 'call'],
    ] as const)
      test(address, () => {
        expect(asTriggOfAddress({ address })).toEqual({
          trigg: { kind, address },
          lack: null,
        });
      });
  });

  describe('no address of a trigg', () => {
    for (const [address, lack] of [
      ['hook://brain.onTalks', "did you mean 'hook://brain.onTalk'?"],
      ['hook://x', 'it is one of hook://brain.onBoot'],
      ['cron://PT60M', "'PT1H'"],
      ['cron://', 'no duration'],
      ['sock://', 'names no stream'],
      ['sock://a b', 'names no stream'],
      ['sock://../x', 'names no stream'],
      ['timer://PT1H', "no trigg's address"],
      ['PT1H', "no trigg's address"],
      ['skill://repo=a/role=b/skill=c', "no trigg's address"],
      ['', "no trigg's address"],
    ] as const)
      test(`'${address}'`, () => {
        const read = asTriggOfAddress({ address });
        expect(read.trigg).toEqual(null);
        expect(read.lack).toContain(lack);
      });
  });
});
