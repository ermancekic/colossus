import { useTexts } from '../../i18n';
import { Dialog } from '../parts/Dialog';
import { Icon, type IconName } from '../parts/Sprite';

/** One for each part of the text. */
const PICTURES: readonly IconName[] = ['goal', 'gatherer', 'weight', 'mood', 'bed'];

export function Guide({ onClose }: { onClose: () => void }) {
  const t = useTexts();
  const { keys } = t.guide;
  const rows: readonly [string, string][] = [
    [t.common.space, keys.pause],
    ['1 2 3', keys.speed],
    ['Q W E R', keys.pace],
    ['H', keys.horn],
    ['F', keys.feed],
    ['K', keys.pet],
    ['G', keys.brace],
    ['B', keys.build],
    ['V', keys.stores],
    ['L', keys.people],
    [t.guide.arrows, keys.walk],
    ['Esc', keys.back],
    ['F1', keys.guide],
  ];
  return (
    <Dialog title={t.guide.title} onClose={onClose} className="guide-dialog">
      <div className="columns">
        <dl>
          {t.guide.parts.map(([title, text], i) => (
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
