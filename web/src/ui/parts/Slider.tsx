import type { CSSProperties } from 'react';

interface SliderProps {
  name: string;
  /** Whole steps from 0 on. */
  value: number;
  most: number;
  /** What the value means, for whoever does not see it. */
  text: string;
  off?: boolean;
  onChange: (value: number) => void;
}

/** A groove with a peg in it. Mouse, arrow keys and touch, as the browser does it. */
export function Slider({ name, value, most, text, off, onChange }: SliderProps) {
  return (
    <label className={off ? 'slider off' : 'slider'}>
      <span>{name}</span>
      <input
        type="range"
        min={0}
        max={most}
        step={1}
        value={value}
        aria-valuetext={text}
        style={{ '--part': value / most } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
