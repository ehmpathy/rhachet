/**
 * .what = how much of what a role declares of its hooks could be read
 *
 * .note = `whole`: all of it, so what it declares no more is gone
 * .note = `part`: a fault hides some of it, so what it declares no more may be only out of view
 * .note = `none`: its package won't load, so it says naught
 */
export type RoleHooksRead = 'whole' | 'part' | 'none';

/**
 * .what = a role, with how much of its hooks could be read
 * .why = each writer of hooks asks it before it takes one away, so it goes where the role goes
 */
export type HasHooksRead<T> = T & { hooksRead: Exclude<RoleHooksRead, 'none'> };
