import { ConstraintError } from 'helpful-errors';
import { genArtifactGitFile } from 'rhachet-artifact-git';
import { getError, given, then, when } from 'test-fns';

import { useTemplate } from './useTemplate';

describe('useTemplate', () => {
  given('a template file with two variables, one of them nested', () => {
    const ref = { uri: __dirname + '/.temp/useTemplate.example1.md' };
    beforeAll(async () => {
      await genArtifactGitFile(ref).set({
        content: 'Hello $.rhachet{name} — today is $.rhachet{meta.day}',
      });
    });

    when('each variable is given', () => {
      then('each is put in its place', async () => {
        const result = await useTemplate({
          ref,
          variables: { name: 'Casey', meta: { day: 'Monday' } },
        });
        expect(result).toBe('Hello Casey — today is Monday');
      });
    });

    when('a variable is left out', () => {
      then('it is refused, by name', async () => {
        const error = await getError(
          useTemplate({ ref, variables: { name: 'Casey' } }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('$.rhachet{meta.day}');
      });
    });
  });
});
