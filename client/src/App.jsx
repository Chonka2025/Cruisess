import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Loading } from './components/Ui.jsx';
import { useAuth } from './context/AuthContext.jsx';
import HomePage from './pages/HomePage.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import CruisePage from './pages/CruisePage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import CharterPage from './pages/CharterPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import OrderPage from './pages/OrderPage.jsx';
import OperatorPage from './pages/OperatorPage.jsx';
import HelpPage from './pages/HelpPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

function Protected({ children, operatorOnly = false }) {
  const { user, loading, isOperator } = useAuth();
  const location = useLocation();

  if (loading) return <Loading label="Проверяем сессию…" />;
  if (!user) {
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }
  if (operatorOnly && !isOperator) return <Navigate to="/account" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="cruises" element={<CatalogPage />} />
        <Route path="cruises/:id" element={<CruisePage />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="charter" element={<CharterPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route
          path="account"
          element={
            <Protected>
              <AccountPage />
            </Protected>
          }
        />
        <Route
          path="orders/:id"
          element={
            <Protected>
              <OrderPage />
            </Protected>
          }
        />
        <Route path="help" element={<HelpPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="operator-login" element={<LoginPage operator />} />
      <Route
        path="operator"
        element={
          <Protected operatorOnly>
            <OperatorPage />
          </Protected>
        }
      />
    </Routes>
  );
}
