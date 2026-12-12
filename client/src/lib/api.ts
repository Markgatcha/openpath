import type {
  AiGenerateInput,
  AiSettingsInput,
  ArcadeRunInput,
  AssignmentCreateInput,
  AssignmentUpdateInput,
  AttemptAnswerInput,
  BackupRestoreInput,
  ClassroomCreateInput,
  EconomySettingsInput,
  JoinClassroomInput,
  LessonProgressSubmitInput,
  LevelRewardsInput,
  LinkChildInput,
  LoginInput,
  PackInstallInput,
  ProfileUpdateInput,
  QtiImportInput,
  QuestionInput,
  QuizCreateInput,
  QuizUpdateInput,
  RaceMode,
  RegisterInput,
  ShopItemCreateInput,
  ShopItemUpdateInput,
  SrsReviewInput,
  StartAttemptInput,
} from '@shared/schemas'
import type { Cosmetics } from '@shared/economy'
import type { Confidence } from '@shared/confidence'
import type {
  AiQuestionDraft,
  AiStatusDTO,
  AnswerResultDTO,
  ArcadeRunResultDTO,
  ArcadeSummaryDTO,
  SiegeCardDTO,
  AssignmentDTO,
  AssignmentRosterDTO,
  AttemptFinishDTO,
  AttemptReviewQuestionDTO,
  AttemptSummaryDTO,
  BadgeDTO,
  ChildDetailDTO,
  ClassroomDTO,
  CoinTxDTO,
  CurriculumTrackDTO,
  EconomyDTO,
  LeaderboardEntryDTO,
  LessonDetailDTO,
  LessonProgressDTO,
  LevelRewardDTO,
  NotificationDTO,
  QuizAnalyticsDTO,
  QuizDTO,
  RacePlayerDTO,
  RaceQuestionDTO,
  RaceRoomDTO,
  RaceRevealDTO,
  ShopItemDTO,
  SrsCardDTO,
  SrsState,
  SrsStatsDTO,
  StudentDashboardDTO,
  StudentQuestionDTO,
  StudentSummaryDTO,
  TeacherQuestionDTO,
  TrackDetailDTO,
  UserDTO,
} from '@shared/types'
import { useAuth } from '../store/auth'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  const token = useAuth.getState().token
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api${path}`, { ...options, headers })
  if (response.status === 204) return undefined as T

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data as { error?: string }).error ?? 'Request failed',
      (data as { details?: unknown }).details,
    )
  }
  return data as T
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
}

function put<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) })
}

function patch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) })
}

function del<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' })
}

type SrsFilterArg = {
  quizId?: string
  packId?: string
  queryKey?: readonly unknown[]
}

function srsPath(base: string, arg?: SrsFilterArg): string {
  if (!arg || 'queryKey' in arg) return base
  const search = new URLSearchParams()
  if (arg.quizId) search.set('quizId', arg.quizId)
  if (arg.packId) search.set('packId', arg.packId)
  const qs = search.toString()
  return `${base}${qs ? `?${qs}` : ''}`
}

/** Authenticated file download that triggers the browser's save dialog. */
async function downloadFile(path: string, filename: string): Promise<void> {
  const token = useAuth.getState().token
  const response = await fetch(`/api${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new ApiError(
      response.status,
      (data as { error?: string }).error ?? 'Download failed',
    )
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const api = {
  // ── Auth ────────────────────────────────────────────────────
  register: (input: RegisterInput) =>
    post<{ token: string; user: UserDTO }>('/auth/register', input),
  login: (input: LoginInput) =>
    post<{ token: string; user: UserDTO }>('/auth/login', input),
  me: () => request<{ user: UserDTO }>('/auth/me'),
  updateProfile: (input: ProfileUpdateInput) =>
    patch<{ user: UserDTO }>('/auth/me', input),

  // ── Quizzes ─────────────────────────────────────────────────
  quizzes: {
    list: () => request<{ quizzes: QuizDTO[] }>('/quizzes'),
    get: (id: string) =>
      request<{
        quiz: QuizDTO
        questions: TeacherQuestionDTO[] | StudentQuestionDTO[]
      }>(`/quizzes/${id}`),
    create: (input: QuizCreateInput) =>
      post<{ quiz: QuizDTO }>('/quizzes', input),
    update: (id: string, input: QuizUpdateInput) =>
      patch<{ quiz: QuizDTO }>(`/quizzes/${id}`, input),
    remove: (id: string) => del<void>(`/quizzes/${id}`),
    publish: (id: string) => post<{ quiz: QuizDTO }>(`/quizzes/${id}/publish`),
    unpublish: (id: string) =>
      post<{ quiz: QuizDTO }>(`/quizzes/${id}/unpublish`),
    duplicate: (id: string) =>
      post<{ quiz: QuizDTO }>(`/quizzes/${id}/duplicate`),
    addQuestion: (id: string, input: QuestionInput) =>
      post<{ question: TeacherQuestionDTO }>(`/quizzes/${id}/questions`, input),
    updateQuestion: (id: string, qid: string, input: QuestionInput) =>
      patch<{ question: TeacherQuestionDTO }>(
        `/quizzes/${id}/questions/${qid}`,
        input,
      ),
    removeQuestion: (id: string, qid: string) =>
      del<void>(`/quizzes/${id}/questions/${qid}`),
    reorder: (id: string, questionIds: string[]) =>
      post<{ questions: TeacherQuestionDTO[] }>(`/quizzes/${id}/reorder`, {
        questionIds,
      }),
    analytics: (id: string) =>
      request<QuizAnalyticsDTO>(`/quizzes/${id}/analytics`),
  },

  // ── Classrooms ──────────────────────────────────────────────
  classrooms: {
    list: () => request<{ classrooms: ClassroomDTO[] }>('/classrooms/mine'),
    create: (input: ClassroomCreateInput) =>
      post<{ classroom: ClassroomDTO }>('/classrooms', input),
    join: (input: JoinClassroomInput) =>
      post<{ classroom: ClassroomDTO }>('/classrooms/join', input),
    get: (id: string) =>
      request<{
        classroom: ClassroomDTO
        members: {
          id: string
          name: string
          avatarColor: string
          xp: number
          streakDays: number
        }[]
      }>(`/classrooms/${id}`),
    remove: (id: string) => del<void>(`/classrooms/${id}`),
  },

  // ── Attempts ────────────────────────────────────────────────
  attempts: {
    start: (input: StartAttemptInput) =>
      post<{
        attemptId: string
        quiz: QuizDTO
        questions: StudentQuestionDTO[]
        answeredQuestionIds: string[]
        resumed: boolean
      }>('/attempts', input),
    answer: (attemptId: string, input: AttemptAnswerInput) =>
      post<{
        alreadyAnswered: boolean
        correct: boolean
        correctAnswer?: unknown
        explanation?: string
        points?: number
        combo?: number
      }>(`/attempts/${attemptId}/answer`, input),
    finish: (attemptId: string) =>
      post<AttemptFinishDTO>(`/attempts/${attemptId}/finish`),
    mine: () => request<{ attempts: AttemptSummaryDTO[] }>('/attempts/mine'),
    get: (id: string) =>
      request<{
        attempt: AttemptSummaryDTO
        breakdown: AnswerResultDTO[]
        questions: AttemptReviewQuestionDTO[]
        answers: {
          questionId: string
          response: unknown
          correct: boolean
          msTaken: number
          confidence: Confidence | null
        }[]
      }>(`/attempts/${id}`),
  },

  // ── Live races ──────────────────────────────────────────────
  // Races are ephemeral (no coins, no XP, no persisted attempts):
  // REST only creates rooms and drives the host's controls, all
  // live play rides the WebSocket (see lib/race-socket.ts).
  races: {
    create: (input: { quizId: string; mode?: RaceMode; squadSize?: number }) =>
      post<{ code: string }>('/races', input),
    setMode: (code: string, input: { mode: RaceMode; squadSize?: number }) =>
      post<{ ok: true }>(`/races/${code}/mode`, input),
    get: (code: string) =>
      request<{
        room: RaceRoomDTO
        question: RaceQuestionDTO | null
        /** Present only while the reveal phase is on screen. */
        reveal: RaceRevealDTO | null
        /** Present only once the race is over. */
        standings: RacePlayerDTO[] | null
        isHost: boolean
        you: RacePlayerDTO
      }>(`/races/${code}`),
    start: (code: string) => post<{ ok: true }>(`/races/${code}/start`),
    reveal: (code: string) => post<{ ok: true }>(`/races/${code}/reveal`),
    next: (code: string) => post<{ ok: true }>(`/races/${code}/next`),
    end: (code: string) => post<{ ok: true }>(`/races/${code}/end`),
  },

  // ── Community ────────────────────────────────────────────────
  community: {
    badges: () => request<{ badges: BadgeDTO[] }>('/community/badges'),
    leaderboard: (params?: {
      scope?: 'global' | 'classroom'
      window?: 'all' | 'week'
      classroomId?: string
    }) => {
      const search = new URLSearchParams()
      if (params?.scope) search.set('scope', params.scope)
      if (params?.window) search.set('window', params.window)
      if (params?.classroomId) search.set('classroomId', params.classroomId)
      const qs = search.toString()
      return request<{ entries: LeaderboardEntryDTO[]; myRank: number | null }>(
        `/community/leaderboard${qs ? `?${qs}` : ''}`,
      )
    },
    linkChild: (input: LinkChildInput) =>
      post<{ child: StudentSummaryDTO }>('/community/parent/link', input),
    children: () =>
      request<{ children: StudentSummaryDTO[] }>('/community/parent/children'),
  },

  // ── Stats ───────────────────────────────────────────────────
  stats: {
    studentDashboard: () =>
      request<StudentDashboardDTO>('/stats/student/dashboard'),
    parentChild: (studentId: string) =>
      request<ChildDetailDTO>(`/stats/parent/child/${studentId}`),
  },

  // ── AI ──────────────────────────────────────────────────────
  ai: {
    status: () => request<{ status: AiStatusDTO }>('/ai/status'),
    settings: (input: AiSettingsInput) =>
      put<{ status: AiStatusDTO }>('/ai/settings', input),
    generate: (input: AiGenerateInput) =>
      post<{ questions: AiQuestionDraft[]; provider: string; model: string }>(
        '/ai/generate',
        input,
      ),
  },

  // ── Spaced repetition ─────────────────────────────────────
  srs: {
    stats: (arg?: SrsFilterArg) =>
      request<SrsStatsDTO>(srsPath('/srs/stats', arg)),
    due: (arg?: SrsFilterArg) =>
      request<{ cards: SrsCardDTO[]; today: string }>(srsPath('/srs/due', arg)),
    review: (input: SrsReviewInput) =>
      post<{ state: SrsState; answer: string }>('/srs/review', input),
    siege: (arg?: SrsFilterArg) =>
      request<{ cards: SiegeCardDTO[]; today: string }>(srsPath('/srs/siege', arg)),
  },

  // ── Lessons & Curriculum Tracks ─────────────────────────────
  lessons: {
    tracks: (params?: { category?: string; q?: string }) => {
      const search = new URLSearchParams()
      if (params?.category) search.set('category', params.category)
      if (params?.q) search.set('q', params.q)
      const qs = search.toString()
      return request<{ tracks: CurriculumTrackDTO[] }>(
        `/tracks${qs ? `?${qs}` : ''}`,
      )
    },
    track: (id: string) => request<TrackDetailDTO>(`/tracks/${id}`),
    get: (id: string) => request<LessonDetailDTO>(`/lessons/${id}`),
    submitProgress: (id: string, input: LessonProgressSubmitInput) =>
      post<{
        progress: LessonProgressDTO
        enrolledFlashcards: number
        unlockedLessonIds: string[]
      }>(`/lessons/${id}/progress`, input),
  },

  // ── Arcade ─────────────────────────────────────────────────
  arcade: {
    summary: () => request<ArcadeSummaryDTO>('/arcade/summary'),
    submitRun: (input: ArcadeRunInput) =>
      post<ArcadeRunResultDTO>('/arcade/runs', input),
  },

  // ── Assignments ────────────────────────────────────────────
  assignments: {
    list: () => request<{ assignments: AssignmentDTO[] }>('/assignments/mine'),
    create: (input: AssignmentCreateInput) =>
      post<{ assignment: AssignmentDTO }>('/assignments', input),
    update: (id: string, input: AssignmentUpdateInput) =>
      patch<{ assignment: AssignmentDTO }>(`/assignments/${id}`, input),
    remove: (id: string) => del<void>(`/assignments/${id}`),
    roster: (id: string) =>
      request<{
        assignment: AssignmentDTO
        roster: AssignmentRosterDTO[]
      }>(`/assignments/${id}/roster`),
  },

  // ── Content packs ──────────────────────────────────────────
  packs: {
    list: () =>
      request<{
        packs: {
          id: string
          name: string
          description: string
          subject: string
          category?: string
          icon: string
          license?: string
          srsInterleave?: boolean
          gradeBand?: string
          lessonCount?: number
          quizzes: {
            title: string
            description: string
            difficulty: string
            questionCount: number
          }[]
        }[]
      }>('/packs'),
    install: (input: PackInstallInput) =>
      post<{ quizzes: QuizDTO[] }>('/packs/install', input),
  },

  // ── Import / export ────────────────────────────────────────
  io: {
    importQti: (input: QtiImportInput) =>
      post<{
        imported: number
        skipped: { title: string; reason: string }[]
      }>('/import/qti', input),
    restore: (input: BackupRestoreInput) =>
      post<{
        quizzes: QuizDTO[]
        createdAssignments: number
      }>('/import/restore', input),
    backup: () =>
      downloadFile(
        '/export/backup',
        `openpath-backup-${new Date().toISOString().slice(0, 10)}.json`,
      ),
    attemptsCsv: (quizId: string) =>
      downloadFile(`/export/attempts.csv?quizId=${quizId}`, 'attempts.csv'),
  },

  // ── Notifications ────────────────────────────────────────────
  notifications: {
    list: () =>
      request<{ notifications: NotificationDTO[] }>('/notifications'),
    unreadCount: () =>
      request<{ unread: number }>('/notifications/unread-count'),
    read: (id: string) =>
      post<{ read: boolean }>(`/notifications/${id}/read`),
    readAll: () => post<{ read: boolean }>('/notifications/read-all'),
  },

  // ── Classroom economy ──────────────────────────────────────
  economy: {
    // Teacher
    mine: () =>
      request<{
        economy: EconomyDTO
        rewards: LevelRewardDTO[]
        items: ShopItemDTO[]
      }>('/economy/mine'),
    saveSettings: (input: EconomySettingsInput) =>
      request<{ economy: EconomyDTO }>('/economy/settings', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    saveRewards: (input: LevelRewardsInput) =>
      request<{ rewards: LevelRewardDTO[] }>('/economy/rewards', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    createItem: (input: ShopItemCreateInput) =>
      post<{ item: ShopItemDTO }>('/economy/items', input),
    updateItem: (id: string, input: ShopItemUpdateInput) =>
      request<{ item: ShopItemDTO }>(`/economy/items/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    removeItem: (id: string) => del<void>(`/economy/items/${id}`),
    grant: (input: { studentId: string; amount: number }) =>
      post<{ coins: number }>('/economy/grant', input),

    // Student
    shop: () =>
      request<{
        coins: number
        items: ShopItemDTO[]
        equipped: Cosmetics
      }>('/economy/shop'),
    buy: (id: string) =>
      post<{ coins: number; item: ShopItemDTO; cosmetics: Cosmetics }>(
        `/economy/shop/${id}/buy`,
      ),
    equip: (itemId: string) =>
      post<{ cosmetics: Cosmetics }>('/economy/equip', { itemId }),
    unequip: (category: 'background' | 'name-style' | 'nameplate' | 'font') =>
      post<{ cosmetics: Cosmetics }>('/economy/unequip', { category }),
    ledger: () => request<{ transactions: CoinTxDTO[] }>('/economy/ledger'),
  },
}
