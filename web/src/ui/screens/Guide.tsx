import type { Catalog } from '../../generated/types';
import { t } from '../../i18n';
import { Dialog } from '../parts/Dialog';
import { Icon, type IconName } from '../parts/Sprite';

type Part = keyof ReturnType<typeof t.guide.parts>;
/** Beside each part of the text, in the same order. */
const PICTURES: Record<Part, IconName> = {
  goal: 'goal',
  looking: 'zoom',
  gathering: 'gatherer',
  food: 'food',
  building: 'build',
  lands: 'ruins',
  sky: 'night',
  beast: 'mood',
  frost: 'frost',
  attackers: 'reaver',
  dead: 'grave',
  fever: 'ill',
  tales: 'tale',
  red: 'altar',
};

export function Guide({ catalog, onClose }: { catalog: Catalog; onClose: () => void }) {
  const { keys } = t.guide;
  const parts = t.guide.parts(...catalog.appetite);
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
    ['I P J', keys.lists],
    [t.guide.arrows, keys.walk],
    ['Esc', keys.back],
    ['N', keys.sound],
    ['F1', keys.guide],
  ];
  return (
    <Dialog title={t.guide.title} onClose={onClose} sound="ui/page" className="guide-dialog">
      <div className="columns">
        <dl>
          {(Object.keys(PICTURES) as Part[]).map((part) => {
            const [title, text] = parts[part];
            return (
              <div key={part}>
                <Icon name={PICTURES[part]} />
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            );
          })}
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
