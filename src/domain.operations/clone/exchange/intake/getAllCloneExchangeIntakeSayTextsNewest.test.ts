import { given, then, when } from 'test-fns';

import { getAllCloneExchangeIntakeSayTextsNewest } from './getAllCloneExchangeIntakeSayTextsNewest';

const asTexts = (count: number) =>
  Array.from({ length: count }, (_, at) => `text ${at}`);

describe('getAllCloneExchangeIntakeSayTextsNewest', () => {
  given('texts under the keep', () => {
    then('all are in view', () => {
      expect(
        getAllCloneExchangeIntakeSayTextsNewest({ texts: asTexts(3) }),
      ).toEqual(asTexts(3));
    });
  });

  given('exactly 200 texts', () => {
    then('all are in view', () => {
      expect(
        getAllCloneExchangeIntakeSayTextsNewest({ texts: asTexts(200) }),
      ).toHaveLength(200);
    });
  });

  given('201 texts', () => {
    when('the view is read', () => {
      then('the oldest drops, and the newest 200 stay in order', () => {
        const view = getAllCloneExchangeIntakeSayTextsNewest({
          texts: asTexts(201),
        });
        expect(view).toHaveLength(200);
        expect(view[0]).toEqual('text 1');
        expect(view[199]).toEqual('text 200');
      });
    });
  });
});
