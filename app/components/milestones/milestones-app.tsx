"use client";

import { useEffect, useRef, useState } from "react";
import { deleteMilestoneAction, listMilestonesAction, saveMilestoneAction } from "@/app/milestones/actions";
import { photoUrl } from "../photos/types";
import { noonOf, sentenceCase, toLocalDateInputValue } from "../schedule/format";
import { TrophyPicture } from "../trmnl/platinum/art";
import { inkInset } from "../trmnl/platinum/chrome";
import { chicago } from "../trmnl/platinum/fonts";
import { Tile } from "../trmnl/platinum/icons";
import { artPixel } from "../ui/art-pixel";
import { INK } from "../ui/bevel";
import { Button } from "../ui/button";
import { ListHeading } from "../ui/list-heading";
import { Scene } from "../ui/scene";
import { Well } from "../ui/well";
import { ageOn } from "./age";
import { FIRST_KEYS, FIRSTS, type First, type MilestoneDTO, type MilestoneInput } from "./firsts";
import { FIRST_GLYPHS, STAR } from "./glyphs";
import { MilestoneForm } from "./milestone-form";

const glyphOf = (first: First | null) => (first ? FIRST_GLYPHS[first] : STAR);
const LINE = "1px solid #e0e0e0";

/** The latest one, over the shelf where he keeps them. */
function Latest({ milestone: m }: { milestone: MilestoneDTO | undefined }) {
  const title = m ? sentenceCase(m.title) : "Any day now";
  return (
    <div className="relative" style={{ borderBottom: `1px solid ${INK}` }}>
      <Scene>{(px) => <TrophyPicture px={px} />}</Scene>
      <h2 className={`${chicago.className} absolute left-5 top-4 line-clamp-2 leading-tight`} style={{ fontSize: "1.35rem", color: "#fff", maxWidth: "54%", marginLeft: `${-inkInset(title)}em` }}>{title}</h2>
    </div>
  );
}

/**
 * My Milestones: what Leo has done, newest first, and what he's still working on. As in
 * My Day, a solid icon happened and a dotted one hasn't yet; tap a dotted one when it does.
 */
export function MilestonesApp() {
  const [done, setDone] = useState<MilestoneDTO[] | null>(null);
  const [form, setForm] = useState<(MilestoneInput & { id?: string }) | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    listMilestonesAction().then(
      (list) => alive && setDone(list),
      () => alive && setError("I can't remember what I've done. Try opening this again."),
    );
    return () => {
      alive = false;
    };
  }, []);

  const edit = (next: MilestoneInput & { id?: string }) => {
    setForm(next);
    root.current?.parentElement?.scrollTo({ top: 0 });
  };
  const start = (first: First | null) =>
    edit({ title: first ? FIRSTS[first] : "", first, happenedOn: toLocalDateInputValue(new Date()), story: null, photoId: null });

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setForm(null);
      setDone(await listMilestonesAction());
    } catch {
      setError("That didn't save. Try again.");
    }
    setBusy(false);
  }

  if (!done) return <p className="px-2 py-3 text-small">{error ?? "Thinking back…"}</p>;
  const waiting = FIRST_KEYS.filter((k) => !done.some((m) => m.first === k));

  return (
    // The headings stick right under the title bar: this window has no margin of its own.
    <div ref={root} className="[--list-top:0px]">
      {!form && <Latest milestone={done[0]} />}
      <div className="flex flex-col gap-2 p-2">
        {!form && <Button onClick={() => start(null)}>I did something new</Button>}
        {error && <p className="text-small" style={{ color: "#a00000" }}>{error}</p>}
        {form && (
          <MilestoneForm
            key={form.id ?? form.first ?? "new"}
            start={form}
            busy={busy}
            onSave={(m) => void run(() => saveMilestoneAction({ ...m, id: form.id }))}
            onCancel={() => setForm(null)}
          />
        )}

        {!form && (
          <Well>
            {done.length > 0 && (
              <>
                <ListHeading first aside={done.length}>Things I can do</ListHeading>
                <ul>
                  {done.map((m, i) => {
                    const open = m.id === openId;
                    return (
                      <li key={m.id} style={{ borderTop: i ? LINE : "none" }}>
                        <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : m.id)} className="flex w-full items-center gap-2 p-1.5 text-left">
                          <Tile glyph={glyphOf(m.first)} cells={16} px={artPixel()} />
                          <span className={`min-w-0 flex-1 font-bold leading-tight ${open ? "" : "truncate"}`}>{sentenceCase(m.title)}</span>
                          {m.happenedOn && <span className="shrink-0 text-small">{ageOn(m.happenedOn)}</span>}
                        </button>
                        {open && (
                          <div className="flex flex-col gap-2 px-1.5 pb-2">
                            {m.happenedOn && <p className="text-small">{noonOf(m.happenedOn).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>}
                            {m.story && <p className="selectable whitespace-pre-wrap leading-snug">{m.story}</p>}
                            {m.photoId && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={photoUrl(m.photoId, "full")} alt="" draggable={false} className="block w-full border border-ink bg-ink object-contain" style={{ height: "min(50vh, 26rem)" }} />
                            )}
                            <div className="flex gap-2">
                              <Button className="flex-1" onClick={() => edit(m)}>Edit</Button>
                              <Button disabled={busy} onClick={() => confirm(`Delete "${m.title}"?`) && void run(() => deleteMilestoneAction({ id: m.id }))}>Delete</Button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {waiting.length > 0 && (
              <>
                <ListHeading first={!done.length} aside="Tap when I do it">Still working on it</ListHeading>
                <ul>
                  {waiting.map((k, i) => (
                    <li key={k} style={{ borderTop: i ? LINE : "none" }}>
                      <button type="button" onClick={() => start(k)} className="flex w-full items-center gap-2 p-1.5 text-left">
                        <Tile glyph={FIRST_GLYPHS[k]} planned cells={16} px={artPixel()} />
                        <span className="min-w-0 flex-1 truncate leading-tight">{FIRSTS[k]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Well>
        )}
      </div>
    </div>
  );
}
