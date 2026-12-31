import { ConstraintError } from 'helpful-errors';

import { execInitStep } from './execInitStep';

/** a step of an init, and what it said on stderr */
const execSaid = async (run: () => Promise<unknown>) => {
  const said: unknown[] = [];
  const spy = jest
    .spyOn(console, 'error')
    .mockImplementation((line: unknown) => {
      said.push(line);
    });
  try {
    return { faults: await execInitStep({ step: 'the hooks', run }), said };
  } finally {
    spy.mockRestore();
  }
};

describe('execInitStep', () => {
  test('a step that goes well: no fault, and no word', async () => {
    const { faults, said } = await execSaid(async () => 'surf');
    expect(faults).toEqual([]);
    expect(said).toEqual([]);
  });

  test('one that breaks with a known fix: told with it, and given back', async () => {
    const error = new ConstraintError('the hook has no command', {
      role: 'surfschool/surfer',
      hint: 'give it one',
    });
    const { faults, said } = await execSaid(async () => {
      throw error;
    });
    expect(faults).toEqual([{ step: 'the hooks', error }]);
    expect(said.join('\n')).toContain('init went on without the hooks');
    expect(said.join('\n')).toContain('give it one');
    expect(said.join('\n')).toMatchSnapshot();
  });

  test('one that breaks with no known fix: told whole, with its cause', async () => {
    const error = new TypeError('a slip of ours');
    const { faults, said } = await execSaid(async () => {
      throw error;
    });
    expect(faults).toEqual([{ step: 'the hooks', error }]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ cause: error });
    expect(String(said[0])).toContain('init went on without');
  });

  test('one that throws what is no error: an error by its words', async () => {
    const { faults } = await execSaid(async () => {
      throw 'the tide'; // eslint-disable-line no-throw-literal
    });
    expect(faults).toMatchObject([
      { step: 'the hooks', error: { message: 'the tide' } },
    ]);
  });
});
