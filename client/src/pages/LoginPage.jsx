import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';

const schema = z.object({
  email: z.string().trim().email('Некорректный e-mail'),
  password: z.string().min(1, 'Введите пароль')
});

export default function LoginPage({ operator = false }) {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || (operator ? '/operator' : '/account');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, navigate, next]);

  const onSubmit = async (values) => {
    try {
      await login(values.email, values.password);
      navigate(next, { replace: true });
    } catch (error) {
      setError('root', { message: error.message });
    }
  };

  const fillDemo = (email, password) => {
    setValue('email', email);
    setValue('password', password);
  };

  return (
    <AuthShell
      standalone={operator}
      kicker={operator ? 'Кабинет оператора' : 'Личный кабинет'}
      title={operator ? 'Вход для оператора' : 'Ваше путешествие — под рукой'}
      subtitle={
        operator
          ? 'Доступ к рейсам, заказам, флоту и тарифам. Изменения фиксируются в журнале действий.'
          : 'Для бронирования нужен аккаунт. В нём будут ваши поездки, электронные ваучеры и все документы — без звонков и бумажных билетов.'
      }
      footer={
        operator ? (
          <>
            Вы пассажир? <Link to="/login">Войти в личный кабинет</Link>
          </>
        ) : (
          <>
            Нет учётной записи? <Link to="/register">Создать аккаунт</Link>
          </>
        )
      }
      aside={
        operator ? (
          <>
            <div className="auth-visual-top">
              <span>Кабинет оператора</span>
            </div>
            <div className="auth-visual-copy">
              <h2>Навигация 2027<br />Волга и Ока</h2>
              <p>
                Рейсы и расписание, заказы, теплоходы и каюты, маршруты, услуги и цены —
                в одном рабочем месте.
              </p>
            </div>
            <div className="auth-sample">
              <span className="kicker">Текущий сезон</span>
              <strong>Продажи открыты</strong>
              <p>5 рейсов в июне · 38 из 48 кают занято на ближайшем</p>
              <ul>
                <li><span className="dot-ok" /> Изменения сохраняются в журнале</li>
                <li><span className="dot-ok" /> Заказы и оплаты обновляются онлайн</li>
                <li><span className="dot-ok" /> Уведомления пассажирам по почте</li>
              </ul>
            </div>
            <Link to="/" className="auth-visual-link">
              Вернуться на сайт <span className="arrow">↗</span>
            </Link>
          </>
        ) : undefined
      }
    >
      <form className="form-stack" onSubmit={handleSubmit(onSubmit)}>
        <label className="field">
          <span>Электронная почта</span>
          <input
            type="email"
            autoComplete="email"
            placeholder="anna.smirnova@example.ru"
            {...register('email')}
          />
          {errors.email && <small className="field-error">{errors.email.message}</small>}
        </label>

        <label className="field">
          <span>Пароль</span>
          <span className="password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              {showPassword ? 'Скрыть' : 'Показать'}
            </button>
          </span>
          {errors.password && <small className="field-error">{errors.password.message}</small>}
        </label>

        <div className="auth-row">
          <label className="checkbox-line">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            <span>Запомнить меня</span>
          </label>
          <Link to="/forgot-password" className="auth-link">Забыли пароль?</Link>
        </div>

        {errors.root && <p className="form-error">{errors.root.message}</p>}

        <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
          {isSubmitting ? 'Входим…' : operator ? 'Войти в кабинет' : 'Войти и продолжить'}
          <span className="arrow">→</span>
        </button>

        <p className="auth-note">
          Восстановление доступа: нажмите «Забыли пароль?» — отправим ссылку на указанную
          почту. Ссылка действует 30 минут.
        </p>
      </form>

      <div className="demo-box">
        <strong>Демо-доступ</strong>
        {operator ? (
          <button type="button" onClick={() => fillDemo('operator@river.ru', 'Operator123!')}>
            Оператор: operator@river.ru / Operator123!
          </button>
        ) : (
          <>
            <button type="button" onClick={() => fillDemo('passenger@example.com', 'Passenger123!')}>
              Пассажир: passenger@example.com / Passenger123!
            </button>
            <button type="button" onClick={() => fillDemo('operator@river.ru', 'Operator123!')}>
              Оператор: operator@river.ru / Operator123!
            </button>
          </>
        )}
      </div>
    </AuthShell>
  );
}
