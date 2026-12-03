import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';

const schema = z.object({
  email: z.string().trim().email('Некорректный e-mail'),
  password: z.string().min(1, 'Введите пароль')
});

export default function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/account';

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
      title="Вход в систему"
      subtitle="Войдите, чтобы бронировать круизы и управлять заказами."
      footer={
        <>
          Нет учётной записи? <Link to="/register">Зарегистрироваться</Link>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit(onSubmit)}>
        <label className="field">
          <span>E-mail</span>
          <input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
          {errors.email && <small className="field-error">{errors.email.message}</small>}
        </label>

        <label className="field">
          <span>Пароль</span>
          <input type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
          {errors.password && <small className="field-error">{errors.password.message}</small>}
        </label>

        {errors.root && <p className="form-error">{errors.root.message}</p>}

        <button type="submit" className="button button-primary button-block" disabled={isSubmitting}>
          <LogIn size={18} /> {isSubmitting ? 'Входим…' : 'Войти'}
        </button>

        <Link to="/forgot-password" className="text-link small">Забыли пароль?</Link>
      </form>

      <div className="demo-box">
        <strong>Демо-доступ</strong>
        <button type="button" onClick={() => fillDemo('passenger@example.com', 'Passenger123!')}>
          Пассажир: passenger@example.com / Passenger123!
        </button>
        <button type="button" onClick={() => fillDemo('operator@river.ru', 'Operator123!')}>
          Оператор: operator@river.ru / Operator123!
        </button>
      </div>
    </AuthShell>
  );
}
