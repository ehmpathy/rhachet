import { given, then, when } from 'test-fns';

import { getOneCloneExchangeIntakeRecordId } from './getOneCloneExchangeIntakeRecordId';

const AT = '2026-12-05T14:02:11.204Z';

describe('getOneCloneExchangeIntakeRecordId', () => {
  given('one turn at one byte of one transcript', () => {
    when('its id is computed twice', () => {
      then('both reads yield the same 12-char id', () => {
        const first = getOneCloneExchangeIntakeRecordId({
          transcript: 'e838071c',
          byte: 184220,
          at: AT,
        });
        const second = getOneCloneExchangeIntakeRecordId({
          transcript: 'e838071c',
          byte: 184220,
          at: AT,
        });
        expect(first).toEqual(second);
        expect(first).toMatch(/^[0-9a-f]{12}$/);
      });
    });
    when('the byte, the transcript, or the time differs', () => {
      then('the id differs', () => {
        const base = getOneCloneExchangeIntakeRecordId({
          transcript: 'e838071c',
          byte: 184220,
          at: AT,
        });
        expect(
          getOneCloneExchangeIntakeRecordId({
            transcript: 'e838071c',
            byte: 171904,
            at: AT,
          }),
        ).not.toEqual(base);
        expect(
          getOneCloneExchangeIntakeRecordId({
            transcript: '5b221055',
            byte: 184220,
            at: AT,
          }),
        ).not.toEqual(base);
      });
      then(
        'a turn a rewritten transcript puts at an old turn byte is no alias of it',
        () => {
          const old = getOneCloneExchangeIntakeRecordId({
            transcript: 'e838071c',
            byte: 184220,
            at: AT,
          });
          const rewritten = getOneCloneExchangeIntakeRecordId({
            transcript: 'e838071c',
            byte: 184220,
            at: '2026-12-05T15:30:00.000Z',
          });
          expect(rewritten).not.toEqual(old);
        },
      );
    });
  });
});
