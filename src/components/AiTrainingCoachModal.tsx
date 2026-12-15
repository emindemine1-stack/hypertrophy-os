import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BUILTIN_COACH_KNOWLEDGE } from '../data/coachKnowledge'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMuscle } from '../i18n/translations'
import {
  askAiTrainingCoach,
  type CoachChatTurn,
  type CoachUserContext,
  type GeneratedWorkoutPlan,
} from '../utils/aiTrainingCoach'
import {
  deleteUserCoachDoc,
  extractTextFromPdfFile,
  extractTextFromPlainFile,
  loadUserCoachDocs,
  saveUserCoachDoc,
  toggleUserCoachDoc,
  type UserCoachDoc,
} from '../utils/coachKnowledgeStore'
import { getGeminiApiKey, setGeminiApiKey } from '../utils/foodWaterfall'
import {
  playDeleteOrError,
  playSetComplete,
  playUiTick,
  playWorkoutFinish,
} from '../utils/soundEngine'
import { useSpeechTts } from '../utils/speechTts'
import { useVisualViewport } from '../utils/useVisualViewport'

interface AiTrainingCoachModalProps {
  existingDaysCount: number
  userContext: CoachUserContext
  onImportPlan: (plan: GeneratedWorkoutPlan, mode: 'append' | 'replace') => void
  onClose: () => void
}

interface UiCoachMessage {
  id: string
  role: 'user' | 'model'
  text: string
  quickReplies?: string[]
  plan?: GeneratedWorkoutPlan | null
  isError?: boolean
}

type ModalMode = 'chat' | 'knowledge'

export function AiTrainingCoachModal({
  existingDaysCount,
  userContext,
  onImportPlan,
  onClose,
}: AiTrainingCoachModalProps) {
  const { lang, tr } = useLanguage()
  const vp = useVisualViewport()
  const tts = useSpeechTts(lang)

  const [mode, setMode] = useState<ModalMode>('chat')
  const [savedKey, setSavedKey] = useState<string>(() => getGeminiApiKey())
  const [keyDraft, setKeyDraft] = useState('')
  const [showKeySetup, setShowKeySetup] = useState<boolean>(() => !getGeminiApiKey())

  // Chat state
  const [messages, setMessages] = useState<UiCoachMessage[]>([])
  const [apiHistory, setApiHistory] = useState<CoachChatTurn[]>([])
  const [inputText, setInputText] = useState('')
  const [busy, setBusy] = useState(false)
  const [expandedPlanMsgId, setExpandedPlanMsgId] = useState<string | null>(null)
  const [importedMsgIds, setImportedMsgIds] = useState<Set<string>>(() => new Set())

  // Knowledge base state
  const [userDocs, setUserDocs] = useState<UserCoachDoc[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadNotice, setUploadNotice] = useState<{ type: 'ok' | 'warn'; text: string } | null>(
    null
  )
  const [addingNote, setAddingNote] = useState(false)
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const scrollEndRef = useRef<HTMLDivElement | null>(null)
  const textInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let active = true
    loadUserCoachDocs().then((docs) => {
      if (active) setUserDocs(docs)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (mode === 'chat') {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [messages, busy, mode])

  const activeUserDocsCount = useMemo(
    () => userDocs.filter((d) => d.enabled).length,
    [userDocs]
  )

  const totalKnowledgeCount = BUILTIN_COACH_KNOWLEDGE.length + activeUserDocsCount

  const starterPrompts = useMemo(
    () =>
      lang === 'de'
        ? [
            'Erstell mir einen passenden Trainingsplan',
            'Ich will 4 Tage trainieren mit Fokus auf Arme & Schultern',
            'Analysiere meinen aktuellen Split & gib Tipps',
            'Wie baue ich mehr Unterarm- & Arm-Volumen ein?',
          ]
        : lang === 'ru'
          ? [
              'Составь для меня программу тренировок',
              'Сплит на 4 дня с фокусом на руки и плечи',
              'Оцени мой текущий сплит и дай советы',
              'Как добавить объём на руки и предплечья?',
            ]
          : lang === 'tr'
            ? [
                'Bana özel bir antrenman programı oluştur',
                'Kol ve omuz odaklı 4 günlük split yap',
                'Mevcut splitimi incele ve öneri ver',
                'Kol ve ön kol hacmini nasıl artırabilirim?',
              ]
            : [
                'Build a custom training plan for me',
                '4-day split with focus on arms & shoulders',
                'Review my current split & suggest improvements',
                'How should I add arm & forearm specialization?',
              ],
    [lang]
  )

  const handleSaveKey = () => {
    const trimmed = keyDraft.trim()
    if (!trimmed) return
    setGeminiApiKey(trimmed)
    setSavedKey(trimmed)
    setKeyDraft('')
    setShowKeySetup(false)
    playSetComplete()
  }

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim()
    if (!text || busy) return
    if (!savedKey) {
      setShowKeySetup(true)
      return
    }

    playUiTick()
    if (!overrideText) setInputText('')
    const userMsgId = `u_${Date.now()}`
    setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text }])
    setBusy(true)

    try {
      const res = await askAiTrainingCoach({
        apiKey: savedKey,
        history: apiHistory,
        userMessage: text,
        lang,
        userDocs,
        userContext,
      })

      const modelMsgId = `m_${Date.now()}`
      setMessages((prev) => [
        ...prev,
        {
          id: modelMsgId,
          role: 'model',
          text: res.reply,
          quickReplies: res.quickReplies,
          plan: res.plan,
        },
      ])
      if (tts.autoSpeak) {
        tts.speak(modelMsgId, res.reply)
      }
      setApiHistory((prev) => [
        ...prev,
        { role: 'user', text },
        {
          role: 'model',
          text: res.plan
            ? `${res.reply}\n[Generated Plan: ${res.plan.planName} with ${res.plan.days.length} days]`
            : res.reply,
        },
      ])
      if (res.plan) {
        setExpandedPlanMsgId(modelMsgId)
        playSetComplete()
      }
    } catch (err) {
      playDeleteOrError()
      const code = err instanceof Error ? err.message : 'UNKNOWN'
      let errText = tr(
        'Verbindungsfehler mit Gemini. Bitte versuche es kurz nochmal.',
        'Connection error with Gemini. Please try again.'
      )
      if (code === 'INVALID_API_KEY' || code === 'NO_API_KEY') {
        errText = tr(
          'Dein Gemini API-Key wurde abgelehnt. Bitte prüfe ihn oben über das Schlüssel-Icon.',
          'Your Gemini API key was rejected. Please check it via the key icon above.'
        )
        setShowKeySetup(true)
      } else if (code === 'RATE_LIMITED') {
        errText = tr(
          'Gemini Rate-Limit kurz erreicht. Warte 15 Sekunden und sende erneut.',
          'Gemini rate limit reached briefly. Wait 15 seconds and retry.'
        )
      }
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'model', text: errText, isError: true },
      ])
    } finally {
      setBusy(false)
    }
  }

  const handleResetChat = () => {
    tts.stop()
    playUiTick()
    setMessages([])
    setApiHistory([])
    setExpandedPlanMsgId(null)
    setImportedMsgIds(new Set())
  }

  const handleImport = (msgId: string, plan: GeneratedWorkoutPlan, importMode: 'append' | 'replace') => {
    playWorkoutFinish()
    onImportPlan(plan, importMode)
    setImportedMsgIds((prev) => new Set(prev).add(msgId))
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploading(true)
    setUploadNotice(null)
    try {
      const lower = file.name.toLowerCase()
      const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf'
      let text = ''
      let pageCount: number | undefined
      let isScannedLikely = false

      if (isPdf) {
        const res = await extractTextFromPdfFile(file)
        text = res.text
        pageCount = res.pageCount
        isScannedLikely = res.isScannedLikely
      } else {
        const res = await extractTextFromPlainFile(file)
        text = res.text
      }

      if (isScannedLikely || text.trim().length < 40) {
        playDeleteOrError()
        setUploadNotice({
          type: 'warn',
          text: tr(
            `„${file.name}“ enthält fast keinen auslesbaren Text (wahrscheinlich ein gescanntes Bild-PDF). Nutze stattdessen ein Text-PDF oder füge die Kernpunkte als Notiz hinzu.`,
            `"${file.name}" has almost no selectable text (likely a scanned image PDF). Use a text-based PDF or paste key points as a note.`
          ),
        })
        return
      }

      const cleanTitle = file.name.replace(/\.(pdf|txt|md)$/i, '').replace(/[_-]+/g, ' ').trim()
      const doc: UserCoachDoc = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle || file.name,
        sourceType: isPdf ? 'pdf' : 'text',
        fileName: file.name,
        pageCount,
        charCount: text.length,
        text,
        enabled: true,
        addedAt: Date.now(),
      }

      await saveUserCoachDoc(doc)
      const updated = await loadUserCoachDocs()
      setUserDocs(updated)
      playSetComplete()
      setUploadNotice({
        type: 'ok',
        text: tr(
          `„${doc.title}“ gespeichert (${Math.round(doc.charCount / 1000)}k Zeichen) — der Coach nutzt es ab sofort.`,
          `"${doc.title}" saved (${Math.round(doc.charCount / 1000)}k chars) — the coach now uses it.`
        ),
      })
    } catch {
      playDeleteOrError()
      setUploadNotice({
        type: 'warn',
        text: tr(
          'Datei konnte nicht gelesen werden. Bitte prüfe, ob das PDF nicht passwortgeschützt ist.',
          'Could not read file. Please check that the PDF is not password-protected.'
        ),
      })
    } finally {
      setUploading(false)
    }
  }

  const handleSaveCustomNote = async () => {
    const t = noteTitle.trim()
    const b = noteBody.trim()
    if (!t || !b) return
    const doc: UserCoachDoc = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: t,
      sourceType: 'note',
      charCount: b.length,
      text: b,
      enabled: true,
      addedAt: Date.now(),
    }
    await saveUserCoachDoc(doc)
    const updated = await loadUserCoachDocs()
    setUserDocs(updated)
    setNoteTitle('')
    setNoteBody('')
    setAddingNote(false)
    playSetComplete()
    setUploadNotice({
      type: 'ok',
      text: tr(`Notiz „${t}“ gespeichert.`, `Note "${t}" saved.`),
    })
  }

  const handleToggleDoc = async (id: string, nextEnabled: boolean) => {
    playUiTick()
    await toggleUserCoachDoc(id, nextEnabled)
    setUserDocs((prev) => prev.map((d) => (d.id === id ? { ...d, enabled: nextEnabled } : d)))
  }

  const handleDeleteDoc = async (id: string) => {
    playDeleteOrError()
    await deleteUserCoachDoc(id)
    setUserDocs((prev) => prev.filter((d) => d.id !== id))
  }

  const lastModelMsgId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'model' && !messages[i].isError) return messages[i].id
    }
    return null
  }, [messages])

  return (
    <div
      className="fixed inset-0 z-50 bg-[#000000]/92 backdrop-blur-md flex justify-center"
      style={vp.isKeyboardOpen ? { height: vp.height } : undefined}
    >
      <div className="w-full max-w-md h-full bg-[#000000] flex flex-col sm:border-x sm:border-white/[0.1]">
        {/* Header */}
        <header className="shrink-0 bg-[#000000]/95 border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#161616] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold tracking-tight text-[#FFFFFF] truncate">
                  {tr('AI Training Coach', 'AI Training Coach')}
                </h2>
                <p className="text-[11px] text-[#8E8E8E] truncate">
                  {tr(
                    `${totalKnowledgeCount} Wissensquellen aktiv`,
                    `${totalKnowledgeCount} knowledge sources active`
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {tts.supported && (
                <button
                  type="button"
                  aria-label={
                    tts.autoSpeak
                      ? tr('Auto-Vorlesen ausschalten', 'Disable auto-read')
                      : tr('Auto-Vorlesen einschalten', 'Enable auto-read')
                  }
                  aria-pressed={tts.autoSpeak}
                  title={
                    tts.autoSpeak
                      ? tr('Auto-Vorlesen aktiv', 'Auto-read active')
                      : tr('Auto-Vorlesen aus', 'Auto-read off')
                  }
                  onClick={() => {
                    playUiTick()
                    tts.setAutoSpeak(!tts.autoSpeak)
                  }}
                  className={`touch-btn w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                    tts.autoSpeak
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.12] text-[#A8A8A8] hover:text-[#FFFFFF]'
                  }`}
                >
                  {tts.autoSpeak ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {mode === 'chat' && messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label={tr('Chat zurücksetzen', 'Reset chat')}
                  className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#A8A8A8]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playUiTick()
                  setShowKeySetup((v) => !v)
                }}
                aria-label="Gemini API Key"
                className={`touch-btn w-8 h-8 rounded-full border flex items-center justify-center ${
                  savedKey
                    ? 'bg-[#161616] border-white/[0.12] text-[#A8A8A8]'
                    : 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  tts.stop()
                  playUiTick()
                  onClose()
                }}
                aria-label={tr('Schließen', 'Close')}
                className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#111111] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                playUiTick()
                setMode('chat')
              }}
              className={`touch-btn h-8 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'chat'
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#8E8E8E] hover:text-[#FFFFFF]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{tr('Coach Chat', 'Coach Chat')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playUiTick()
                setMode('knowledge')
              }}
              className={`touch-btn h-8 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'knowledge'
                  ? 'bg-[#FFFFFF] text-[#000000]'
                  : 'text-[#8E8E8E] hover:text-[#FFFFFF]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{tr('Wissen / PDFs', 'Knowledge / PDFs')}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-tech ${
                  mode === 'knowledge'
                    ? 'bg-[#000000]/15 text-[#000000]'
                    : 'bg-white/[0.1] text-[#CCCCCC]'
                }`}
              >
                {totalKnowledgeCount}
              </span>
            </button>
          </div>
        </header>

        {/* Optional API Key Setup Drawer */}
        {showKeySetup && (
          <div className="shrink-0 px-4 py-3 bg-[#111111] border-b border-white/[0.1] space-y-2.5 animate-pop">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" />
              <div className="text-xs text-[#CCCCCC] leading-relaxed">
                {tr(
                  'Nutzt deinen kostenlosen Gemini API-Key (lokal auf deinem Gerät gespeichert — derselbe Key wie beim AI Food Assistant).',
                  'Uses your free Gemini API key (stored locally on your device — same key as AI Food Assistant).'
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveKey()
                }}
                placeholder={
                  savedKey
                    ? tr('Neuen Key eingeben zum Überschreiben…', 'Enter new key to replace…')
                    : 'AIzaSy...'
                }
                className="flex-1 min-w-0 h-10 px-3.5 rounded-2xl bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                type="button"
                disabled={!keyDraft.trim()}
                onClick={handleSaveKey}
                className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
              >
                {tr('Speichern', 'Save')}
              </button>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#9E9E9E] underline"
            >
              <span>{tr('Kostenlosen Key in Google AI Studio holen', 'Get a free key in Google AI Studio')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* BODY: CHAT MODE */}
        {mode === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3">
              {messages.length === 0 ? (
                <div className="space-y-4 pt-2">
                  <div className="n-card p-4 space-y-2">
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {tr(
                        'Dein evidenzbasierter Hypertrophie-Coach',
                        'Your Evidence-Based Hypertrophy Coach'
                      )}
                    </div>
                    <p className="text-xs text-[#9E9E9E] leading-relaxed">
                      {tr(
                        'Frag nach einem maßgeschneiderten Trainingsplan — ich stelle dir 2–3 kurze Fragen (Tage/Woche, Fokus-Muskeln, Equipment) und generiere einen fertigen Split, den du mit 1 Tap in deinen Workout-Tab übernehmen kannst.',
                        'Ask for a custom training plan — I will ask 2–3 quick questions (days/week, focus muscles, equipment) and generate a ready-to-train split you can import into your Workout tab in 1 tap.'
                      )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A7A] px-1">
                      {tr('Schnellstart', 'Quick start')}
                    </div>
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleSend(prompt)}
                        className="touch-btn w-full text-left px-3.5 py-3 rounded-2xl bg-[#111111] border border-white/[0.1] hover:border-white/[0.25] text-xs text-[#EAEAEA] flex items-center justify-between gap-2"
                      >
                        <span>{prompt}</span>
                        <ArrowUp className="w-3.5 h-3.5 text-[#7A7A7A] rotate-45 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user'
                  const isLatestModel = msg.id === lastModelMsgId
                  const plan = msg.plan
                  const isPlanExpanded = expandedPlanMsgId === msg.id
                  const isImported = importedMsgIds.has(msg.id)

                  return (
                    <div key={msg.id} className="space-y-2">
                      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
                            isUser
                              ? 'bg-[#FFFFFF] text-[#000000] font-medium'
                              : msg.isError
                                ? 'bg-[#1A1011] border border-[#D71921]/40 text-[#F0C6C8]'
                                : 'bg-[#121212] border border-white/[0.1] text-[#EBEBEB]'
                          }`}
                        >
                          <div className="whitespace-pre-wrap">{msg.text}</div>
                          {!isUser && !msg.isError && tts.supported && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  playUiTick()
                                  tts.toggleSpeak(msg.id, msg.text)
                                }}
                                aria-label={
                                  tts.speakingId === msg.id
                                    ? tr('Vorlesen stoppen', 'Stop reading')
                                    : tr('Vorlesen', 'Read aloud')
                                }
                                className={`touch-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-tech text-[10px] transition-colors ${
                                  tts.speakingId === msg.id
                                    ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                                    : 'bg-[#0A0A0A] border-white/[0.12] text-[#9E9E9E] hover:text-[#FFFFFF]'
                                }`}
                              >
                                {tts.speakingId === msg.id ? (
                                  <>
                                    <Square className="w-2.5 h-2.5 fill-current" />
                                    <span>{tr('Stopp', 'Stop')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3 h-3" />
                                    <span>{tr('Vorlesen', 'Listen')}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Generated Workout Plan Card */}
                      {plan && (
                        <div className="n-card p-3.5 space-y-3 border-white/[0.18]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[10px] font-tech uppercase tracking-wider text-[#9E9E9E]">
                                <Sparkles className="w-3 h-3 text-[#FFFFFF]" />
                                <span>
                                  {plan.days.length} {tr('Trainingstage', 'Training days')}
                                </span>
                              </div>
                              <div className="text-sm font-bold text-[#FFFFFF] mt-0.5">
                                {plan.planName}
                              </div>
                              {plan.summary && (
                                <p className="text-[11px] text-[#9E9E9E] mt-0.5 leading-snug">
                                  {plan.summary}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                playUiTick()
                                setExpandedPlanMsgId(isPlanExpanded ? null : msg.id)
                              }}
                              className="touch-btn w-8 h-8 rounded-full bg-[#181818] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF] shrink-0"
                              aria-label={tr('Details umschalten', 'Toggle details')}
                            >
                              {isPlanExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          {isPlanExpanded && (
                            <div className="space-y-2.5 pt-1 border-t border-white/[0.08]">
                              {plan.days.map((day, dIdx) => {
                                const daySets = day.exercises.reduce(
                                  (sum, ex) => sum + ex.working_sets,
                                  0
                                )
                                return (
                                  <div
                                    key={`${day.name}-${dIdx}`}
                                    className="rounded-xl bg-[#0A0A0A] border border-white/[0.08] p-2.5 space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs font-bold text-[#FFFFFF]">
                                        {day.name}
                                      </span>
                                      <span className="text-[10px] font-tech text-[#8E8E8E]">
                                        {day.exercises.length} {tr('Üb.', 'ex')} · {daySets}{' '}
                                        {tr('Sätze', 'sets')}
                                      </span>
                                    </div>
                                    <div className="space-y-1">
                                      {day.exercises.map((ex, eIdx) => (
                                        <div
                                          key={`${ex.name}-${eIdx}`}
                                          className="flex items-baseline justify-between gap-2 text-[11px]"
                                        >
                                          <div className="min-w-0 truncate text-[#DCDCDC]">
                                            <span>{ex.name}</span>
                                            <span className="text-[#6E6E6E] ml-1.5">
                                              {translateMuscle(ex.primary_muscle, lang)}
                                            </span>
                                          </div>
                                          <span className="font-tech text-[#9E9E9E] shrink-0">
                                            {ex.working_sets}×{ex.reps_min}–{ex.reps_max}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}

                          {/* 1-Tap Import Actions */}
                          {isImported ? (
                            <div className="h-10 rounded-full bg-[#191919] border border-white/[0.16] text-xs font-semibold text-[#FFFFFF] flex items-center justify-center gap-1.5">
                              <Check className="w-4 h-4" />
                              <span>{tr('In Workout-Tab übernommen', 'Imported to Workout tab')}</span>
                            </div>
                          ) : existingDaysCount === 0 ? (
                            <button
                              type="button"
                              onClick={() => handleImport(msg.id, plan, 'replace')}
                              className="touch-btn w-full h-10 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{tr('Plan in Workouts übernehmen', 'Import plan to Workouts')}</span>
                            </button>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => handleImport(msg.id, plan, 'append')}
                                className="touch-btn h-10 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{tr('Hinzufügen', 'Add days')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleImport(msg.id, plan, 'replace')}
                                className="touch-btn h-10 rounded-full bg-[#181818] border border-white/[0.16] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-1"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{tr('Split ersetzen', 'Replace split')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Quick Reply Chips for latest AI question */}
                      {isLatestModel && !busy && msg.quickReplies && msg.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {msg.quickReplies.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => handleSend(chip)}
                              className="touch-btn px-3 py-1.5 rounded-full bg-[#161616] border border-white/[0.16] hover:border-white/[0.35] text-xs text-[#FFFFFF]"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )}

              {busy && (
                <div className="flex justify-start">
                  <div className="rounded-2xl px-3.5 py-2.5 bg-[#121212] border border-white/[0.1] text-xs text-[#9E9E9E] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#FFFFFF] n-pulse" />
                    <span>{tr('Coach denkt nach…', 'Coach is thinking…')}</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <div className="shrink-0 bg-[#000000] border-t border-white/[0.08] px-3.5 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2">
                <input
                  ref={textInputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder={tr(
                    'Frag den Coach oder beschreibe dein Ziel…',
                    'Ask the coach or describe your goal…'
                  )}
                  className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[#121212] border border-white/[0.14] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />
                <button
                  type="button"
                  disabled={!inputText.trim() || busy}
                  onClick={() => handleSend()}
                  aria-label={tr('Senden', 'Send')}
                  className="touch-btn w-11 h-11 rounded-full bg-[#FFFFFF] disabled:opacity-30 text-[#000000] flex items-center justify-center shrink-0"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* BODY: KNOWLEDGE / PDF MANAGER MODE */
          <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4 pb-10">
            {/* Upload & Add Note Controls */}
            <div className="n-card p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">
                  {tr('Eigenes Wissen hochladen', 'Upload your own knowledge')}
                </h3>
                <p className="text-xs text-[#8E8E8E] mt-0.5 leading-relaxed">
                  {tr(
                    'Lade Trainings-PDFs, Text-Guides (.txt/.md) oder eigene Notizen hoch. Alles bleibt 100% lokal auf deinem Gerät und wird vom AI Coach mitberücksichtigt.',
                    'Upload training PDFs, text guides (.txt/.md), or custom notes. Everything stays 100% local on your device and is used by the AI Coach.'
                  )}
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                onChange={handleFileUpload}
                className="hidden"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    playUiTick()
                    fileInputRef.current?.click()
                  }}
                  className="touch-btn h-10 rounded-full bg-[#FFFFFF] disabled:opacity-50 text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploading
                      ? tr('Lese PDF…', 'Reading PDF…')
                      : tr('PDF / TXT wählen', 'Upload PDF / TXT')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playUiTick()
                    setAddingNote((v) => !v)
                  }}
                  className="touch-btn h-10 rounded-full bg-[#161616] border border-white/[0.14] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Text-Notiz', 'Add note')}</span>
                </button>
              </div>

              {uploadNotice && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs flex items-start gap-2 ${
                    uploadNotice.type === 'warn'
                      ? 'bg-[#1D1510] border border-white/[0.12] text-[#E5C9A8]'
                      : 'bg-[#131A14] border border-white/[0.14] text-[#D8F0DC]'
                  }`}
                >
                  {uploadNotice.type === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-snug">{uploadNotice.text}</span>
                </div>
              )}

              {addingNote && (
                <div className="pt-2 border-t border-white/[0.08] space-y-2 animate-pop">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder={tr('Titel (z. B. Meine Arm-Notizen)', 'Title (e.g. My Arm Notes)')}
                    className="w-full h-10 px-3.5 rounded-xl bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <textarea
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    rows={4}
                    placeholder={tr(
                      'Füge hier Trainingsregeln, Lieblingsübungen oder Auszüge aus Guides ein…',
                      'Paste training rules, favorite exercises, or guide excerpts here…'
                    )}
                    className="w-full p-3 rounded-xl bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF] resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingNote(false)}
                      className="touch-btn h-9 px-3.5 rounded-full bg-[#181818] text-xs text-[#9E9E9E]"
                    >
                      {tr('Abbrechen', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={!noteTitle.trim() || !noteBody.trim()}
                      onClick={handleSaveCustomNote}
                      className="touch-btn h-9 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold"
                    >
                      {tr('Notiz speichern', 'Save note')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Uploaded Docs List */}
            {userDocs.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A7A] px-1">
                  {tr('Deine lokalen Dokumente', 'Your local documents')} ({userDocs.length})
                </div>
                {userDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="n-card p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#181818] border border-white/[0.1] flex items-center justify-center text-[#CCCCCC] shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#FFFFFF] truncate">{doc.title}</div>
                        <div className="text-[11px] text-[#8E8E8E] font-tech">
                          {doc.sourceType.toUpperCase()}
                          {doc.pageCount ? ` · ${doc.pageCount}p` : ''} ·{' '}
                          {Math.max(1, Math.round(doc.charCount / 1000))}k chars
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDoc(doc.id, !doc.enabled)}
                        className={`touch-btn h-7 px-2.5 rounded-full text-[11px] font-semibold border ${
                          doc.enabled
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#161616] border-white/[0.14] text-[#8E8E8E]'
                        }`}
                      >
                        {doc.enabled ? tr('Aktiv', 'Active') : tr('Aus', 'Off')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        aria-label={tr('Löschen', 'Delete')}
                        className="touch-btn w-7 h-7 rounded-full bg-[#161616] border border-white/[0.1] flex items-center justify-center text-[#8E8E8E] hover:text-[#FFFFFF]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Built-in Hypertrophy Knowledge */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A7A7A] px-1">
                {tr(
                  'Integrierte Hypertrophie-Basis (für alle aktiv)',
                  'Built-in hypertrophy library (active for everyone)'
                )}
              </div>
              {BUILTIN_COACH_KNOWLEDGE.map((mod) => (
                <div key={mod.id} className="n-card p-3 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#FFFFFF]">
                      {tr(mod.titleDe, mod.titleEn)}
                    </div>
                    <p className="text-[11px] text-[#8E8E8E] mt-0.5 leading-snug">
                      {tr(mod.summaryDe, mod.summaryEn)}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[10px] font-tech text-[#CCCCCC] shrink-0">
                    BUILT-IN
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
