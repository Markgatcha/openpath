import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Layers,
  Lock,
  Play,
  Search,
  Sparkles,
} from 'lucide-react'
import { api } from '@/lib/api'
import { Card, Chip, EmptyState, Input, ProgressBar, Select, Spinner } from '@/components/ui'
import { usePrefersReducedMotion } from '@/lib/a11y'
import { cn, subjectEmoji } from '@/lib/utils'
import { findPack, SUBJECT_GROUPS } from '@shared/packs'
import { GRADE_BANDS, type GradeBand, type MasteryLevel } from '@shared/lessons'
import type { CurriculumTrackDTO, LessonSummaryDTO } from '@shared/types'
import wheel from '@/assets/labs/share-wheel.png'
import yard from '@/assets/labs/cube-yard.png'
import beam from '@/assets/labs/balance-beam.png'
import wave from '@/assets/labs/wave-string.png'
import shadow from '@/assets/labs/sun-shadow.png'
import vectors from '@/assets/labs/vector-path.png'

const labArt: Record<string, { src: string; background: string }> = {
  'share-wheel': { src: wheel, background: 'from-indigo-700 to-violet-950' },
  'cube-yard': { src: yard, background: 'from-blue-800 to-indigo-950' },
  'balance-beam': { src: beam, background: 'from-teal-700 to-cyan-950' },
  'wave-string': { src: wave, background: 'from-cyan-800 to-slate-950' },
  'sun-shadow': { src: shadow, background: 'from-sky-700 to-blue-950' },
  'vector-path': { src: vectors, background: 'from-fuchsia-900 to-indigo-950' },
}

const GRADE_BAND_LABELS: Record<GradeBand, string> = {
  Elementary: 'Grades 3–5',
  MS: 'Grades 6–8',
  HS: 'Grades 9–12',
  'College-Intro': 'College Intro',
  'All-Ages': 'All Ages',
}

const MASTERY_META: Record<
  MasteryLevel,
  { label: string; color: 'slate' | 'amber' | 'brand' | 'gold' | 'emerald' }
> = {
  unstarted: { label: 'Unstarted', color: 'slate' },
  attempted: { label: 'Attempted', color: 'amber' },
  familiar: { label: 'Familiar', color: 'brand' },
  proficient: { label: 'Proficient', color: 'gold' },
  mastered: { label: 'Mastered', color: 'emerald' },
}

const VISUAL_BADGE_LABEL: Record<LessonSummaryDTO['visualKind'], string | null> = {
  'model-3d': '3D Lab',
  'model-2d': '2D Lab',
  'figure-2d': 'Diagram',
  none: null,
}

interface ResumePick {
  track: CurriculumTrackDTO
  lesson: LessonSummaryDTO
  inProgress: boolean
}

function findResumeLesson(tracks: CurriculumTrackDTO[]): ResumePick | null {
  // 1. Any started, incomplete lesson gets highest priority.
  for (const track of tracks) {
    for (const unit of track.units) {
      for (const lesson of unit.lessons) {
        if (!lesson.completed && lesson.masteryLevel !== 'unstarted') {
          return { track, lesson, inProgress: true }
        }
      }
    }
  }
  // 2. Next unlocked incomplete lesson inside a track already started.
  for (const track of tracks) {
    if (track.completedLessons === 0) continue
    for (const unit of track.units) {
      for (const lesson of unit.lessons) {
        if (!lesson.completed && lesson.unlocked) {
          return { track, lesson, inProgress: false }
        }
      }
    }
  }
  // 3. First incomplete unlocked lesson overall.
  for (const track of tracks) {
    for (const unit of track.units) {
      for (const lesson of unit.lessons) {
        if (!lesson.completed && lesson.unlocked) {
          return { track, lesson, inProgress: false }
        }
      }
    }
  }
  // 4. Fallback: first lesson of first track.
  const firstTrack = tracks[0]
  const firstUnit = firstTrack?.units[0]
  const firstLesson = firstUnit?.lessons[0]
  if (firstTrack && firstUnit && firstLesson) {
    return {
      track: firstTrack,
      lesson: firstLesson,
      inProgress: false,
    }
  }
  return null
}

function MasteryPill({ level }: { level: MasteryLevel }) {
  const meta = MASTERY_META[level] ?? MASTERY_META.unstarted
  return (
    <Chip color={meta.color} className="capitalize">
      {level === 'mastered' && <Award size={11} />}
      {meta.label}
    </Chip>
  )
}

export function Lessons() {
  const reducedMotion = usePrefersReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') || 'All'
  const level = searchParams.get('level') ?? ''
  const minutes = searchParams.get('minutes') ?? ''
  const search = searchParams.get('q') ?? ''
  const onlyLabs = searchParams.get('labs') === '3d'
  const focusedTrackParam = searchParams.get('track') ?? ''

  const [expandedTracks, setExpandedTracks] = useState<Set<string>>(() =>
    focusedTrackParam ? new Set([focusedTrackParam]) : new Set(),
  )

  const { data, isLoading } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => api.lessons.tracks(),
  })

  // Optional dashboard cache check so assignment-gated lessons display a helpful badge.
  const { data: dashboard } = useQuery({
    queryKey: ['student-dashboard'],
    queryFn: api.stats.studentDashboard,
    retry: false,
  })

  const tracks = useMemo(() => data?.tracks ?? [], [data])

  const requiredLessonTitles = useMemo(() => {
    const map = new Map<string, string>()
    for (const assignment of dashboard?.assignments ?? []) {
      if (assignment.requiredLessonId && !assignment.lessonCompleted) {
        map.set(assignment.requiredLessonId, assignment.title)
      }
    }
    return map
  }, [dashboard])

  const trackLookup = useMemo(() => {
    const map = new Map<string, CurriculumTrackDTO>()
    for (const track of tracks) {
      map.set(track.id, track)
      map.set(track.packId, track)
      map.set(track.slug, track)
    }
    return map
  }, [tracks])

  const lessonTitleLookup = useMemo(() => {
    const map = new Map<string, string>()
    for (const track of tracks) {
      for (const unit of track.units) {
        for (const lesson of unit.lessons) {
          map.set(lesson.id, lesson.title)
        }
      }
    }
    return map
  }, [tracks])

  const filteredTracks = useMemo(() => {
    const term = search.trim().toLowerCase()
    const matches = (value: string) => value.toLowerCase().includes(term)
    return tracks.flatMap((track) => {
      if (level && track.gradeBand !== level) return []
      if (category !== 'All' && track.category.toLowerCase() !== category.toLowerCase()) return []
      const wholeTrack = matches(track.title) || matches(track.subject) || matches(track.sourceAttribution)
      const units = track.units.flatMap((unit) => {
        const wholeUnit = wholeTrack || matches(unit.title) || matches(unit.anchoringPhenomenon)
        const lessons = unit.lessons.filter((lesson) => {
          if (minutes && lesson.estimatedMinutes > Number(minutes)) return false
          if (onlyLabs && lesson.visualKind !== 'model-3d') return false
          return wholeUnit || matches(lesson.title) || matches(lesson.summary)
        })
        return lessons.length ? [{ ...unit, lessons }] : []
      })
      return units.length ? [{ ...track, units }] : []
    })
  }, [tracks, category, search, level, minutes, onlyLabs])

  const resumePick = findResumeLesson(filteredTracks)
  const matches = filteredTracks.reduce(
    (sum, track) => sum + track.units.reduce((count, unit) => count + unit.lessons.length, 0),
    0,
  )
  const filtered = Boolean(search || minutes || onlyLabs || level || category !== 'All')
  const featured = new Map<string, ResumePick>()
  for (const track of filteredTracks) {
    const modelId = findPack(track.packId)?.modelId
    if (!modelId || !labArt[modelId]) continue
    const key = level ? track.id : track.gradeBand
    const pick = findResumeLesson([track])
    if (pick && !featured.has(key)) featured.set(key, pick)
  }

  function changeFilter(name: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(name, value)
    else next.delete(name)
    setSearchParams(next, { replace: true })
  }

  function resetFilters() {
    const next = new URLSearchParams(searchParams)
    for (const key of ['category', 'level', 'minutes', 'q', 'labs']) next.delete(key)
    setSearchParams(next, { replace: true })
  }

  if (isLoading) {
    return (
      <div className="grid min-h-[55vh] place-items-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  return (
    <div className="@container flex flex-col gap-6 rounded-3xl bg-slate-50/95 p-3 sm:p-5 dark:bg-ink-950/95">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2.5 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          <BookOpen className="text-brand-500" /> Explore lessons
        </h1>
        <Link to="/student/flashcards" className="btn-ghost">
          <Layers size={15} /> Review flashcards
        </Link>
      </header>

      {resumePick && (resumePick.inProgress || resumePick.track.completedLessons > 0) && !resumePick.lesson.completed && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-cyan-500/5 p-5">
          <div>
            <p className="text-xs font-bold text-brand-700 dark:text-brand-300">
              {resumePick.inProgress ? 'Pick up where you left off' : 'Up next'} · {resumePick.track.title}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              {resumePick.lesson.title}
            </h2>
          </div>
          <Link to={`/student/lessons/${resumePick.lesson.id}`} className="btn-primary">
            {resumePick.inProgress ? 'Resume lesson' : 'Continue'} · {resumePick.lesson.estimatedMinutes} min
            <ArrowRight size={15} />
          </Link>
        </Card>
      )}

      <section aria-label="Find a lesson" className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-[minmax(0,1fr)_11rem_10rem]">
          <div className="relative col-span-2 @2xl:col-span-1">
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(event) => changeFilter('q', event.target.value)}
              placeholder="Try fractions, waves or grade 7"
              aria-label="Search lessons and curriculum tracks"
              className="pl-10"
            />
          </div>
          <Select aria-label="Level" value={level} onChange={(event) => changeFilter('level', event.target.value)}>
            <option value="">All levels</option>
            {GRADE_BANDS.map((band) => <option key={band} value={band}>{GRADE_BAND_LABELS[band]}</option>)}
          </Select>
          <Select aria-label="Time per lesson" value={minutes} onChange={(event) => changeFilter('minutes', event.target.value)}>
            <option value="">Any length</option>
            {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} min or less</option>)}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter lessons by subject and format">
          {(['All', ...SUBJECT_GROUPS] as const).map((group) => {
            const active = category.toLowerCase() === group.toLowerCase()
            return (
              <button
                key={group}
                type="button"
                aria-pressed={active}
                onClick={() => changeFilter('category', group === 'All' ? '' : group)}
                className={cn(
                  'min-h-9 cursor-pointer rounded-full px-3.5 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-brand-400',
                  active ? 'bg-brand-600 text-white' : 'bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 dark:text-slate-200',
                )}
              >
                {group}
              </button>
            )
          })}
          <button
            type="button"
            aria-pressed={onlyLabs}
            onClick={() => changeFilter('labs', onlyLabs ? '' : '3d')}
            className={cn('btn-ghost rounded-full', onlyLabs && 'bg-cyan-100 text-cyan-900 dark:bg-cyan-900 dark:text-cyan-100')}
          >
            <Box size={15} /> 3D labs only
          </button>
          {filtered && <button type="button" className="btn-ghost" onClick={resetFilters}>Clear filters</button>}
        </div>
      </section>

      {featured.size > 0 && !search && !focusedTrackParam && (
        <section aria-labelledby="lab-heading">
          <h2 id="lab-heading" className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
            <Sparkles size={18} className="text-brand-500" /> Try a 5-minute lab
          </h2>
          <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2 @3xl:grid-cols-4">
            {[...featured.values()].map(({ track, lesson }) => {
              const pack = findPack(track.packId)!
              const art = labArt[pack.modelId!]
              return (
                <Link
                  key={track.id}
                  to={`/student/lessons/${lesson.id}`}
                  className={cn(
                    'group relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-sm focus-visible:ring-4 focus-visible:ring-brand-400 @3xl:flex-col @3xl:items-start',
                    art.background,
                  )}
                >
                  <img src={art.src} alt="" className="h-20 w-20 shrink-0 object-contain drop-shadow-lg motion-safe:transition-transform motion-safe:group-hover:scale-105 @3xl:h-24 @3xl:w-full" />
                  <div className="flex flex-1 flex-col gap-1">
                    <span className="text-xs font-semibold text-white/85">{track.title}</span>
                    <span className="font-display text-base font-bold leading-snug">{pack.description}</span>
                    <span className="mt-auto flex items-center gap-2 pt-2 text-xs font-semibold">
                      {lesson.completed ? 'Review' : lesson.title} <ArrowRight size={14} aria-hidden />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <div className="font-display text-lg font-bold text-slate-900 dark:text-white" role="status">
        {matches} {matches === 1 ? 'lesson' : 'lessons'} in {filteredTracks.length} {filteredTracks.length === 1 ? 'track' : 'tracks'}
      </div>

      {/* Curriculum Track Cards */}
      {filteredTracks.length === 0 ? (
        <EmptyState
          icon="🧭"
          title="No curriculum tracks match that filter"
          description="Try another level, a longer lesson or a different topic."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="btn-ghost"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {filteredTracks.map((track) => {
            const pack = findPack(track.packId)
            const icon = pack?.icon ?? subjectEmoji(track.subject)
            const progressRatio =
              track.totalLessons > 0 ? track.completedLessons / track.totalLessons : 0
            const progressPct = Math.round(progressRatio * 100)
            const visibleLessons = track.units.flatMap((unit) => unit.lessons)
            const partial = visibleLessons.length !== track.totalLessons
            const totalMinutes = track.units.reduce(
              (sum, unit) =>
                sum + unit.lessons.reduce((uSum, lesson) => uSum + lesson.estimatedMinutes, 0),
              0,
            )

            const isAutoExpanded =
              focusedTrackParam === track.id ||
              focusedTrackParam === track.packId ||
              focusedTrackParam === track.slug ||
              search.trim().length > 0 ||
              (track.completedLessons > 0 && track.completedLessons < track.totalLessons) ||
              filteredTracks.length <= 2
            const isExpanded =
              expandedTracks.has(track.id) ||
              (isAutoExpanded && !expandedTracks.has(`closed:${track.id}`))

            const handleToggle = () => {
              if (expandedTracks.has(track.id)) {
                setExpandedTracks((prev) => {
                  const next = new Set(prev)
                  next.delete(track.id)
                  next.add(`closed:${track.id}`)
                  return next
                })
              } else if (isAutoExpanded && !expandedTracks.has(`closed:${track.id}`)) {
                setExpandedTracks((prev) => {
                  const next = new Set(prev)
                  next.add(`closed:${track.id}`)
                  return next
                })
              } else {
                setExpandedTracks((prev) => {
                  const next = new Set(prev)
                  next.delete(`closed:${track.id}`)
                  next.add(track.id)
                  return next
                })
              }
            }

            const prereqNames = track.prerequisiteTrackIds
              .map((pid) => trackLookup.get(pid)?.title ?? pid)
              .filter(Boolean)

            const nextLessonInTrack =
              visibleLessons.find((lesson) => !lesson.completed && lesson.unlocked) ??
              visibleLessons.find((lesson) => !lesson.completed) ??
              visibleLessons[0]

            return (
              <Card key={track.id} id={`track-${track.id}`} className="overflow-hidden p-5 sm:p-6">
                {/* Track Header */}
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 basis-full items-start gap-3.5 @3xl:flex-1">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-2xl dark:bg-white/10">
                        {icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Chip color="slate">{track.category}</Chip>
                          <Chip color="brand">{GRADE_BAND_LABELS[track.gradeBand]}</Chip>
                          <MasteryPill level={track.masteryLevel} />
                          {track.units.length > 0 && (
                            <span className="text-xs font-medium text-slate-400">
                              {visibleLessons.length} {partial ? 'matching ' : ''}lesson{visibleLessons.length === 1 ? '' : 's'} · ~{totalMinutes} min
                            </span>
                          )}
                        </div>
                        <h2 className="mt-1.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                          {track.title}
                        </h2>
                        {pack?.description && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                            {pack.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {nextLessonInTrack && (
                        <Link
                          to={`/student/lessons/${nextLessonInTrack.id}`}
                          className="btn-primary"
                        >
                          <Play size={14} />
                          {nextLessonInTrack.completed ? 'Review' : partial ? 'Start lesson' : track.completedLessons > 0 ? 'Continue' : 'Start track'}
                        </Link>
                      )}
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={handleToggle}
                        className="btn-ghost"
                      >
                        {isExpanded ? 'Hide lessons' : 'Show lessons'}
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* Soft-recommended prerequisite badges */}
                  {prereqNames.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300">
                        <Compass size={12} />
                        Recommended first: {prereqNames.join(', ')}
                      </span>
                      <span className="text-slate-400">
                        (Soft recommendation — self-learners can jump in anytime)
                      </span>
                    </div>
                  )}

                  {/* Progress bar + MIT/OER attribution */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-600 dark:text-slate-300">
                        {track.completedLessons} of {track.totalLessons} lessons completed in this track
                      </span>
                      <span className="font-mono text-brand-600 dark:text-brand-300">
                        {progressPct}%
                      </span>
                    </div>
                    <ProgressBar value={progressRatio} />
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {track.license} · {track.sourceAttribution}
                    </span>
                  </div>
                </div>

                {/* Unit & Lesson Breakdown */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-5 flex flex-col gap-4 border-t border-slate-200/80 pt-5 dark:border-white/10">
                        {track.units.map((unit) => {
                          const unitDone = unit.lessons.filter((l) => l.completed).length
                          return (
                            <div
                              key={unit.id}
                              className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.02]"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                                    {unit.title}
                                  </h3>
                                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    {unit.anchoringPhenomenon}
                                  </p>
                                </div>
                                <Chip color={unitDone === unit.lessons.length ? 'emerald' : 'slate'}>
                                  {unitDone}/{unit.lessons.length} {partial ? 'shown lessons ' : ''}done
                                </Chip>
                              </div>

                              <ul className="mt-3 flex flex-col gap-2">
                                {unit.lessons.map((lesson, lIdx) => {
                                  const visualBadge = VISUAL_BADGE_LABEL[lesson.visualKind]
                                  const assignmentTitle = requiredLessonTitles.get(lesson.id)
                                  const prereqTitles = lesson.prerequisiteLessonIds.map(
                                    (pid) => lessonTitleLookup.get(pid) ?? pid,
                                  )
                                  return (
                                    <li key={lesson.id}>
                                      <Link
                                        to={`/student/lessons/${lesson.id}`}
                                        className={cn(
                                          'group flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                                          lesson.completed
                                            ? 'border-emerald-500/25 bg-emerald-500/[0.04] hover:border-emerald-500/50'
                                            : 'border-slate-200 bg-white hover:border-brand-400 hover:bg-brand-500/[0.03] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/60',
                                        )}
                                      >
                                        <div className="flex min-w-0 basis-full items-start gap-3 md:flex-1">
                                          <span
                                            className={cn(
                                              'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                                              lesson.completed
                                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                                : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
                                            )}
                                          >
                                            {lesson.completed ? <Check size={14} /> : lIdx + 1}
                                          </span>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="font-display text-sm font-bold text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-300">
                                                {lesson.title}
                                              </span>
                                              <MasteryPill level={lesson.masteryLevel} />
                                              {visualBadge && (
                                                <Chip color="brand">
                                                  <Box size={11} /> {visualBadge}
                                                </Chip>
                                              )}
                                              {assignmentTitle && (
                                                <Chip color="rose">
                                                  <Lock size={11} /> Required for: {assignmentTitle}
                                                </Chip>
                                              )}
                                            </div>
                                            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                                              {lesson.summary}
                                            </p>
                                            {!lesson.unlocked && prereqTitles.length > 0 && (
                                              <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                                                Recommended first: {prereqTitles.join(', ')}
                                              </p>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                          <span className="inline-flex items-center gap-1">
                                            <Clock size={12} /> ~{lesson.estimatedMinutes}m
                                          </span>
                                          <span>{lesson.stepCount} steps</span>
                                          <span className="inline-flex items-center gap-1 font-bold text-brand-600 dark:text-brand-300">
                                            {lesson.completed
                                              ? 'Review'
                                              : lesson.masteryLevel !== 'unstarted'
                                                ? 'Resume'
                                                : 'Start'}
                                            <ArrowRight size={13} />
                                          </span>
                                        </div>
                                      </Link>
                                    </li>
                                  )
                                })}
                              </ul>
                            </div>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Lessons
