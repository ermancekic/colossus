import { colossus } from './trace.ts';

/** Before all browser tests: compiles the command line tool, so that no test has to wait for it. */
export default function compile(): void {
  colossus('trace');
}
