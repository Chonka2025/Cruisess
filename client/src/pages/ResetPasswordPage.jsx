import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { api } from '../api/client.js';
import AuthShell from '../components/AuthShell.jsx';

const schema = z
  .object({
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

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      await api.post('/auth/reset-password', { token, password: values.password });
      setDone(true);
    } catch (error) {
      setError('root', { message: error.message });
    }
  };

  return (
    <AuthShell
      title="Новый пароль"
      subtitle="Придумайте пароль не короче 8 символов, с буквами и цифрами."
      footer={<Link to="/login">Перейти ко входу</Link>}
    >
      {!token ? (
        <div className="notice notice-error">
          <KeyRound size={22} />
          <div>
            <strong>Ссылка недействительна</strong>
            <p>Запросите восстановление пароля заново.</p>
            <Link to="/forgot-password" className="text-link">Запросить ссылку</Link>
          </div>
        </div>
      ) : done ? (
        <div className="notice notice-success">
          <KeyRound size={22} />
          <div>
            <strong>Пароль изменён</strong>
            <p>Теперь можно войти с новым паролем.</p>
            <Link to="/login" className="button button-primary button-sm">Войти</Link>
          </div>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit(onSubmit)}>
          <label className="field">
            <span>Новый пароль</span>
            <input type="password" autoComplete="new-password" {...register('password')} />
            {errors.password && <small className="field-error">{errors.password.message}</small>}
          </label>
          <label className="field">
            <span>Повторите пароль</span>
            <input type="password" autoComplete="new-password" {...register('confirm')} />
            {errors.confirm && <small className="field-error">{errors.confirm.message}</small>}
          </label>
          {errors.root && <p className="form-error">{errors.root.message}</p>}
          <button type="submit" className="button button-primary button-block" disabled={isSubmitting}>
            {isSubmitting ? 'Сохраняем…' : 'Сохранить пароль'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
