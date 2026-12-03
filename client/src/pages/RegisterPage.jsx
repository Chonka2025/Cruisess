import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext.jsx';
import AuthShell from '../components/AuthShell.jsx';

const schema = z
  .object({
    fullName: z.string().trim().min(3, 'Укажите ФИО').max(120),
    email: z.string().trim().email('Некорректный e-mail'),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{7,30}$/, 'Некорректный телефон')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Минимум 8 символов')
      .regex(/[A-Za-zА-Яа-я]/, 'Добавьте хотя бы одну букву')
      .regex(/\d/, 'Добавьте хотя бы одну цифру'),
    confirm: z.string()
  })
  .refine((data) => data.password === data.confirm, {
    message: 'Пароли не совпадают',
    path: ['confirm']
  });

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      await registerUser({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password
      });
      navigate('/account', { replace: true });
    } catch (error) {
      setError('root', { message: error.message });
    }
  };

  return (
    <AuthShell
      kicker="Первое путешествие"
      title="Создать аккаунт"
      subtitle="Аккаунт нужен для бронирования. В нём сохранятся поездки, электронные ваучеры и документы."
      footer={
        <>
          Уже путешествовали с нами? <Link to="/login">Войти в аккаунт</Link>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit(onSubmit)}>
        <label className="field">
          <span>Фамилия, имя, отчество *</span>
          <input autoComplete="name" placeholder="Смирнова Анна Сергеевна" {...register('fullName')} />
          {errors.fullName && <small className="field-error">{errors.fullName.message}</small>}
        </label>

        <label className="field">
          <span>Электронная почта *</span>
          <input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
          {errors.email && <small className="field-error">{errors.email.message}</small>}
        </label>

        <label className="field">
          <span>Телефон <small className="muted">(необязательно)</small></span>
          <input autoComplete="tel" placeholder="+7 900 000-00-00" {...register('phone')} />
          {errors.phone && <small className="field-error">{errors.phone.message}</small>}
        </label>

        <div className="field-row">
          <label className="field">
            <span>Пароль *</span>
            <input type="password" autoComplete="new-password" {...register('password')} />
            {errors.password && <small className="field-error">{errors.password.message}</small>}
          </label>
          <label className="field">
            <span>Повторите пароль *</span>
            <input type="password" autoComplete="new-password" {...register('confirm')} />
            {errors.confirm && <small className="field-error">{errors.confirm.message}</small>}
          </label>
        </div>

        <p className="form-hint">
          Минимум 8 символов, хотя бы одна буква и одна цифра. Регистрируясь, вы соглашаетесь
          с политикой обработки персональных данных в соответствии с 152-ФЗ.
        </p>

        {errors.root && <p className="form-error">{errors.root.message}</p>}

        <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
          {isSubmitting ? 'Создаём…' : 'Создать аккаунт'}
          <span className="arrow">→</span>
        </button>
      </form>
    </AuthShell>
  );
}
