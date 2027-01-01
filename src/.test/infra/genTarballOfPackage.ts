import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

/**
 * .what = one 512-byte tar header plus the padded body of one file
 * .why = a packed package is a tar of `package/<file>` entries; this writes one entry with no tool
 */
const genTarEntry = (input: { name: string; body: Buffer }): Buffer => {
  const header = Buffer.alloc(512);
  header.write(input.name, 0, 'utf8');
  header.write('0000644\0', 100, 'ascii');
  header.write('0000000\0', 108, 'ascii');
  header.write('0000000\0', 116, 'ascii');
  header.write(
    `${input.body.length.toString(8).padStart(11, '0')}\0`,
    124,
    'ascii',
  );
  header.write('00000000000\0', 136, 'ascii');
  header.write('        ', 148, 'ascii');
  header.write('0', 156, 'ascii');
  header.write('ustar\0', 257, 'ascii');
  header.write('00', 263, 'ascii');
  const sum = header.reduce((total, byte) => total + byte, 0);
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
  const pad = Buffer.alloc((512 - (input.body.length % 512)) % 512);
  return Buffer.concat([header, input.body, pad]);
};

/**
 * .what = the tarball of a package of one package.json, with its sha512 integrity
 * .why = a scene registry serves a real file that pnpm can unpack, with no npm and no network
 */
export const genTarballOfPackage = (input: {
  name: string;
  version: string;
}): { tarball: Buffer; integrity: string } => {
  const manifest = Buffer.from(
    JSON.stringify({ name: input.name, version: input.version }),
    'utf8',
  );
  const tar = Buffer.concat([
    genTarEntry({ name: 'package/package.json', body: manifest }),
    Buffer.alloc(1024),
  ]);
  const tarball = gzipSync(tar);
  const integrity = `sha512-${createHash('sha512').update(tarball).digest('base64')}`;
  return { tarball, integrity };
};
