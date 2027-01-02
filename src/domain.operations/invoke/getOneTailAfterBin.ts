/**
 * .what = the words after a bin's name, reached as `<bin>`, `npx <bin>`, or `./node_modules/.bin/<bin>`;
 *   null where the call is of another program
 * .why = a trigg's call and a clone's cure are each known by it, so one hand reads the three forms
 */
export const getOneTailAfterBin = (input: {
  words: string[];
  bin: string;
}): string[] | null => {
  const [first, second] = input.words;
  if (first === input.bin || first === `./node_modules/.bin/${input.bin}`)
    return input.words.slice(1);
  if (first === 'npx' && second === input.bin) return input.words.slice(2);
  return null;
};
