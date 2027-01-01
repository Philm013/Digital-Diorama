import { useEffect, useMemo, useState } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { uid } from 'world-engine/core/util';
import type { Region } from 'world-engine/region/types';
import { ownThings, regionAgain } from '../../biomes/region';
import type { DioramaDoc } from '../../engine/types';
import { makeThumb, saveProject, type Settings } from '../../storage/projects';
import { Btn, Toggle } from '../common';
import { Modal } from '../Modal';
import { useEngine } from '../store';
import WorldBuilder from './WorldBuilder';

/**
 * The world builder again, over the studio, for the large environment that is open there: it starts from the plan the
 * land was made from. The land is laid out anew; what the student has placed stays, and what they have is kept as a copy.
 */
export default function Replan({ settings, updateSettings, onExit, onReopen }: { settings: Settings; updateSettings: (s: Settings) => void; onExit: () => void; onReopen: (doc: DioramaDoc) => void }) {
  const engine = useEngine(), doc = useMemo(() => engine.serialize(), [engine]), own = useMemo(() => ownThings(doc).length, [doc]);
  const [anew, setAnew] = useState<{ region: Region; words: { title: string; author: string } } | null>(null), [copy, setCopy] = useState(true), [busy, setBusy] = useState(false), [full, setFull] = useState(false);
  // (nobody sees the studio meanwhile)
  useEffect(() => { engine.rest(true); return () => engine.rest(false); }, [engine]);
  const lay = async () => {
    if (!anew || busy) return;
    setBusy(true);
    setFull(false);
    if (copy && !(await saveProject({ ...doc, id: uid('d'), title: `${doc.title} (before)`, updated: Date.now() }, await makeThumb(engine.screenshot())))) { setFull(true); setBusy(false); return; }
    onReopen(regionAgain(doc, anew.region, { ...anew.words, quality: settings.quality }));
  };
  return (
    <div className="fixed inset-0 z-[70]">
      <WorldBuilder settings={settings} updateSettings={updateSettings} start={doc.region!.plan} title={doc.title} verb="Build it again" onExit={onExit} onBuild={(region, words) => setAnew({ region, words })}>
        <Modal open={!!anew} onClose={() => { if (!busy) setAnew(null); }} icon="🗺️" accent="#2f8f83" title="Lay out the land again?" subtitle={doc.title}>
          <div className="space-y-3 pb-1 text-[14px] font-semibold leading-snug text-ink/80">
            <p>The land, its plants, its buildings and its animals are made from the new plan. Hills, paint and plants that were changed by hand since it was built go with the old land.</p>
            <p>{own ? `The ${own === 1 ? 'one thing' : `${own} things`} you placed yourself, or gave code or a note, ${own === 1 ? 'stays' : 'stay'} where ${own === 1 ? 'it is' : 'they are'}.` : 'There is nothing here yet that you placed yourself.'}</p>
            <Toggle label="Keep a copy of the diorama as it is now" checked={copy} onChange={setCopy} />
            {full && <p role="alert" className="text-red-700">There is no room for a copy on this device. Make some on the home screen, or go on without one.</p>}
            <div className="flex gap-2 pt-1">
              <Btn size="lg" className="flex-1" disabled={busy} onClick={() => setAnew(null)}>Not yet</Btn>
              <Btn size="lg" variant="go" className="flex-1" disabled={busy} onClick={() => void lay()}>{busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />} Build it again</Btn>
            </div>
          </div>
        </Modal>
      </WorldBuilder>
    </div>
  );
}
