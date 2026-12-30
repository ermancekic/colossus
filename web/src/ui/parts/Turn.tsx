/** A small arrow behind a number: where it is heading, and whether that is good for us. */
export const Turn = ({ up, good }: { up: boolean; good: boolean }) => (
  <i className={`turn ${up ? 'up' : 'down'} ${good ? 'good' : 'bad'}`} aria-hidden>
    {'\u2192'}
  </i>
);
