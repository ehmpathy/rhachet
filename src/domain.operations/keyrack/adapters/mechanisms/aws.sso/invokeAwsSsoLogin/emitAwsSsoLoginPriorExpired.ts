/**
 * .what = say, under the caller's branch, that a prior login's code expired unapproved
 * .why = a robot that re-runs after a code expired must see why a fresh code follows
 */
export const emitAwsSsoLoginPriorExpired = (input: {
  indent: string;
}): void => {
  console.log(
    `${input.indent}├─ ✗ the prior code expired unapproved; a fresh one follows`,
  );
};
