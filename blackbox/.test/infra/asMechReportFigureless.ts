/**
 * .what = a report of the mechs with each figure out of it, and each word that rests on one
 * .why = a real invocation costs what it costs, so no two runs of a test have one figure alike
 */
export const asMechReportFigureless = (text: string): string =>
  text
    .replace(/ · 👀.*/g, '')
    .replace(/(?:[KMG]iB|CORE|TASK) [\d.]+/g, '<quant>')
    .replace(/\b[\d.]+m?s\b/g, '<span>')
    .replace(/(?:under )?[\d.]+%/g, '<share>');
