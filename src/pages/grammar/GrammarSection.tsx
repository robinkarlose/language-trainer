/*
  Everything under /grammar, in one lazy-loaded chunk: the menu button and the pages.
*/
import { Suspense } from 'react'
import { Route, Routes } from 'react-router'
import GrammarMenu from '../../components/grammar/GrammarMenu.tsx'
import Loading from '../../components/Loading.tsx'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { useLanguage } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'
import DrillPage from './DrillPage.tsx'
import DrillsPage from './DrillsPage.tsx'
import ExerciseRoundPage from './ExerciseRoundPage.tsx'
import ExercisesPage from './ExercisesPage.tsx'
import GrammarHomePage from './GrammarHomePage.tsx'
import GroupPage from './GroupPage.tsx'
import GuidePage from './GuidePage.tsx'
import LessonPage from './LessonPage.tsx'
import PracticePage from './PracticePage.tsx'
import TensePage from './TensePage.tsx'
import TopicPage from './TopicPage.tsx'
import VerbPage from './VerbPage.tsx'
import VerbsPage from './VerbsPage.tsx'

export default function GrammarSection() {
  const language = useLanguage()
  if (!language.loadGrammar) return <NotFoundPage />
  return (
    <Suspense fallback={<Loading label="Loading the grammar…" />}>
      <GrammarPages />
    </Suspense>
  )
}

function GrammarPages() {
  const pack = useGrammar()
  return (
    <>
      <div className="mb-4">
        <GrammarMenu pack={pack} />
      </div>
      <Routes>
        <Route index element={<GrammarHomePage />} />
        <Route path="tenses/:slug" element={<TensePage />} />
        <Route path="groups/:number" element={<GroupPage />} />
        <Route path="verbs" element={<VerbsPage />} />
        <Route path="verbs/:verb" element={<VerbPage />} />
        <Route path="guides/:slug" element={<GuidePage />} />
        <Route path="topics/:topic" element={<TopicPage />} />
        <Route path="topics/:topic/:lesson" element={<LessonPage />} />
        <Route path="drills" element={<DrillsPage />} />
        <Route path="drills/:set" element={<DrillPage />} />
        <Route path="exercises" element={<ExercisesPage />} />
        <Route path="exercises/mixed" element={<ExerciseRoundPage mixed />} />
        <Route path="exercises/:topic/:kind" element={<ExerciseRoundPage />} />
        <Route path="exercises/:topic/:lesson/:kind" element={<ExerciseRoundPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
