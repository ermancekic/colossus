import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { JOURNEYS_KEPT, saves, type Result, type SaveEntry } from '../../save';
import type { GameSession } from '../../sim/contract';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Icon } from '../parts/Sprite';

const LONGEST_NAME = 40;

interface SavesDialogProps {
  /** The journey that can be saved, `null` on the title screen. */
  session: GameSession | null;
  onLoad: (session: GameSession) => void;
  onClose: () => void;
}

export function SavesDialog({ session, onLoad, onClose }: SavesDialogProps) {
  const [entries, setEntries] = useState<readonly SaveEntry[] | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [name, setName] = useState(session?.beastName ?? '');
  const file = useRef<HTMLInputElement>(null);

  /** Shows what went wrong, or what `then` says about the result. */
  const settle = useCallback(<T,>(result: Result<T>, then?: (value: T) => string | void): void => {
    const text = result.ok ? then?.(result.value) : t.saves.errors[result.error];
    setNote(text ? { text, bad: !result.ok } : null);
  }, []);
  const refresh = useCallback(async () => {
    const result = await saves.list();
    if (result.ok) setEntries(result.value);
    else settle(result);
  }, [settle]);
  useEffect(() => void refresh(), [refresh]);

  const save = async () => {
    settle(await saves.save(session!, name.trim()), (entry) => t.saves.saved(entry.name));
    await refresh();
  };
  const importFile = async (chosen: File) => {
    settle(await saves.importFile(chosen), (entry) => t.saves.imported(entry.name));
    await refresh();
  };

  return (
    <Dialog title={t.saves.title} onClose={onClose} className="saves-dialog">
      {session && (
        <form
          className="line"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) void save();
          }}
        >
          <input
            aria-label={t.saves.nameNew}
            value={name}
            maxLength={LONGEST_NAME}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" icon="save" className="main" off={!name.trim()}>
            {t.saves.saveNew}
          </Button>
        </form>
      )}
      {note && (
        <p role="status" className={note.bad ? 'state lacking' : 'state'}>
          <Icon name={note.bad ? 'warning' : 'check'} />
          {note.text}
        </p>
      )}
      {entries?.length === 0 && <p className="soft">{t.saves.empty}</p>}
      <ul className="save-list">
        {entries?.map((entry) => (
          <Entry
            key={entry.id}
            entry={entry}
            loadTip={session ? t.saves.loadAbout : undefined}
            onLoad={async () => {
              // What is being played right now must not get lost for it.
              const kept = session && (await saves.autosave(session));
              if (kept && !kept.ok && kept.error !== 'apart') return settle(kept);
              settle(await saves.load(entry.id), onLoad);
            }}
            onRename={async (next) => {
              settle(await saves.rename(entry.id, next));
              await refresh();
            }}
            onExport={async () => settle(await saves.exportFile(entry.id))}
            onRemove={async () => {
              settle(await saves.remove(entry.id));
              await refresh();
            }}
          />
        ))}
      </ul>
      <div className="line">
        <span className="soft">{t.saves.kept(JOURNEYS_KEPT)}</span>
        <input
          ref={file}
          type="file"
          accept=".json"
          hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = '';
            if (chosen) void importFile(chosen);
          }}
        />
        <Button icon="import" onClick={() => file.current!.click()}>
          {t.saves.import}
        </Button>
      </div>
    </Dialog>
  );
}

interface EntryProps {
  entry: SaveEntry;
  loadTip?: string;
  onLoad: () => void;
  onRename: (name: string) => void;
  onExport: () => void;
  onRemove: () => void;
}

function Entry({ entry, loadTip, onLoad, onRename, onExport, onRemove }: EntryProps) {
  const [name, setName] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  if (name !== null) {
    return (
      <li>
        <form
          className="line"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) onRename(name.trim());
            setName(null);
          }}
        >
          <input
            autoFocus
            aria-label={t.saves.rename}
            value={name}
            maxLength={LONGEST_NAME}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" icon="check" tip={t.saves.renameDone} />
          <Button icon="close" tip={t.build.cancel} onClick={() => setName(null)} />
        </form>
      </li>
    );
  }
  return (
    <li className={entry.stretch === undefined ? undefined : 'start'}>
      <span className="save-words">
        <strong>{titleOf(entry)}</strong>
        <span className="soft">
          {[
            entry.auto ? null : entry.beastName,
            entry.stretch === undefined && t.saves.stretch(entry.leg + 1),
            t.people.count(entry.people),
            t.format.clock(entry.tick),
            entry.outcome && t.saves.ended[entry.outcome],
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
      </span>
      <span className="soft">{t.format.date(entry.savedAt)}</span>
      {sure ? (
        <span className="row end sure">
          <Button icon="skull" className="danger" onClick={onRemove}>
            {t.saves.removeSure}
          </Button>
          <Button autoFocus onClick={() => setSure(false)}>
            {t.saves.removeNot}
          </Button>
        </span>
      ) : (
        <>
          <Button icon="load" tip={loadTip} onClick={onLoad}>
            {t.saves.load}
          </Button>
          {entry.auto ? <span /> : <Button onClick={() => setName(entry.name)}>{t.saves.rename}</Button>}
          <Button icon="export" tip={t.saves.export} onClick={onExport} />
          <Button icon="trash" tip={t.saves.remove} onClick={() => setSure(true)} />
        </>
      )}
    </li>
  );
}

const titleOf = ({ auto, name, beastName, stretch }: SaveEntry): string =>
  !auto ? name : stretch === undefined ? beastName : t.saves.start(stretch + 1);
