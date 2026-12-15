// ============================================================================
// HYPERTROPHY OS — 1v1 Buddy Pairing & Mock Preview Modal
// ============================================================================

import { Check, Copy, Link2, ShieldCheck, Unlink, Users, X, Zap } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { BuddyPairConfig, GymPact, LemurminLiveSnapshot, MockBuddyPreset } from '../types/lemurmin'
import { getIsoWeekKey } from '../utils/avatarEngine'
import {
  buildMockBuddySnapshot,
  getBuddySyncAdapter,
  writeBuddyConfig,
} from '../utils/buddySync'
import {
  createGymPact,
  evaluateGymPactState,
  getLocalDateKey,
  readMockBuddyTrainedToday,
  readMockGymPact,
  writeMockBuddyTrainedToday,
  writeMockGymPact,
} from '../utils/gymPactStore'
import { addMockBuddyPokes } from '../utils/pokeBattleStore'
import { playDeleteOrError, playSetComplete, playUiTick } from '../utils/soundEngine'

interface BuddyPairingModalProps {
  config: BuddyPairConfig
  fallbackDisplayName: string
  mySnapshot: LemurminLiveSnapshot
  onUpdateConfig: (next: BuddyPairConfig) => void
  onMockPactChange?: () => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export function BuddyPairingModal({
  config,
  fallbackDisplayName,
  mySnapshot,
  onUpdateConfig,
  onMockPactChange,
  onNotify,
  onClose,
}: BuddyPairingModalProps) {
  const { tr } = useLanguage()
  const adapter = getBuddySyncAdapter()

  const [nameDraft, setNameDraft] = useState(
    config.customDisplayName || fallbackDisplayName || ''
  )
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const isLinked = Boolean(config.pairCode && config.slot)

  const saveConfig = (next: BuddyPairConfig) => {
    writeBuddyConfig(next)
    onUpdateConfig(next)
  }

  const handleSaveName = () => {
    playUiTick()
    const next: BuddyPairConfig = {
      ...config,
      customDisplayName: nameDraft.trim(),
    }
    saveConfig(next)
    onNotify(tr('Name gespeichert', 'Name saved'))
  }

  const handleCreatePair = async () => {
    setBusy(true)
    setErrorMsg(null)
    try {
      const snap: LemurminLiveSnapshot = {
        ...mySnapshot,
        displayName: nameDraft.trim() || mySnapshot.displayName,
      }
      const { pairCode, slot } = await adapter.createPair(snap)
      const next: BuddyPairConfig = {
        ...config,
        customDisplayName: nameDraft.trim(),
        pairCode,
        slot,
        mockEnabled: false,
        cachedBuddySnapshot: null,
      }
      saveConfig(next)
      playSetComplete()
      onNotify(tr(`Code ${pairCode} erstellt`, `Code ${pairCode} created`))
    } catch {
      playDeleteOrError()
      setErrorMsg(tr('Konnte Pair-Code nicht erstellen.', 'Could not create pair code.'))
    } finally {
      setBusy(false)
    }
  }

  const handleJoinPair = async () => {
    const clean = joinCode.trim().toUpperCase()
    if (clean.length < 4) return
    setBusy(true)
    setErrorMsg(null)
    try {
      const snap: LemurminLiveSnapshot = {
        ...mySnapshot,
        displayName: nameDraft.trim() || mySnapshot.displayName,
      }
      const res = await adapter.joinPair(clean, snap)
      const next: BuddyPairConfig = {
        ...config,
        customDisplayName: nameDraft.trim(),
        pairCode: res.pairCode,
        slot: res.slot,
        mockEnabled: false,
        showBuddyInScene: true,
        cachedBuddySnapshot: res.buddy,
      }
      saveConfig(next)
      setJoinCode('')
      playSetComplete()
      onNotify(tr(`Mit ${res.pairCode} verbunden`, `Linked with ${res.pairCode}`))
    } catch (err) {
      playDeleteOrError()
      const msg = err instanceof Error && err.message === 'PAIR_NOT_FOUND'
        ? tr('Pair-Code nicht gefunden.', 'Pair code not found.')
        : tr('Beitritt fehlgeschlagen.', 'Failed to join pair.')
      setErrorMsg(msg)
    } finally {
      setBusy(false)
    }
  }

  const handleUnlink = async () => {
    playUiTick()
    if (config.pairCode && config.slot) {
      await adapter.unlinkPair(config.pairCode, config.slot)
    }
    const next: BuddyPairConfig = {
      ...config,
      pairCode: null,
      slot: null,
      mockEnabled: false,
      cachedBuddySnapshot: null,
    }
    saveConfig(next)
    onNotify(tr('Buddy getrennt', 'Buddy unlinked'))
  }

  const handleCopyCode = async () => {
    if (!config.pairCode) return
    try {
      await navigator.clipboard.writeText(config.pairCode)
      playSetComplete()
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      onNotify(config.pairCode)
    }
  }

  const handleToggleMock = () => {
    playUiTick()
    const nextEnabled = !config.mockEnabled
    const next: BuddyPairConfig = {
      ...config,
      mockEnabled: nextEnabled,
      showBuddyInScene: nextEnabled ? true : config.showBuddyInScene,
      cachedBuddySnapshot: nextEnabled ? buildMockBuddySnapshot(config.mockPreset) : null,
    }
    saveConfig(next)
  }

  const handleSelectMockPreset = (preset: MockBuddyPreset) => {
    playUiTick()
    const next: BuddyPairConfig = {
      ...config,
      mockEnabled: true,
      showBuddyInScene: true,
      mockPreset: preset,
      cachedBuddySnapshot: buildMockBuddySnapshot(preset),
    }
    saveConfig(next)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('1v1 Buddy Pairing', '1v1 Buddy Pairing')}
      className="fixed inset-0 z-50 bg-[#000000]/92 backdrop-blur-md flex justify-center animate-pop"
    >
      <div className="w-full max-w-md h-full bg-[#000000] flex flex-col sm:border-x sm:border-white/[0.1]">
        <header className="shrink-0 bg-[#000000]/95 border-b border-white/[0.08] px-4 pb-3 pt-safe-header flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FFFFFF]" />
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#FFFFFF]">
                {tr('1v1 Buddy Modus', '1v1 Buddy Mode')}
              </h2>
              <p className="font-tech text-[10px] text-[#8E8E8E]">
                {adapter.mode === 'supabase' ? 'SUPABASE SYNC' : 'LOCAL / MOCK ADAPTER'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={tr('Schließen', 'Close')}
            onClick={() => {
              playUiTick()
              onClose()
            }}
            className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF]"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5 pb-10">
          {/* Privacy Notice */}
          <div className="n-card-soft p-3 flex items-start gap-2.5 border border-white/[0.1]">
            <ShieldCheck className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#A3A3A3] leading-relaxed">
              {tr(
                'Privacy-First: Nur dein Lemurmin-Status (~150 Bytes: Name, Level, Score, Stimmung & Buffs) wird geteilt — niemals Gewicht, Kalorien, Makros oder Rohdaten.',
                'Privacy-first: Only your Lemurmin snapshot (~150 bytes: name, level, score, mood & buffs) is synced — never body weight, calories, macros, or raw logs.'
              )}
            </p>
          </div>

          {/* Own Display Name */}
          <section className="n-card p-4 space-y-2.5">
            <label
              htmlFor="buddy-display-name-input"
              className="text-xs font-bold text-[#FFFFFF] block"
            >
              {tr('Dein Anzeigename', 'Your display name')}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="buddy-display-name-input"
                type="text"
                maxLength={18}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder={tr('z. B. Alex', 'e.g. Alex')}
                className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                type="button"
                onClick={handleSaveName}
                className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0"
              >
                {tr('Speichern', 'Save')}
              </button>
            </div>
          </section>

          {/* Pair Code Create / Join / Active Link */}
          <section className="n-card p-4 space-y-3">
            <div className="text-xs font-bold text-[#FFFFFF]">
              {tr('Mit Buddy koppeln', 'Link with a Buddy')}
            </div>

            {isLinked && config.pairCode ? (
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.14] p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-tech text-[10px] text-[#7D7D7D] uppercase">
                      {tr('Aktiver Pair-Code', 'Active pair code')}
                    </div>
                    <div className="font-tech text-lg font-bold tracking-widest text-[#FFFFFF]">
                      {config.pairCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    className="touch-btn h-9 px-3 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? tr('Kopiert', 'Copied') : tr('Kopieren', 'Copy')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleUnlink()}
                  className="touch-btn w-full h-10 rounded-full bg-[#161616] border border-white/[0.14] text-xs font-semibold text-[#CCCCCC] hover:text-[#FFFFFF] flex items-center justify-center gap-1.5"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>{tr('Buddy trennen', 'Unlink Buddy')}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreatePair()}
                  className="touch-btn w-full h-10 rounded-full bg-[#FFFFFF] disabled:opacity-50 text-[#000000] font-tech text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{tr('Pair-Code generieren (LEM-XXXX)', 'Generate Pair Code (LEM-XXXX)')}</span>
                </button>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleJoinPair()
                    }}
                    placeholder="LEM-4829"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-xs text-[#FFFFFF] placeholder:text-[#555555] uppercase tracking-wider focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <button
                    type="button"
                    disabled={busy || joinCode.trim().length < 4}
                    onClick={() => void handleJoinPair()}
                    className="touch-btn h-10 px-4 rounded-full bg-[#1C1C1C] border border-white/[0.16] disabled:opacity-40 text-[#FFFFFF] text-xs font-bold shrink-0"
                  >
                    {tr('Beitreten', 'Join')}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && <div className="text-xs text-[#FF9EA3]">{errorMsg}</div>}
          </section>

          {/* Mock Buddy Preview Toggle (Instant 1v1 testing without backend) */}
          <section className="n-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#FFFFFF]">
                  {tr('Mock-Buddy Vorschau', 'Mock Buddy Preview')}
                </div>
                <div className="text-xs text-[#8E8E8E]">
                  {tr(
                    '1v1-Szene & Live-Zustände sofort ohne Backend testen',
                    'Test the 1v1 shared scene & live states immediately without backend keys'
                  )}
                </div>
              </div>
              <button
                id="buddy-mock-preview-toggle"
                type="button"
                role="switch"
                aria-checked={config.mockEnabled}
                onClick={handleToggleMock}
                className={`w-12 h-7 rounded-full p-1 transition-colors border shrink-0 ${
                  config.mockEnabled
                    ? 'bg-[#FFFFFF] border-[#FFFFFF]'
                    : 'bg-[#1C1C1C] border-white/[0.16]'
                }`}
              >
                <span
                  className={`block w-[18px] h-[18px] rounded-full transition-transform ${
                    config.mockEnabled ? 'translate-x-5 bg-[#000000]' : 'translate-x-0 bg-[#FFFFFF]'
                  }`}
                />
              </button>
            </div>

            {config.mockEnabled && (() => {
              const todayKey = getLocalDateKey()
              const mockPact = readMockGymPact(todayKey)
              const mockBuddySnap = buildMockBuddySnapshot(config.mockPreset)
              const mockBuddyTrained =
                readMockBuddyTrainedToday(todayKey) ?? mockBuddySnap.trainedToday

              const handleSimulateIncoming = () => {
                playUiTick()
                const incoming = createGymPact({
                  dateKey: todayKey,
                  initiatorSlot: 'b',
                  initiatorName: mockBuddySnap.displayName,
                  initiatorTrainedToday: mockBuddyTrained,
                })
                writeMockGymPact(incoming)
                onMockPactChange?.()
                onNotify(tr('Eingehendes „Gym?“ simuliert', 'Simulated incoming "Gym?"'))
              }

              const handleMockAccept = () => {
                playSetComplete()
                const current = readMockGymPact(todayKey)
                const base: GymPact = current
                  ? { ...current, status: 'accepted', updatedAt: new Date().toISOString() }
                  : {
                      ...createGymPact({
                        dateKey: todayKey,
                        initiatorSlot: 'a',
                        initiatorName: mySnapshot.displayName,
                        initiatorTrainedToday: mySnapshot.trainedToday,
                      }),
                      status: 'accepted',
                    }
                const step1 = evaluateGymPactState(base, 'a', mySnapshot.trainedToday, todayKey)
                const step2 = evaluateGymPactState(step1.pact, 'b', mockBuddyTrained, todayKey)
                writeMockGymPact(step2.pact)
                onMockPactChange?.()
                onNotify(tr('Mock-Buddy hat angenommen', 'Mock Buddy accepted request'))
              }

              const handleMockToggleWorkout = () => {
                const nextTrained = !mockBuddyTrained
                playSetComplete()
                writeMockBuddyTrainedToday(todayKey, nextTrained)
                const current = readMockGymPact(todayKey)
                if (current) {
                  const step1 = evaluateGymPactState(current, 'a', mySnapshot.trainedToday, todayKey)
                  const step2 = evaluateGymPactState(step1.pact, 'b', nextTrained, todayKey)
                  writeMockGymPact(step2.pact)
                }
                onMockPactChange?.()
                onNotify(
                  nextTrained
                    ? tr('Mock-Buddy: Workout heute geloggt ✓', 'Mock Buddy: Logged workout today ✓')
                    : tr('Mock-Buddy: Workout heute entfernt', 'Mock Buddy: Cleared workout today')
                )
              }

              return (
                <div className="space-y-3 pt-1 animate-pop">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'pump', label: tr('Frischer Pump', 'Fresh Pump') },
                        { id: 'crunchtime', label: tr('Crunchtime Sturm', 'Crunchtime Storm') },
                        { id: 'no_legs', label: tr('No Legs Debuff', 'No Legs Debuff') },
                        { id: 'streak', label: tr('Protein Streak', 'Protein Streak') },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectMockPreset(p.id)}
                        className={`touch-btn h-8 px-2.5 rounded-full font-tech text-[10px] font-bold border ${
                          config.mockPreset === p.id
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#141414] border-white/[0.12] text-[#A3A3A3]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {/* Mock Buddy Gym Pact Quick-Test Controls */}
                  <div className="pt-2.5 border-t border-white/[0.08] space-y-1.5">
                    <div className="font-tech text-[10px] uppercase tracking-[0.12em] text-[#7D7D7D] flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      <span>{tr('Gym-Pact Test-Steuerung', 'Gym Pact test controls')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSimulateIncoming}
                      className="touch-btn w-full h-8 px-3 rounded-full bg-[#141414] border border-white/[0.12] hover:border-white/[0.28] font-tech text-[10px] font-semibold text-[#E5E5E5] text-left flex items-center justify-between"
                    >
                      <span>{tr('Eingehendes „Gym?“ simulieren', 'Simulate incoming "Gym?"')}</span>
                      <span className="text-[#7D7D7D]">→</span>
                    </button>
                    <button
                      type="button"
                      disabled={mockPact?.status === 'completed'}
                      onClick={handleMockAccept}
                      className="touch-btn w-full h-8 px-3 rounded-full bg-[#141414] border border-white/[0.12] hover:border-white/[0.28] disabled:opacity-40 font-tech text-[10px] font-semibold text-[#E5E5E5] text-left flex items-center justify-between"
                    >
                      <span>{tr('Mock-Buddy: Anfrage annehmen', 'Mock Buddy: Accept request')}</span>
                      <span className="text-[#7D7D7D]">✓</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleMockToggleWorkout}
                      className={`touch-btn w-full h-8 px-3 rounded-full border font-tech text-[10px] font-semibold text-left flex items-center justify-between ${
                        mockBuddyTrained
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                          : 'bg-[#141414] border-white/[0.12] text-[#E5E5E5] hover:border-white/[0.28]'
                      }`}
                    >
                      <span>{tr('Mock-Buddy: Workout heute loggen', 'Mock Buddy: Log workout today')}</span>
                      <span>{mockBuddyTrained ? '✓' : '○'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playUiTick()
                        addMockBuddyPokes(todayKey, getIsoWeekKey(new Date()), 5)
                        onMockPactChange?.()
                        onNotify(tr('Mock-Buddy hat dich 5× genervt', 'Mock Buddy poked you 5×'))
                      }}
                      className="touch-btn w-full h-8 px-3 rounded-full bg-[#141414] border border-white/[0.12] hover:border-white/[0.28] font-tech text-[10px] font-semibold text-[#E5E5E5] text-left flex items-center justify-between"
                    >
                      <span>{tr('Mock-Buddy: Deinen Lemurmin nerven (+5×)', 'Mock Buddy: Poke your Lemurmin (+5×)')}</span>
                      <span className="text-[#7D7D7D]">+5×</span>
                    </button>
                  </div>
                </div>
              )
            })()}
          </section>
        </div>
      </div>
    </div>
  )
}
