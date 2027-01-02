/**
 * .what = how many bytes a text takes in a ledger record: as json has it, its quotes left out
 * .why = what may go in a field is judged by what lands on the disk, never by how many letters it has
 */
export const asMechRecordTextWeight = (input: { text: string }): number =>
  Buffer.byteLength(JSON.stringify(input.text), 'utf8') - 2;
