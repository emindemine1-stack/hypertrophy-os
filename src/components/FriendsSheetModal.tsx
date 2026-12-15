// ============================================================================
// HYPERTROPHY OS — Friends Sheet (Multi-Friend Live Status & 1v1 Stage Picker)
// Privacy-First: Only syncs LemurminLiveSnapshot (~150 bytes per friend).
// ============================================================================

import {
  Check,
  Copy,
  Crown,
  Flame,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { AVATAR_LEVEL_META } from '../types/avatar'
import type { FriendEntry, FriendsState, LemurminLiveSnapshot } from '../types/lemurmin'
import {
  fetchAllFriendProfiles,
  isFriendsCloudEnabled,
  lookupFriendProfile,
  normalizeFriendCode,
  publishMyFriendProfile,
  writeFriendsState,
} from '../utils/friendsSync'
import { ACCESSORY_THEME_RGB } from '../utils/lemurminAccessories'
import { formatRelativeSyncAge, translateLemurminStatusTag } from '../utils/lemurminLiveEngine'
import { playDeleteOrError, playSetComplete, playUiTick } from '../utils/soundEngine'

interface FriendsSheetModalProps {
  friendsState: FriendsState
  displayName: string
  mySnapshot: LemurminLiveSnapshot
  onUpdateFriends: (next: FriendsState) => void
  onUpdateDisplayName: (name: string) => void
  onSelectStageFriend: (friendCode: string | null) => void
  onOpenLegacyPair: () => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export function FriendsSheetModal({
  friendsState,
  displayName,
  mySnapshot,
  onUpdateFriends,
  onUpdateDisplayName,
  onSelectStageFriend,
  onOpenLegacyPair,
  onNotify,
  onClose,
}: FriendsSheetModalProps) {
  const { lang, tr } = useLanguage()
  const cloudEnabled = isFriendsCloudEnabled()

  const [nameDraft, setNameDraft] = useState(displayName)
  const [addCode, setAddCode] = useState('')
  const [busyAdd, setBusyAdd] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const persist = (next: FriendsState) => {
    writeFriendsState(next)
    onUpdateFriends(next)
  }

  const handleCopyCode = async () => {
    playUiTick()
    try {
      await navigator.clipboard.writeText(friendsState.myFriendCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
      onNotify(tr('Friend-Code kopiert', 'Friend code copied'))
    } catch {
      onNotify(friendsState.myFriendCode)
    }
  }

  const handleSaveName = () => {
    const clean = nameDraft.trim()
    playUiTick()
    onUpdateDisplayName(clean)
    void publishMyFriendProfile(friendsState.myFriendCode, {
      ...mySnapshot,
      displayName: clean || mySnapshot.displayName,
    })
    onNotify(tr('Name gespeichert', 'Name saved'))
  }

  const handleAddFriend = async () => {
    const clean = normalizeFriendCode(addCode)
    if (clean.length < 4) return
    setErrorMsg(null)

    if (clean === friendsState.myFriendCode) {
      playDeleteOrError()
      setErrorMsg(tr('Das ist dein eigener Code.', 'That is your own code.'))
      return
    }
    if (friendsState.friends.some((f) => f.friendCode === clean)) {
      playDeleteOrError()
      setErrorMsg(tr('Freund ist bereits in deiner Liste.', 'Friend is already in your list.'))
      return
    }

    setBusyAdd(true)
    try {
      // Ensure own profile is published too
      void publishMyFriendProfile(friendsState.myFriendCode, mySnapshot)
      const { friendCode, snapshot } = await lookupFriendProfile(clean)
      const newEntry: FriendEntry = {
        friendCode,
        addedAt: new Date().toISOString(),
        snapshot,
      }
      const next: FriendsState = {
        ...friendsState,
        friends: [newEntry, ...friendsState.friends],
      }
      persist(next)
      setAddCode('')
      setNowMs(Date.now())
      playSetComplete()
      onNotify(tr(`${snapshot.displayName} hinzugefügt`, `Added ${snapshot.displayName}`))
    } catch (err) {
      playDeleteOrError()
      if (err instanceof Error && err.message === 'TABLE_NOT_READY') {
        setErrorMsg(
          tr(
            'Supabase-Tabelle lemur_profiles fehlt noch (SQL einmal ausführen).',
            'Supabase table lemur_profiles not set up yet (run SQL once).'
          )
        )
      } else if (err instanceof Error && err.message === 'FRIEND_NOT_FOUND') {
        setErrorMsg(
          tr(
            'Code nicht gefunden — Freund muss die App einmal öffnen.',
            'Code not found — your friend needs to open the app once.'
          )
        )
      } else {
        setErrorMsg(tr('Freund konnte nicht geladen werden.', 'Could not look up friend.'))
      }
    } finally {
      setBusyAdd(false)
    }
  }

  const handleRefreshAll = async () => {
    if (refreshing || friendsState.friends.length === 0) return
    playUiTick()
    setRefreshing(true)
    setErrorMsg(null)
    try {
      await publishMyFriendProfile(friendsState.myFriendCode, mySnapshot)
      const fetched = await fetchAllFriendProfiles(friendsState.friends.map((f) => f.friendCode))
      const updatedFriends = friendsState.friends.map((entry) => ({
        ...entry,
        snapshot: fetched[entry.friendCode] ?? entry.snapshot,
      }))
      persist({ ...friendsState, friends: updatedFriends })
      setNowMs(Date.now())
      onNotify(tr('Freunde aktualisiert', 'Friends refreshed'))
    } catch {
      playDeleteOrError()
    } finally {
      setRefreshing(false)
    }
  }

  const handleRemoveFriend = (friendCode: string) => {
    playDeleteOrError()
    const nextFriends = friendsState.friends.filter((f) => f.friendCode !== friendCode)
    const nextSelected =
      friendsState.selectedStageFriendCode === friendCode
        ? null
        : friendsState.selectedStageFriendCode
    persist({
      ...friendsState,
      friends: nextFriends,
      selectedStageFriendCode: nextSelected,
    })
  }

  const sortedFriends = useMemo(() => {
    return [...friendsState.friends].sort((a, b) => {
      const aActive = a.snapshot?.activeToday ? 1 : 0
      const bActive = b.snapshot?.activeToday ? 1 : 0
      if (aActive !== bActive) return bActive - aActive
      const aScore = a.snapshot?.weeklyScore ?? -1
      const bScore = b.snapshot?.weeklyScore ?? -1
      return bScore - aScore
    })
  }, [friendsState.friends])

  const leaderboard = useMemo(() => {
    const rows = friendsState.friends.map((f) => ({
      code: f.friendCode,
      name: f.snapshot?.displayName || f.friendCode,
      score: f.snapshot?.weeklyScore ?? 0,
      me: false,
    }))
    rows.push({ code: 'me', name: '', score: mySnapshot.weeklyScore, me: true })
    return rows.sort((a, b) => b.score - a.score)
  }, [friendsState.friends, mySnapshot.weeklyScore])

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('Freunde', 'Friends')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0B0B0B] border border-white/[0.14] p-4 pb-8 sm:pb-5 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#161616] border border-white/[0.14] flex items-center justify-center">
              <Users className="w-4 h-4 text-[#FFFFFF]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-extrabold tracking-tight text-[#FFFFFF]">
                  {tr('Freunde', 'Friends')}
                </h2>
                <span className="px-1.5 py-0.5 rounded-full bg-[#181818] border border-white/[0.12] font-tech text-[10px] text-[#CCCCCC]">
                  {friendsState.friends.length}
                </span>
              </div>
              <p className="font-tech text-[10px] text-[#8E8E8E]">
                {cloudEnabled
                  ? tr('Cloud Live-Status aktiv', 'Cloud live status active')
                  : tr('Lokaler Demo-Modus', 'Local demo mode')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {friendsState.friends.length > 0 && (
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefreshAll}
                aria-label={tr('Freunde aktualisieren', 'Refresh friends')}
                className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC] hover:text-[#FFFFFF]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Schließen', 'Close')}
              className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* My Permanent Friend Code + Name */}
        <div className="rounded-2xl bg-[#121212] border border-white/[0.1] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E] block">
                {tr('Dein Friend-Code', 'Your friend code')}
              </span>
              <span className="font-tech text-lg font-bold tracking-[0.18em] text-[#FFFFFF]">
                {friendsState.myFriendCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="touch-btn px-3 py-2 rounded-xl bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? tr('Kopiert', 'Copied') : tr('Teilen', 'Copy')}</span>
            </button>
          </div>

          <div className="flex gap-2 pt-1 border-t border-white/[0.06]">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={18}
              placeholder={tr('Dein Anzeigename', 'Your display name')}
              className="flex-1 min-w-0 rounded-xl bg-[#0A0A0A] border border-white/[0.12] px-3 py-1.5 text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-white/40"
            />
            <button
              type="button"
              onClick={handleSaveName}
              className="touch-btn px-3 py-1.5 rounded-xl bg-[#1C1C1C] border border-white/[0.14] font-tech text-[10px] font-bold text-[#FFFFFF]"
            >
              {tr('Speichern', 'Save')}
            </button>
          </div>
        </div>

        {/* Add Friend by Code */}
        <div className="space-y-1.5">
          <label className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E] block px-0.5">
            {tr('Freund per Code hinzufügen', 'Add friend by code')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={addCode}
              onChange={(e) => setAddCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAddFriend()
              }}
              placeholder="LEM-7K4P"
              maxLength={12}
              className="flex-1 min-w-0 rounded-xl bg-[#121212] border border-white/[0.14] px-3 py-2 font-tech text-xs uppercase tracking-wider text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-white/40"
            />
            <button
              type="button"
              disabled={busyAdd || addCode.trim().length < 4}
              onClick={handleAddFriend}
              className="touch-btn px-3.5 py-2 rounded-xl bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Adden', 'Add')}</span>
            </button>
          </div>
          {errorMsg && (
            <p className="font-tech text-[11px] text-[#D71921] px-0.5">{errorMsg}</p>
          )}
        </div>

        {/* Weekly Leaderboard incl. me */}
        {sortedFriends.length > 0 && (
          <div className="rounded-2xl bg-[#101010] border border-white/[0.1] p-3 space-y-2">
            <span className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E] block">
              {tr('Wochen-Rangliste', 'Weekly leaderboard')}
            </span>
            {leaderboard.map((row, idx) => (
              <div key={row.code} className="flex items-center gap-2">
                <span className="w-4 font-tech text-[10px] text-[#8E8E8E] text-center">
                  {idx === 0 && row.score > 0 ? <Crown className="w-3 h-3 text-[#FFFFFF]" /> : idx + 1}
                </span>
                <span className={`w-20 truncate text-[11px] ${row.me ? 'font-bold text-[#FFFFFF]' : 'text-[#CCCCCC]'}`}>
                  {row.me ? tr('Du', 'You') : row.name}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.me ? 'bg-[#D71921]' : 'bg-[#FFFFFF]'}`}
                    style={{ width: `${Math.max(2, Math.min(100, row.score))}%` }}
                  />
                </div>
                <span className="w-7 text-right font-tech text-[10px] text-[#FFFFFF] font-bold">{row.score}</span>
              </div>
            ))}
          </div>
        )}

        {/* Friends Live Status List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E]">
              {tr('Live-Stand deiner Freunde', 'Friends live status')}
            </span>
            {sortedFriends.length > 0 && (
              <span className="font-tech text-[10px] text-[#6E6E6E]">
                {tr('Tippen für 1v1 Bühne', 'Tap for 1v1 stage')}
              </span>
            )}
          </div>

          {sortedFriends.length === 0 ? (
            <div className="rounded-2xl bg-[#101010] border border-dashed border-white/[0.12] px-4 py-6 text-center space-y-1">
              <p className="text-xs font-semibold text-[#CCCCCC]">
                {tr('Noch keine Freunde hinzugefügt', 'No friends added yet')}
              </p>
              <p className="font-tech text-[10px] text-[#7D7D7D] leading-relaxed">
                {tr(
                  'Schick deinen Friend-Code an deine Gym-Crew und gib ihre Codes oben ein.',
                  'Share your friend code with your gym crew and enter their codes above.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedFriends.map((entry) => {
                const snap = entry.snapshot
                const isOnStage = friendsState.selectedStageFriendCode === entry.friendCode
                const accentRgb = snap ? ACCESSORY_THEME_RGB[snap.accessory] : null
                const avatarImg = snap ? AVATAR_LEVEL_META[snap.level].imagePath : null

                return (
                  <div
                    key={entry.friendCode}
                    className={`rounded-2xl border p-2.5 transition-colors ${
                      isOnStage
                        ? 'bg-[#171717] border-[#FFFFFF]'
                        : 'bg-[#121212] border-white/[0.1]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* Mini Lemurmin Avatar with subtle accessory tint ring */}
                      <div
                        className="relative w-11 h-11 rounded-xl overflow-hidden bg-[#080808] shrink-0 border"
                        style={{
                          borderColor: accentRgb
                            ? `rgba(${accentRgb}, 0.55)`
                            : 'rgba(255,255,255,0.14)',
                        }}
                      >
                        {avatarImg ? (
                          <img
                            src={avatarImg}
                            alt={snap?.displayName ?? entry.friendCode}
                            className="w-full h-full object-cover pixel-art"
                            draggable={false}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-tech text-[10px] text-[#6E6E6E]">
                            ?
                          </div>
                        )}
                        {snap && (
                          <span
                            className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full ring-2 ring-[#080808] ${
                              snap.activeToday ? 'bg-emerald-400' : 'bg-[#525252]'
                            }`}
                          />
                        )}
                      </div>

                      {/* Friend Name, Score, Level & Live Status */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[#FFFFFF] truncate">
                            {snap?.displayName || entry.friendCode}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 font-tech text-[10px]">
                            {snap && snap.streak > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#D71921] font-bold">
                                <Flame className="w-3 h-3" />
                                {snap.streak}W
                              </span>
                            )}
                            {snap && (
                              <>
                                <span className="text-[#9E9E9E]">LVL {snap.level}</span>
                                <span className="text-[#FFFFFF] font-bold">
                                  {snap.weeklyScore}/100
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="font-tech text-[10px] text-[#B8B8B8] truncate">
                            {snap
                              ? translateLemurminStatusTag(snap.statusTag, snap.level, lang)
                              : tr('Wartet auf ersten Sync…', 'Waiting for first sync…')}
                          </span>
                          {snap && (
                            <span className="font-tech text-[9px] text-[#6E6E6E] shrink-0">
                              {formatRelativeSyncAge(snap.updatedAt, nowMs, lang)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Row: 1v1 Stage Toggle + Code + Remove */}
                    <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-white/[0.06]">
                      <span className="font-tech text-[9px] text-[#6E6E6E] tracking-wider">
                        {entry.friendCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            playUiTick()
                            onSelectStageFriend(isOnStage ? null : entry.friendCode)
                          }}
                          className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                            isOnStage
                              ? 'bg-[#FFFFFF] text-[#000000]'
                              : 'bg-[#1A1A1A] border border-white/[0.14] text-[#CCCCCC] hover:text-[#FFFFFF]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>
                            {isOnStage
                              ? tr('Auf 1v1 Bühne ✓', 'On 1v1 stage ✓')
                              : tr('In 1v1 zeigen', 'Show in 1v1')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFriend(entry.friendCode)}
                          aria-label={tr('Freund entfernen', 'Remove friend')}
                          className="touch-btn w-7 h-7 rounded-full bg-[#181818] border border-white/[0.1] flex items-center justify-center text-[#8E8E8E] hover:text-[#D71921]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Privacy Footer + Legacy 1v1 / Mock Preview Trigger */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
          <div className="flex items-center gap-1.5 text-[#7D7D7D] font-tech text-[10px]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('Nur Status & Level · 0 Körperdaten', 'Status & level only · 0 body data')}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiTick()
              onOpenLegacyPair()
            }}
            className="font-tech text-[10px] text-[#8E8E8E] hover:text-[#FFFFFF] underline underline-offset-2 shrink-0"
          >
            {tr('Mock / 1v1 Code', 'Mock / 1v1 code')}
          </button>
        </div>
      </div>
    </div>
  )
}
