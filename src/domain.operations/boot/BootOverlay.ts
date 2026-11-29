/**
 * .what = the bytes some files WOULD contain, by absolute path, laid over the disk for one render
 * .why = a write-time budget check must measure the boot a proposed write would leave, before
 *        the write lands. the boot's own render reads its spec, its say files, and its walk
 *        through this overlay, so the count is the boot's own count of the proposed tree
 *
 * .note = a path absent from disk joins the walk; a path on disk is read from the overlay
 *   instead. no file on disk changes
 */
export type BootOverlay = ReadonlyMap<string, string>;
