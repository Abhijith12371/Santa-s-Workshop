import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Confetti } from "./components/art/Confetti";
import { Reindeer } from "./components/art/Decor";
import { Snow } from "./components/art/Snow";
import { ErrorScreen, LoadingWorkshop } from "./components/StatusScreens";
import { TopBar } from "./components/ui/TopBar";
import { api, ApiError, type Health } from "./lib/api";
import { sfx } from "./lib/audio";
import { useEasterEggs } from "./lib/easterEggs";
import { recipientLabel, uid } from "./lib/format";
import { useSettings } from "./lib/settings";
import { setVoiceProvider, type VoiceProvider } from "./lib/speech";
import { setShoppingLive } from "./lib/shop";
import { useLocalStorage } from "./lib/storage";
import type { Currency, DebateResult, ElfId, FeedbackOption, Recipient, SavedGift } from "./types";
import type { SceneView, VerdictPhase } from "./components/three/WorkshopStage";
import { DebateStage } from "./views/DebateStage";
import { GiftForm } from "./views/GiftForm";
import { Intro } from "./views/Intro";
import { Landing } from "./views/Landing";
import { NiceList } from "./views/NiceList";
import { Verdict } from "./views/Verdict";

const WorkshopStage = lazy(() =>
  import("./components/three/WorkshopStage").then((m) => ({ default: m.WorkshopStage })),
);

type View = "landing" | "intro" | "form" | "loading" | "debate" | "verdict" | "nicelist" | "error";
type SeenGift = { name: string; elf?: string; estimatedPrice?: number };

export default function App() {
  const { settings } = useSettings();
  const [view, setView] = useState<View>("landing");
  const [exploreMode, setExploreMode] = useState<boolean>(location.hash === "#3d");
  const [activeElf, setActiveElf] = useState<ElfId | null>(null);
  const [verdictPhase, setVerdictPhase] = useState<VerdictPhase>("entrance");
  const [unwrapSignal, setUnwrapSignal] = useState(0);
  const [recipient, setRecipient] = useLocalStorage<Recipient | null>("lastRecipient", null);
  const [result, setResult] = useState<DebateResult | null>(null);
  const [seenGifts, setSeenGifts] = useState<SeenGift[]>([]);
  const [replacing, setReplacing] = useState<SavedGift | null>(null);
  const [savedResultIds, setSavedResultIds] = useState<string[]>([]);
  const [nice, setNice] = useLocalStorage<SavedGift[]>("niceList", []);
  const [introSeen, setIntroSeen] = useLocalStorage<boolean>("introSeen", false);
  const [xmasBudget, setXmasBudget] = useLocalStorage<{ amount: number; currency: Currency }>("christmasBudget", { amount: 0, currency: "INR" });
  const [health, setHealth] = useState<Health | null>(null);
  const [voiceProvider, setVoiceProviderState] = useState<VoiceProvider>("browser");
  const [error, setError] = useState<{ message: string; code: string; retry: () => void; canDemo: boolean } | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [forceDemo, setForceDemo] = useState(false);
  const [debateKey, setDebateKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [blizzard, setBlizzard] = useState(false);
  const [eggConfetti, setEggConfetti] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const returnView = useRef<View>("form");
  const starClicks = useRef(0);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setHealth(h);
        const vp: VoiceProvider = h.tts === "elevenlabs" ? "elevenlabs" : "browser";
        setVoiceProvider(vp);
        setShoppingLive(h.shopping === "live");
        setVoiceProviderState(vp);
      })
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setActiveElf(null);
    if (view !== "landing") setExploreMode(false);
    if (view !== "verdict") setVerdictPhase("entrance");
  }, [view]);

  const showToast = useCallback((t: string) => {
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 3500);
  }, []);

  /* ---------------- Easter eggs ---------------- */
  useEasterEggs(
    useCallback(() => {
      setBlizzard(true);
      sfx.chime();
      showToast("❄️ Konami blizzard! Rudolph approves.");
      window.setTimeout(() => setBlizzard(false), 9000);
    }, [showToast]),
    useCallback(() => {
      sfx.hohoho();
      showToast("🎅 Ho ho ho! Santa heard you.");
    }, [showToast]),
  );
  const onStar = () => {
    starClicks.current += 1;
    sfx.blip(2);
    if (starClicks.current >= 5) {
      starClicks.current = 0;
      setEggConfetti((c) => c + 1);
      sfx.sparkle();
      showToast("⭐ You found the North Star! Extra Christmas magic unlocked.");
    }
  };

  /* ---------------- API orchestration ---------------- */
  const run = useCallback(
    async (work: (signal: AbortSignal) => Promise<DebateResult>, opts: { regenerating: boolean; from: View }) => {
      if (busyRef.current) return; // prevent duplicate requests
      busyRef.current = true;
      setBusy(true);
      setRegenerating(opts.regenerating);
      returnView.current = opts.from;
      const controller = new AbortController();
      abortRef.current = controller;
      setView("loading");
      try {
        const res = await work(controller.signal);
        setResult(res);
        setSeenGifts((prev) => [...prev, ...res.gifts.map((g) => ({ name: g.name, elf: g.elf, estimatedPrice: g.estimatedPrice }))].slice(-30));
        setDebateKey((k) => k + 1);
        setView("debate");
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError("Something unexpected happened.", "UNKNOWN", 0);
        if (err.code === "CANCELLED") {
          setView(opts.from);
        } else {
          setError({
            message: err.message,
            code: err.code,
            canDemo: err.code !== "VALIDATION_ERROR",
            retry: () => {
              setError(null);
              void run(work, opts);
            },
          });
          setView("error");
        }
      } finally {
        busyRef.current = false;
        setBusy(false);
        abortRef.current = null;
      }
    },
    [],
  );

  const generate = (r: Recipient, demo = forceDemo) => {
    setRecipient(r);
    setSeenGifts([]);
    setReplacing(null);
    void run((signal) => api.generate(r, { demo, signal }), { regenerating: false, from: "form" });
  };

  const regenerate = (fb: { options: FeedbackOption[]; custom?: string }, base?: { r: Recipient; seen: SeenGift[]; winner?: string }) => {
    const r = base?.r ?? recipient;
    if (!r) return;
    const seen = base?.seen ?? seenGifts;
    const winner = base ? base.winner : result?.gifts.find((g) => g.id === result.verdict.winningGiftId)?.name;
    void run((signal) => api.regenerate(r, { gifts: seen, winningGiftName: winner }, fb, { demo: forceDemo, signal }), {
      regenerating: true,
      from: base ? "nicelist" : "verdict",
    });
  };

  const replaceFromNiceList = (item: SavedGift) => {
    setReplacing(item);
    setRecipient(item.recipient);
    const seen = [{ name: item.giftName, elf: item.elf, estimatedPrice: item.estimatedPrice }];
    setSeenGifts(seen);
    regenerate(
      { options: ["surprise"], custom: `Find a replacement for "${item.giftName}" — something different.` },
      { r: item.recipient, seen, winner: item.giftName },
    );
  };

  const save = () => {
    if (!result || !recipient) return;
    const g = result.gifts.find((x) => x.id === result.verdict.winningGiftId)!;
    const entry: SavedGift = {
      id: uid(),
      savedAt: new Date().toISOString(),
      recipient,
      recipientLabel: recipient.groupSize
        ? `${recipient.name ?? recipient.relationship ?? "Group"} (${recipient.groupSize} people)`
        : recipientLabel(recipient.name, recipient.relationship),
      giftName: g.name,
      description: g.description,
      estimatedPrice: g.estimatedPrice,
      quantity: recipient.groupSize,
      currency: g.currency,
      elf: g.elf,
      santaReason: result.verdict.reason,
      searchLinks: g.searchLinks,
      purchased: false,
    };
    if (replacing) {
      setNice((list) => list.map((i) => (i.id === replacing.id ? { ...entry, recipientLabel: replacing.recipientLabel } : i)));
      showToast("🔁 Replaced on Santa's Nice List!");
    } else {
      setNice((list) => [...list, entry]);
      showToast("📜 Saved to Santa's Nice List!");
    }
    setSavedResultIds((ids) => [...ids, result.id]);
    if (!xmasBudget.amount && nice.length === 0) setXmasBudget({ amount: 0, currency: g.currency });
    sfx.chime();
  };

  const goHome = () => {
    abortRef.current?.abort();
    setView("landing");
  };

  const demoMode = health ? health.mode === "demo" : null;
  const sceneView: SceneView = view;

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? "always" : "never"}>
      <div className="relative min-h-screen overflow-x-hidden bg-[#140b06]">
        {/* Persistent interactive 3D workshop room */}
        <Suspense fallback={null}>
          <WorkshopStage
            view={sceneView}
            activeElf={activeElf}
            exploreMode={exploreMode}
            verdictPhase={verdictPhase}
            onPickElf={(id) => {
              setActiveElf(id);
              setExploreMode(false);
            }}
            onStarClick={onStar}
            onOpenNiceList={() => {
              setExploreMode(false);
              setView("nicelist");
            }}
            onUnwrapVerdict={() => setUnwrapSignal((n) => n + 1)}
            onToast={showToast}
          />
        </Suspense>

        {/* Subtle edge vignette for HUD readability */}
        <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_45%,rgba(10,5,2,0.52)_100%)]" />

        <Snow intensity={blizzard ? 4 : 0.45} disabled={settings.reducedMotion && !blizzard} />
        <Confetti fire={eggConfetti} origin={{ x: 0.85, y: 0.25 }} />
        {blizzard && (
          <motion.div className="pointer-events-none fixed top-1/4 z-50 w-40" initial={{ x: "-20vw" }} animate={{ x: "120vw", y: [0, -40, 20, -30] }} transition={{ duration: 5, ease: "linear" }}>
            <Reindeer />
          </motion.div>
        )}

        <TopBar onHome={goHome} onNiceList={() => setView("nicelist")} niceCount={nice.length} demoMode={demoMode} voiceProvider={voiceProvider} />

        {demoMode && !exploreMode && (view === "form" || view === "landing") && (
          <div className="relative z-20 mx-auto -mt-1 mb-2 max-w-3xl px-4">
            <p className="rounded-full bg-gold/90 px-4 py-1.5 text-center text-xs font-bold text-wood-dark shadow-lg sm:text-sm">
              ✨ Demo mode: no DeepSeek API key is configured on the server, so debates use built-in templates. Add DEEPSEEK_API_KEY to <code>server/.env</code> for real AI.
            </p>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.main
            key={view === "debate" ? `debate-${debateKey}` : view}
            className={`relative z-10 ${view === "landing" || view === "verdict" ? "pointer-events-none" : ""}`}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.015 }}
            transition={{ duration: 0.28 }}
          >
            {view === "landing" && (
              <Landing
                activeElf={activeElf}
                exploreMode={exploreMode}
                onSelectElf={setActiveElf}
                onExploreMode={setExploreMode}
                onEnter={() => setView(introSeen ? "form" : "intro")}
                onNiceList={() => setView("nicelist")}
              />
            )}
            {view === "intro" && (
              <Intro
                onActiveElfChange={setActiveElf}
                onDone={() => {
                  setIntroSeen(true);
                  setView("form");
                }}
              />
            )}
            {view === "form" && <GiftForm initial={recipient} busy={busy} onSubmit={(r) => generate(r)} onMeetElves={() => setView("intro")} />}
            {view === "loading" && <LoadingWorkshop name={recipient?.name} regenerating={regenerating} onCancel={() => abortRef.current?.abort()} />}
            {view === "debate" && result && recipient && (
              <DebateStage result={result} recipient={recipient} onActiveElfChange={setActiveElf} onFinish={() => setView("verdict")} onExit={() => setView("form")} />
            )}
            {view === "verdict" && result && recipient && (
              <Verdict
                result={result}
                recipient={recipient}
                saved={savedResultIds.includes(result.id)}
                replacing={!!replacing}
                busy={busy}
                onPhaseChange={setVerdictPhase}
                unwrapSignal={unwrapSignal}
                onSave={save}
                onRegenerate={(fb) => regenerate(fb)}
                onReplay={() => {
                  setDebateKey((k) => k + 1);
                  setView("debate");
                }}
                onNewRecipient={() => {
                  setRecipient(null);
                  setResult(null);
                  setReplacing(null);
                  setView("form");
                }}
                onEdit={() => setView("form")}
              />
            )}
            {view === "nicelist" && (
              <NiceList
                items={nice}
                budget={xmasBudget}
                onBudget={setXmasBudget}
                onToggle={(id) => setNice((l) => l.map((i) => (i.id === id ? { ...i, purchased: !i.purchased } : i)))}
                onDelete={(id) => setNice((l) => l.filter((i) => i.id !== id))}
                onReplace={replaceFromNiceList}
                onStart={() => setView("form")}
                busy={busy}
              />
            )}
            {view === "error" && error && (
              <ErrorScreen
                message={error.message}
                code={error.code}
                onRetry={error.retry}
                onEdit={() => setView("form")}
                onDemo={
                  error.canDemo && !forceDemo && demoMode === false && recipient
                    ? () => {
                        setForceDemo(true);
                        generate(recipient, true);
                      }
                    : undefined
                }
              />
            )}
          </motion.main>
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-cranberry px-5 py-2.5 font-bold text-cream shadow-2xl ring-2 ring-gold/60"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {!exploreMode && view !== "landing" && (
          <footer className="no-print relative z-10 px-4 pb-6 pt-4 text-center text-xs text-cream/45">
            Gift prices are AI-generated estimates powered by DeepSeek. Shopping links are searches, not endorsements.
          </footer>
        )}
      </div>
    </MotionConfig>
  );
}
