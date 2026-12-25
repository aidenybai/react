/**
 * Laws are functions that are checked for all their arguments. One law is the whole run, since what it
 * leaves in the page is no state for the next one. A failure is a state for the invariant `holds`:
 * when an action throws, tla-ts runs it again to tell where, and that takes minutes in React.
 */
let hasRun = false;
let problem = '';

export const law = (run: () => void): void => {
  if (hasRun) return;
  hasRun = true;
  try {
    run();
  } catch (error) {
    problem = String(error);
  }
};
export const getProblem = (): string => problem;
