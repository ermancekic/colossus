import type { CSSProperties, ReactNode } from 'react';
import { plates, type PlateName } from '../../assets/manifest';
import { artUrl, fileUrl } from '../art';
import { Sprite } from '../parts/Sprite';
import { BACK, type Figure, LOST_ABOVE, type Picture as Shown, roadOf, type Stage, type Tile } from './pictures';

const plateUrl = (name: PlateName) => `url(${fileUrl(plates[name])})`;

/** The game itself, painted small. */
const Plate = ({ name }: { name: PlateName }) => (
  <div
    className="plate"
    aria-hidden
    style={{ backgroundImage: plateUrl(name), backgroundPositionY: `${LOST_ABOVE[name] ?? 100}%` }}
  />
);

function OnStage({ spec, tag, round, lift, wears }: Figure) {
  return (
    <span className="figure" style={lift ? { marginBottom: lift } : undefined}>
      <Sprite spec={spec} tag={tag} round={round} />
      {wears && (
        <Sprite
          spec={wears.spec}
          tag={wears.tag}
          round={wears.round}
          className="worn"
          style={{ left: wears.at[0], top: wears.at[1] }}
        />
      )}
    </span>
  );
}

/** Whoever or whatever it is, on the ground where it belongs, all of it enlarged alike. */
function OnGround({ scale, ground, figures }: Stage) {
  const layer = (image: string): ReactNode => <i style={{ backgroundImage: image }} />;
  return (
    <div className={`stage ${ground === null ? 'bare' : ground === 'back' ? 'back' : 'road'}`} aria-hidden>
      <div className="diorama" style={{ '--scale': scale } as CSSProperties}>
        {ground === 'back' ? layer(artUrl(BACK.fur)) : ground && layer(artUrl(roadOf(ground)))}
        <div className="figures">
          {figures.map((figure, i) => (
            <OnStage key={i} {...figure} />
          ))}
        </div>
        {/* The grass hides their feet, as in the town. */}
        {ground === 'back' && layer(artUrl(BACK.grass))}
      </div>
    </div>
  );
}

export const Picture = ({ picture }: { picture: Shown }) =>
  'plate' in picture ? <Plate name={picture.plate} /> : <OnGround {...picture} />;

/** In the list everything stands still, or nobody could read it. */
export function TilePicture({ tile }: { tile: Tile }) {
  const [x, y] = tile.at;
  if ('plate' in tile)
    return (
      <i
        className="thumb"
        aria-hidden
        style={{ backgroundImage: plateUrl(tile.plate), backgroundPosition: `${-x}px ${-y}px` }}
      />
    );
  const { spec, tag } = tile.figure;
  return (
    <i className="thumb" aria-hidden>
      <Sprite spec={spec} tag={tag} style={{ zoom: tile.scale, left: -x, top: -y }} />
    </i>
  );
}
