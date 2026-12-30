import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Catalog } from '../../generated/types';
import { t } from '../../i18n';
import { sounds } from '../../sound';
import { loadArt } from '../art';
import {
  type Chapter,
  chapterOf,
  type Entry,
  type EntryId,
  type Fact,
  KEYS,
  type Link,
  pagesOf,
  type Row,
} from '../guide/entries';
import { figuresOf } from '../guide/pictures';
import { Picture, TilePicture } from '../guide/Picture';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Keyed } from '../parts/Keyed';
import { Icon, type IconName } from '../parts/Sprite';

const CHAPTER_ICONS: Record<Chapter, IconName> = {
  basics: 'goal',
  town: 'build',
  goods: 'wood',
  people: 'people',
  beast: 'mood',
  lands: 'meadow',
  foes: 'reaver',
  sky: 'day',
};
const CHAPTERS = Object.keys(CHAPTER_ICONS) as Chapter[];

const STEPS: Partial<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Where the book was closed the last time. */
let bookmark: EntryId = 'basics/goal';

/** The field guide: on the left everything there is in this chapter, on the right one thing of it. */
export function Guide({ catalog, at, onClose }: { catalog: Catalog; at?: EntryId | null; onClose: () => void }) {
  const pages = useMemo(() => pagesOf(catalog), [catalog]);
  const all = useMemo(() => CHAPTERS.flatMap((chapter) => pages[chapter]), [pages]);
  /** The page that is open, and before it those that led there. */
  const [trail, setTrail] = useState<readonly EntryId[]>([at ?? bookmark]);
  const id = trail.at(-1)!;
  const entry = all.find((one) => one.id === id) ?? all[0]!;
  const chapter = chapterOf(entry.id);
  const chosen = useRef<HTMLButtonElement>(null);

  // What lies open comes first.
  useEffect(() => void loadArt(figuresOf(pages[chapter])), [pages, chapter]);
  // Then all the others, one after the other, so that nobody turns to a page without its pictures.
  useEffect(() => {
    let closed = false;
    void (async () => {
      for (const name of CHAPTERS) if (!closed) await loadArt(figuresOf(pages[name]));
    })();
    return () => {
      closed = true;
    };
  }, [pages]);
  // The keys would go nowhere if the button they were on is gone.
  useLayoutEffect(() => {
    bookmark = entry.id;
    chosen.current?.focus();
  }, [entry]);

  const turn = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    sounds.play('ui/page');
    setTrail([all[(all.indexOf(entry) + step + all.length) % all.length]!.id]);
  };
  return (
    <Dialog title={t.guide.title} onClose={onClose} sound="ui/page" className="guide-dialog">
      <div className="field-guide" onKeyDown={turn}>
        <nav className="bookmarks">
          {CHAPTERS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === chapter}
              data-sound="ui/page"
              onClick={() => setTrail([pages[name][0]!.id])}
            >
              <Icon name={CHAPTER_ICONS[name]} />
              {t.guide.chapters[name]}
            </button>
          ))}
        </nav>
        <ul className="guide-index" aria-label={t.guide.chapters[chapter]}>
          {pages[chapter].map((one) => (
            <li key={one.id}>
              <button
                ref={one === entry ? chosen : undefined}
                type="button"
                aria-current={one === entry ? 'page' : undefined}
                data-first={one === entry || undefined}
                data-sound="ui/page"
                onClick={() => setTrail([one.id])}
              >
                <TilePicture tile={one.tile} />
                {one.name}
              </button>
            </li>
          ))}
        </ul>
        <Page
          key={entry.id}
          entry={entry}
          onFollow={(to) => setTrail([...trail, to])}
          onBack={trail.length > 1 ? () => setTrail(trail.slice(0, -1)) : null}
        />
      </div>
    </Dialog>
  );
}

function Page({
  entry: { id, name, picture, text, tip, facts, rows },
  onFollow,
  onBack,
}: {
  entry: Entry;
  onFollow: (to: EntryId) => void;
  onBack: (() => void) | null;
}) {
  return (
    <article className="guide-page" aria-label={name}>
      <header>
        <h3>{name}</h3>
        {onBack && (
          <Button icon="back" data-sound="ui/page" onClick={onBack}>
            {t.guide.back}
          </Button>
        )}
      </header>
      {id === KEYS ? (
        <Keys />
      ) : (
        <>
          <div className="sight">
            <Picture picture={picture} />
            <Facts facts={facts} />
          </div>
          <p>
            <Keyed text={text} />
          </p>
          {rows.length > 0 && (
            <dl>
              {rows.map((row) => (
                <Fragment key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>
                    <Told row={row} onFollow={onFollow} />
                  </dd>
                </Fragment>
              ))}
            </dl>
          )}
          {tip && (
            <p className="tip-line">
              <Icon name="info" />
              <span>
                <Keyed text={tip} />
              </span>
            </p>
          )}
        </>
      )}
    </article>
  );
}

const Facts = ({ facts }: { facts: readonly Fact[] }) =>
  facts.length > 0 && (
    <ul className="fact-list">
      {facts.map(({ icon, text }) => (
        <li key={text}>
          <Icon name={icon} />
          {text}
        </li>
      ))}
    </ul>
  );

function Told({ row: { text, facts = [], links = [] }, onFollow }: { row: Row; onFollow: (to: EntryId) => void }) {
  return (
    <>
      {text && <Keyed text={text} />}
      <Facts facts={facts} />
      {links.length > 0 && (
        <ul className={links.some(({ note }) => note) ? 'links told' : 'links'}>
          {links.map((link) => (
            <li key={link.to + (link.note ?? '')}>
              <Way link={link} onFollow={onFollow} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The way to another page, and what there is to say about it. */
const Way = ({ link: { to, icon, name, note, plenty }, onFollow }: { link: Link; onFollow: (to: EntryId) => void }) => (
  <>
    <button type="button" className="way-to" data-sound="ui/page" onClick={() => onFollow(to)}>
      <Icon name={icon} />
      <span>{name}</span>
    </button>
    {plenty && <Plenty least={plenty[0]} most={plenty[1]} />}
    {note && <span className="note">{note}</span>}
  </>
);

/** Three grains: full ones are always there, half ones with some luck. */
const Plenty = ({ least, most }: { least: number; most: number }) => (
  <span className="plenty" role="img" aria-label={t.guide.plenty(least, most)} data-tip={t.guide.plenty(least, most)}>
    {[1, 2, 3].map((grain) => (
      <i key={grain} className={grain <= least ? 'sure' : grain <= most ? 'maybe' : ''} />
    ))}
  </span>
);

function Keys() {
  const { keys, arrows } = t.guide;
  const rows: readonly (readonly [string, string])[] = [
    [t.common.space, keys.pause],
    ['1 2 3', keys.speed],
    ['Q W E R', keys.pace],
    ['A D', keys.look],
    ['F S', keys.care],
    ['H', keys.horn],
    ['X', keys.brace],
    ['C V T G', keys.blows],
    ['M', keys.arms],
    ['L', keys.burn],
    ['B', keys.build],
    ['I P J', keys.lists],
    [arrows, keys.walk],
    ['F1', keys.guide],
    ['Esc', keys.back],
    ['N', keys.sound],
    ['F11', keys.screen],
  ];
  return (
    <table className="keys">
      <tbody>
        {rows.map(([key, does]) => (
          <tr key={key}>
            <th scope="row">
              {(key.length > 1 && /^. /.test(key) ? key.split(' ') : [key]).map((one) => (
                <kbd key={one} className="key">
                  {one}
                </kbd>
              ))}
            </th>
            <td>{does}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
