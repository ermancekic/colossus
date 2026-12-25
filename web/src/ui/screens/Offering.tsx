import { useEffect, useState } from 'react';
import type { Boon, Reject, ResidentInfo } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { clothesOf } from '../art';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Icon, Sprite } from '../parts/Sprite';
import { residentIds } from '../play/tables';

const BOONS: readonly Boon[] = ['calm', 'warmth', 'flesh'];
/** Nobody is given with a slip of the hand. */
const PAUSE_MS = 3_000;

interface OfferingProps {
  session: GameSession;
  onClose: () => void;
}

/** Who is given, and what for. Then a moment to think, and only then it is done. */
export function Offering({ session, onClose }: OfferingProps) {
  const [everyone] = useState(() =>
    residentIds(session)
      .map((id) => session.resident(id))
      .filter((person) => person !== null)
      .sort((a, b) => a.spirit - b.spirit),
  );
  const [warmth] = useState(() => session.hud.get().deeds.warmth);
  const [since] = useState(() => new Map(session.book().map((named) => [named.id, named.joined])));
  const [chosen, setChosen] = useState<ResidentInfo | null>(null);
  const [boon, setBoon] = useState<Boon>('calm');
  const [facing, setFacing] = useState(false);
  const [refused, setRefused] = useState<Reject | null>(null);

  const give = () => {
    const { ok, reject } = session.send({ do: 'offer', resident: chosen!.id, boon });
    if (ok) return onClose();
    setRefused(reject);
    setFacing(false);
  };

  if (facing && chosen) {
    return (
      <Dialog title={chosen.name} className="offer-dialog facing">
        <LastLook person={chosen} boon={boon} onNo={() => setFacing(false)} onYes={give} />
      </Dialog>
    );
  }
  return (
    <Dialog title={t.offering.title} onClose={onClose} className="offer-dialog">
      <div className="columns">
        <ul className="candidates" aria-label={t.offering.who}>
          {everyone.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="card candidate"
                aria-pressed={chosen?.id === person.id}
                onClick={() => {
                  setChosen(person);
                  setRefused(null);
                }}
              >
                <Sprite spec={clothesOf(person)} tag="idle" />
                <strong>{person.name}</strong>
                <span>{tradeOf(person)}</span>
                <span className="soft">{t.people.joined(since.get(person.id) ?? 0)}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="boons" role="group" aria-label={t.offering.what}>
          {BOONS.map((entry) => (
            <button
              key={entry}
              type="button"
              className="card boon"
              aria-pressed={entry === boon}
              onClick={() => setBoon(entry)}
            >
              <Icon name={entry} />
              <strong>{t.offering.boons[entry]}</strong>
              <span>{t.offering.effects[entry](session.catalog.deeds, session.beastName, warmth)}</span>
            </button>
          ))}
        </div>
      </div>
      {refused && (
        <p role="status" className="state lacking">
          <Icon name="warning" />
          {t.rejects(refused)}
        </p>
      )}
      <div className="row end">
        <Button className="large" onClick={onClose}>
          {t.offering.nobody}
        </Button>
        <Button icon="offer" className="large danger" off={!chosen} onClick={() => setFacing(true)}>
          {chosen ? t.offering.choose(chosen.name) : t.offering.who}
        </Button>
      </div>
    </Dialog>
  );
}

interface LastLookProps {
  person: ResidentInfo;
  boon: Boon;
  onNo: () => void;
  onYes: () => void;
}

function LastLook({ person, boon, onNo, onYes }: LastLookProps) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), PAUSE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <Sprite spec={clothesOf(person)} tag="idle" className="last-look" />
      <p>{t.offering.lastLook[person.id % t.offering.lastLook.length]!}</p>
      <p className="soft">{t.offering.price(tradeOf(person), t.offering.boons[boon])}</p>
      <div className="row centered">
        <Button className="large main" autoFocus onClick={onNo}>
          {t.offering.no(person.name)}
        </Button>
        <Button
          icon="offer"
          className={ready ? 'large danger' : 'large danger pausing'}
          off={!ready}
          style={{ '--pause': `${PAUSE_MS}ms` } as React.CSSProperties}
          onClick={onYes}
        >
          {t.offering.yes}
        </Button>
      </div>
    </>
  );
}

const tradeOf = (person: ResidentInfo): string => (person.job ? t.jobs[person.job].task : t.offering.freeHand);
