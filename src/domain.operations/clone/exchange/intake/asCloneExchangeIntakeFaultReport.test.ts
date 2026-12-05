import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asCloneExchangeIntakeFaultReport } from './asCloneExchangeIntakeFaultReport';

describe('asCloneExchangeIntakeFaultReport', () => {
  given('a ConstraintError', () => {
    when('reported', () => {
      const report = asCloneExchangeIntakeFaultReport({
        error: new ConstraintError('the intake keeps no record yet'),
      });
      then('it opens with ✋, names the class once, and exits 2', () => {
        expect(report.code).toEqual(2);
        expect(report.text).toMatch(/^✋ ConstraintError: the intake keeps/);
        expect(report.text.match(/ConstraintError/g)).toHaveLength(1);
        expect(report.text).toMatchSnapshot();
      });
    });
  });

  given('a MalfunctionError', () => {
    when('reported', () => {
      const report = asCloneExchangeIntakeFaultReport({
        error: new MalfunctionError('the disk is full'),
      });
      then('it opens with 💥, names the class once, and exits 1', () => {
        expect(report.code).toEqual(1);
        expect(report.text).toMatch(/^💥 MalfunctionError: the disk is full/);
        expect(report.text.match(/MalfunctionError/g)).toHaveLength(1);
        expect(report.text).toMatchSnapshot();
      });
    });
  });

  given('a bare Error', () => {
    when('reported', () => {
      const report = asCloneExchangeIntakeFaultReport({
        error: new Error('boom'),
      });
      then(
        'it exits 1 and keeps its own class, a visible defect marker',
        () => {
          expect(report.code).toEqual(1);
          expect(report.text).toEqual('💥 Error: boom\n');
        },
      );
    });
  });

  given('a non-error throw', () => {
    when('reported', () => {
      const report = asCloneExchangeIntakeFaultReport({ error: 'oops' });
      then('it is a malfunction that names the value', () => {
        expect(report.text).toEqual('💥 MalfunctionError: oops\n');
      });
    });
  });
});
