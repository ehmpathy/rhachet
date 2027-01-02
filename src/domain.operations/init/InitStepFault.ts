/**
 * .what = a step of an init that broke, and why
 * .why = whoever ran the step hands it on, to be told now and at the next stop
 */
export interface InitStepFault {
  step: string;
  error: Error;
}
