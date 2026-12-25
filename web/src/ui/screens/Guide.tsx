import type { Catalog } from '../../generated/types';
import { t } from '../../i18n';
import { Dialog } from '../parts/Dialog';
import { Icon, type IconName } from '../parts/Sprite';

/** One for each part of the text. */
const PICTURES: readonly IconName[] = [
  'goal',
  'zoom',
  'gatherer',
  'food',
  'build',
  'mood',
  'frost',
  'reaver',
  'grave',
  'tale',
  'altar',
];

export function Guide({ catalog, onClose }: { catalog: Catalog; onClose: () => void }) {
  const { keys } = t.guide;
  const rows: readonly [string, string][] = [
    [t.common.space, keys.pause],
    ['1 2 3', keys.speed],
    ['Q W E R', keys.pace],
    ['A D', keys.look],
    ['F S', keys.feed],
    ['H', keys.horn],
    ['X', keys.brace],
    ['C V T G', keys.blows],
    ['M', keys.arms],
    ['L', keys.burn],
    ['B', keys.build],
    ['I P', keys.lists],
    [t.guide.arrows, keys.walk],
    ['Esc', keys.back],
    ['F1', keys.guide],
  ];
  return (
    <Dialog title={t.guide.title} onClose={onClose} className="guide-dialog">
      <div className="columns">
        <dl>
          {t.guide.parts(...catalog.appetite).map(([title, text], i) => (
            <div key={title}>
              <Icon name={PICTURES[i]!} />
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <table>
          <caption>{t.guide.keysTitle}</caption>
          <tbody>
            {rows.map(([key, does]) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{does}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
