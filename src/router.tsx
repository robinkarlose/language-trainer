import { createHashRouter } from 'react-router'
import Layout from './components/Layout.tsx'
import GrammarRoute from './pages/grammar/GrammarRoute.tsx'
import CreditsPage from './pages/CreditsPage.tsx'
import GeneralPage from './pages/GeneralPage.tsx'
import HomePage from './pages/HomePage.tsx'
import LevelsPage from './pages/LevelsPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import QuizPage from './pages/QuizPage.tsx'
import ReviewPage from './pages/ReviewPage.tsx'
import RouteErrorPage from './pages/RouteErrorPage.tsx'
import SectionPage from './pages/SectionPage.tsx'
import SettingsPage from './pages/SettingsPage.tsx'
import StudyPage from './pages/StudyPage.tsx'

/*
  Hash-based URLs (for example /#/levels/b1) work on any static host,
  such as GitHub Pages, Netlify or Vercel, with no server rewrite rules.
*/
export const router = createHashRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'general', element: <GeneralPage /> },
      { path: 'general/:sectionNumber', element: <SectionPage kind="rank" /> },
      { path: 'levels', element: <LevelsPage /> },
      { path: 'levels/:level', element: <SectionPage kind="level" /> },
      { path: 'study', element: <StudyPage /> },
      { path: 'quiz', element: <QuizPage /> },
      { path: 'review', element: <ReviewPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'credits', element: <CreditsPage /> },
      { path: 'grammar/*', element: <GrammarRoute /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
