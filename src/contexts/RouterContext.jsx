import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  useLocation,
} from 'react-router-dom'

import App from '@/App'
import APIKeys from '@/crewtak/APIKeys'
import AWS from '@/crewtak/AWS'
import AWSSettings from '@/crewtak/AWSSettings'
import CompletionLog from '@/crewtak/CompletionLog'
import Contacts from '@/crewtak/Contacts'
import FireExtinguishers from '@/crewtak/FireExtinguishers'
import IAFFUnion, { UnionDocs } from '@/crewtak/IAFFUnion'
import LiveMap from '@/crewtak/LiveMap'
import PassOnLog from '@/crewtak/PassOnLog'
import RegulatedGarbage from '@/crewtak/RegulatedGarbage'
import ResourceBlockPage from '@/crewtak/ResourceBlockPage'
import Resources from '@/crewtak/Resources'
import ResourceSettings from '@/crewtak/ResourceSettings'
import Schedule from '@/crewtak/Schedule'
import ShiftHistory from '@/crewtak/ShiftHistory'
import ShiftInfo from '@/crewtak/ShiftInfo'
import ShoppingList from '@/crewtak/ShoppingList'
import Training from '@/crewtak/Training'
import WallDisplay from '@/crewtak/WallDisplay'
import ChoreEdit from '@/views/ChoreEdit/ChoreEdit'
import Error from '@/views/Error'
import AccountSettings from '@/views/Settings/AccountSettings'
import AdvancedSettings from '@/views/Settings/AdvancedSettings'
import BridgeSettings from '@/views/Settings/BridgeSettings'
import ChildUserSettings from '@/views/Settings/ChildUserSettings'
import DeveloperSettings from '@/views/Settings/DeveloperSettings'
import SettingsOverview from '@/views/Settings/SettingsOverview'
import SettingsRoutes from '@/views/Settings/SettingsRoutes'
import ThemeSettings from '@/views/Settings/ThemeSettings'

import GlobalSearchPage from '../search/GlobalSearchPage'
import AuthenticationLoading from '../views/Authorization/Authenticating'
import ForgotPasswordView from '../views/Authorization/ForgotPasswordView'
import LoginSettings from '../views/Authorization/LoginSettings'
import LoginView from '../views/Authorization/LoginView'
import SignupView from '../views/Authorization/Signup'
import UpdatePasswordView from '../views/Authorization/UpdatePasswordView'
import ChoreView from '../views/ChoreEdit/ChoreView'
import ArchivedTasks from '../views/Chores/ArchivedTasks'
import MyChores from '../views/Chores/MyChores'
import NotFound from '../views/components/NotFound'
import FilterView from '../views/Filters/FilterView'
import ChoreHistory from '../views/History/ChoreHistory'
import DefaultViewRoute from '../views/Home/DefaultViewRoute'
import HomeView from '../views/Home/HomeView'
import LabelDetailView from '../views/Labels/LabelDetailView'
import LabelView from '../views/Labels/LabelView'
import Landing from '../views/Landing/Landing'
import GetStartedView from '../views/Onboarding/GetStartedView'
import HeardAboutView from '../views/Onboarding/HeardAboutView'
import OnboardingView from '../views/Onboarding/OnboardingView'
import WorkspaceReadyView from '../views/Onboarding/WorkspaceReadyView'
import PaymentCancelledView from '../views/Payments/PaymentFailView'
import PaymentSuccessView from '../views/Payments/PaymentSuccessView'
import PrivacyPolicyView from '../views/PrivacyPolicy/PrivacyPolicyView'
import ProjectView from '../views/Projects/ProjectView'
import APITokenSettings from '../views/Settings/APITokenSettings'
import CalendarSettings from '../views/Settings/CalendarSettings'
import HomeSectionsSettings from '../views/Settings/HomeSectionsSettings'
import LayoutSettings from '../views/Settings/LayoutSettings'
import LocalizationSettings from '../views/Settings/LocalizationSettings'
import MFASettings from '../views/Settings/MFASettings'
import NotificationSetting from '../views/Settings/NotificationSetting'
import PrivacyAnalyticsSettings from '../views/Settings/PrivacyAnalyticsSettings'
import ProfileSettings from '../views/Settings/ProfileSettings'
import StorageSettings from '../views/Settings/StorageSettings'
import TermsView from '../views/Terms/TermsView'
import TestView from '../views/TestView/Test'
import ThingsHistory from '../views/Things/ThingsHistory'
import ThingsView from '../views/Things/ThingsView'
import TimerDetails from '../views/Timer/TimerDetails'
import UserActivities from '../views/User/UserActivities'
import UserPoints from '../views/User/UserPoints'

// CrewTAK renamed /chores to /tasks. Old bookmarks, saved home-screen
// shortcuts and saved default views still point at /chores, so forward them
// (keeping the rest of the path and the query string).
const LegacyChoresRedirect = () => {
  const { hash, pathname, search } = useLocation()
  const to = pathname.replace(/^\/(my\/)?chores/, (_m, my) =>
    my ? '/my/tasks' : '/tasks',
  )
  return <Navigate to={`${to}${search}${hash}`} replace />
}

const Router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <Error />,
    children: [
      {
        path: '/',
        element: <DefaultViewRoute />,
      },
      {
        path: '/home',
        element: <HomeView />,
      },
      {
        path: '/settings',
        element: <SettingsRoutes />,
        children: [
          {
            index: true,
            element: <SettingsOverview />,
          },
          {
            path: 'profile',
            element: <ProfileSettings />,
          },
          {
            // CrewTAK: Crew Settings was merged into Crew Users.
            path: 'circle',
            element: <Navigate to='/settings/subaccounts' replace />,
          },
          {
            path: 'account',
            element: <AccountSettings />,
          },
          {
            path: 'subaccounts',
            element: <ChildUserSettings />,
          },
          {
            // CrewTAK: keys for outside services. Admins only.
            path: 'api-keys',
            element: <APIKeys />,
          },
          {
            path: 'notifications',
            element: <NotificationSetting />,
          },
          {
            path: 'mfa',
            element: <MFASettings />,
          },
          {
            path: 'apitokens',
            element: <APITokenSettings />,
          },
          {
            path: 'bridge',
            element: <BridgeSettings />,
          },
          {
            path: 'calendar',
            element: <CalendarSettings />,
          },
          {
            path: 'storage',
            element: <StorageSettings />,
          },
          {
            path: 'home-sections',
            element: <HomeSectionsSettings />,
          },
          {
            path: 'layout',
            element: <LayoutSettings />,
          },
          {
            path: 'theme',
            element: <ThemeSettings />,
          },
          {
            path: 'localization',
            element: <LocalizationSettings />,
          },
          {
            path: 'advanced',
            element: <AdvancedSettings />,
          },
          {
            path: 'privacy',
            element: <PrivacyAnalyticsSettings />,
          },
          {
            path: 'developer',
            element: <DeveloperSettings />,
          },
        ],
      },
      {
        path: '/tasks',
        element: <MyChores />,
      },
      {
        path: '/search',
        element: <GlobalSearchPage />,
      },
      {
        path: '/archived',
        element: <ArchivedTasks />,
      },
      {
        path: '/tasks/:choreId/edit',
        element: <ChoreEdit />,
      },
      {
        path: '/tasks/:choreId',
        element: <ChoreView />,
      },
      {
        path: '/tasks/create',
        element: <ChoreEdit />,
      },
      {
        path: '/tasks/:choreId/history',
        element: <ChoreHistory />,
      },
      {
        path: '/tasks/:choreId/timer',
        element: <TimerDetails />,
      },
      {
        path: '/my/tasks',
        element: <MyChores />,
      },
      {
        path: '/activities',
        element: <UserActivities />,
      },
      {
        path: '/points',
        element: <UserPoints />,
      },
      {
        path: '/login',
        element: <LoginView />,
      },
      {
        path: '/login/settings',
        element: <LoginSettings />,
      },
      {
        path: '/signup',
        element: <SignupView />,
      },
      {
        path: '/onboarding',
        element: <OnboardingView />,
      },
      {
        path: '/get-started',
        element: <GetStartedView />,
      },
      {
        path: '/ready',
        element: <WorkspaceReadyView />,
      },
      {
        path: '/circle-setup',
        element: <Navigate to='/ready' replace />,
      },
      {
        path: '/heard-about',
        element: <HeardAboutView />,
      },

      {
        path: '/auth/:provider',
        element: <AuthenticationLoading />,
      },
      {
        path: '/welcome',
        element: <Landing />,
      },
      {
        path: '/test',
        element: <TestView />,
      },
      {
        path: '/forgot-password',
        element: <ForgotPasswordView />,
      },
      {
        path: '/password/update',
        element: <UpdatePasswordView />,
      },
      {
        path: '/privacy',
        element: <PrivacyPolicyView />,
      },
      {
        path: '/terms',
        element: <TermsView />,
      },
      {
        path: 'payments/success',
        element: <PaymentSuccessView />,
      },
      {
        path: 'payments/cancel',
        element: <PaymentCancelledView />,
      },
      {
        path: 'things',
        element: <ThingsView />,
      },
      {
        path: 'things/:id',
        element: <ThingsHistory />,
      },
      {
        path: 'labels/',
        element: <LabelView />,
      },
      {
        path: 'labels/:labelId',
        element: <LabelDetailView />,
      },
      {
        path: 'rewards/',
        element: <Navigate to='/points?tab=rewards' replace />,
      },
      {
        path: 'projects/',
        element: <ProjectView />,
      },
      {
        path: 'filters/',
        element: <FilterView />,
      },
      // CrewTAK pages
      {
        path: '/log',
        element: <CompletionLog />,
      },
      {
        path: '/display',
        element: <WallDisplay />,
      },
      {
        path: '/shift',
        element: <ShiftInfo />,
      },
      {
        path: '/aws',
        element: <AWS />,
      },
      {
        // Admins only (the page says so to anyone else); opened from the
        // gear on the AWS page.
        path: '/aws/settings',
        element: <AWSSettings />,
      },
      {
        path: '/garbage',
        element: <RegulatedGarbage />,
      },
      {
        // Read-only record of finished shifts.
        path: '/history',
        element: <ShiftHistory />,
      },
      {
        path: '/training',
        element: <Training />,
      },
      {
        path: '/schedule',
        element: <Schedule />,
      },
      {
        path: '/map',
        element: <LiveMap />,
      },
      {
        path: '/extinguishers',
        element: <FireExtinguishers />,
      },
      {
        path: '/pass-on',
        element: <PassOnLog />,
      },
      {
        path: '/resources',
        element: <Resources />,
      },
      {
        path: '/resources/contacts',
        element: <Contacts />,
      },
      {
        path: '/resources/settings',
        element: <ResourceSettings />,
      },
      {
        // Union Docs moved to the IAFF Union module; keep old links working.
        path: '/resources/union',
        element: <Navigate to='/union/docs' replace />,
      },
      {
        // Document and Passwords & PINs blocks: /resources/policies,
        // /resources/crash-charts and any added in Module Settings.
        path: '/resources/:blockKey',
        element: <ResourceBlockPage />,
      },
      {
        // Union members only (the pages say so to anyone else).
        path: '/union',
        element: <IAFFUnion />,
      },
      {
        path: '/union/docs',
        element: <UnionDocs />,
      },
      {
        path: '/shopping',
        element: <ShoppingList />,
      },
      {
        path: '/chores/*',
        element: <LegacyChoresRedirect />,
      },
      {
        path: '/my/chores',
        element: <LegacyChoresRedirect />,
      },
      {
        path: '*',
        element: <NotFound />,
      },
    ],
  },
])

const RouterContext = ({ children }) => {
  return <RouterProvider router={Router} />
}

export default RouterContext
