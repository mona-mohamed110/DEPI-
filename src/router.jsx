import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import ScrollToHash from './components/home/ScrollToHash.jsx';
import RequireRole from './components/shell/RequireRole.jsx';
import { AccountPage, ProfilePage } from './components/shell/AccountPages.jsx';
import SupportPage from './components/shell/SupportPage.jsx';

import Home from './pages/home/Home.jsx';
import LearnMore from './pages/home/LearnMore.jsx';
import ClinicLabSearch from './pages/home/ClinicLabSearch.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import Resubmit from './pages/auth/Resubmit.jsx';
import ForgotPassword from './pages/auth/ForgotPassword.jsx';

import PatientLayout from './pages/Patient/PatientLayout.jsx';
import PtDashboard from './pages/Patient/Dashboard.jsx';
import MedicalFile from './pages/Patient/MedicalFile.jsx';
import Prescriptions from './pages/Patient/Prescriptions.jsx';
import Results from './pages/Patient/Results.jsx';
import Medications from './pages/Patient/Medications.jsx';
import Emergency from './pages/Patient/Emergency.jsx';
import EmergencyCard from './pages/home/EmergencyCard.jsx';
import SymptomTriage from './pages/Patient/SymptomTriage.jsx';
import Booking from './pages/Patient/Booking.jsx';
import PtAppointments from './pages/Patient/Appointments.jsx';
import Permissions from './pages/Patient/Permissions.jsx';
import PtActivity from './pages/Patient/ActivityLog.jsx';
import PtProfile from './pages/Patient/Profile.jsx';

import DoctorLayout from './pages/Doctor/DoctorLayout.jsx';
import DrDashboard from './pages/Doctor/Dashboard.jsx';
import DrActivity from './pages/Doctor/ActivityLog.jsx';
import DrPatients from './pages/Doctor/Patients.jsx';
import PatientFile from './pages/Doctor/PatientFile.jsx';
import Exam from './pages/Doctor/Exam.jsx';
import Schedule from './pages/Doctor/Schedule.jsx';
import Team from './pages/Doctor/Team.jsx';
import Professional from './pages/Doctor/Professional.jsx';

import LabLayout from './pages/Lab/LabLayout.jsx';
import LabDashboard from './pages/Lab/LabDashboard.jsx';
import AddRequest from './pages/Lab/AddRequest.jsx';
import RequestDetails from './pages/Lab/RequestDetails.jsx';
import UploadResult from './pages/Lab/UploadResult.jsx';
import ResultsLog from './pages/Lab/ResultsLog.jsx';
import LabFiles from './pages/Lab/LabFiles.jsx';
import LabProfile from './pages/Lab/LabProfile.jsx';

import ReceptionLayout from './pages/reception/ReceptionLayout.jsx';
import RcDashboard from './pages/reception/Dashboard.jsx';
import RcAppointments from './pages/reception/Appointments.jsx';
import RcPatients from './pages/reception/Patients.jsx';
import RcRequests from './pages/reception/Requests.jsx';

import AdminLayout from './pages/Admin/AdminLayout.jsx';
import Monitoring from './pages/Admin/Monitoring.jsx';
import Licenses from './pages/Admin/Licenses.jsx';
import Accounts from './pages/Admin/Accounts.jsx';
import Messages from './pages/Admin/Messages.jsx';
import AdminIndex from './pages/Admin/AdminIndex.jsx';
import AdminUsers from './pages/Admin/AdminUsers.jsx';
import ActivityLog from './pages/Admin/ActivityLog.jsx';
import EmailDesign from './pages/Admin/EmailDesign.jsx';
import AdminReviews from './pages/Admin/Reviews.jsx';
import FeedbackPage from './components/shell/FeedbackPage.jsx';

const Root = () => (<><ScrollToHash /><Outlet /></>);
const guard = (role, el) => <RequireRole role={role}>{el}</RequireRole>;

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/learn-more', element: <LearnMore /> },
      { path: '/ClinicLabSearch', element: <ClinicLabSearch /> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/resubmit', element: <Resubmit /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/e/:token', element: <EmergencyCard /> },

      {
        path: '/patient', element: guard('patient', <PatientLayout />),
        children: [
          { index: true, element: <PtDashboard /> },
          { path: 'file', element: <MedicalFile /> },
          { path: 'prescriptions', element: <Prescriptions /> },
          { path: 'medications', element: <Medications /> },
          { path: 'emergency', element: <Emergency /> },
          { path: 'results', element: <Results /> },
          { path: 'triage', element: <SymptomTriage /> },
          { path: 'booking', element: <Booking /> },
          { path: 'appointments', element: <PtAppointments /> },
          { path: 'activity', element: <PtActivity /> },
          { path: 'permissions', element: <Permissions /> },
          { path: 'profile', element: <PtProfile /> },
          { path: 'feedback', element: <FeedbackPage /> },
          { path: 'support', element: <SupportPage /> },
          { path: 'account', element: <AccountPage /> },
        ],
      },
      {
        path: '/doctor', element: guard('doctor', <DoctorLayout />),
        children: [
          { index: true, element: <DrDashboard /> },
          { path: 'patients', element: <DrPatients /> },
          { path: 'patient-file', element: <PatientFile /> },
          { path: 'exam', element: <Exam /> },
          { path: 'activity', element: <DrActivity /> },
          { path: 'schedule', element: <Schedule /> },
          { path: 'team', element: <Team /> },
          { path: 'professional', element: <Professional /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'feedback', element: <FeedbackPage /> },
          { path: 'support', element: <SupportPage /> },
          { path: 'account', element: <AccountPage /> },
        ],
      },
      {
        path: '/lab', element: guard('lab', <LabLayout />),
        children: [
          { index: true, element: <LabDashboard /> },
          { path: 'add', element: <AddRequest /> },
          { path: 'details', element: <RequestDetails /> },
          { path: 'details/:id', element: <RequestDetails /> },
          { path: 'upload', element: <UploadResult /> },
          { path: 'upload/:id', element: <UploadResult /> },
          { path: 'files', element: <LabFiles /> },
          { path: 'results', element: <ResultsLog /> },
          { path: 'settings/profile', element: <LabProfile /> },
          { path: 'settings/personal', element: <ProfilePage /> },
          { path: 'settings/support', element: <SupportPage /> },
          { path: 'settings/feedback', element: <FeedbackPage /> },
          { path: 'settings/account', element: <AccountPage /> },
        ],
      },
      {
        path: '/reception', element: guard('reception', <ReceptionLayout />),
        children: [
          { index: true, element: <RcDashboard /> },
          { path: 'requests', element: <RcRequests /> },
          { path: 'appointments', element: <RcAppointments /> },
          { path: 'patients', element: <RcPatients /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'account', element: <AccountPage /> },
        ],
      },
      {
        path: '/admin', element: guard('admin', <AdminLayout />),
        children: [
          { index: true, element: <AdminIndex /> },
          { path: 'users', element: <AdminUsers /> },
          { path: 'activity', element: <ActivityLog /> },
          { path: 'email-design', element: <EmailDesign /> },
          { path: 'licenses', element: <Licenses /> },
          { path: 'accounts', element: <Accounts /> },
          { path: 'messages', element: <Messages /> },
          { path: 'reviews', element: <AdminReviews /> },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'account', element: <AccountPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
