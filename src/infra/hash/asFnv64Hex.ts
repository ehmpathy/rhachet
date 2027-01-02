const FNV_64_BASIS = 0xcbf29ce484222325n;
const FNV_64_PRIME = 0x100000001b3n;

/**
 * .what = the fnv-1a hash of a text's utf-8 bytes, 64 bits, as 16 lowercase hex
 * .why = a name on disk that both typescript and a small rust program write has to come out alike in
 *   each, with no crate. it tells names apart; it keeps no secret
 */
export const asFnv64Hex = (input: { text: string }): string =>
  Buffer.from(input.text, 'utf-8')
    .reduce(
      (hash, byte) => BigInt.asUintN(64, (hash ^ BigInt(byte)) * FNV_64_PRIME),
      FNV_64_BASIS,
    )
    .toString(16)
    .padStart(16, '0');
