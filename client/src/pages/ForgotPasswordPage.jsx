import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MailQuestion } from 'lucide-react';
import { api } from '../api/client.js';
import AuthShell from '../components/AuthShell.jsx';

const schema = z.object({
  email: z.string().trim().email('Некорректный e-mail')
});

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      await api.post('/auth/forgot-password', values);
      setSent(true);
    } catch (error) {
      setError('root', { message: error.message });
    }
  };

  return (
    <AuthShell
      title="Восстановление пароля"
      subtitle="Укажите e-mail, на который зарегистрирована учётная запись."
      footer={<Link to="/login">Вернуться ко входу</Link>}
    >
      {sent ? (
        <div className="notice notice-success">
          <MailQuestion size={22} />
          <div>
            <strong>Проверьте почту</strong>
            <p>
              Если учётная запись существует, мы отправили ссылку для сброса пароля.
              Ссылка действует один час.
            </p>
            <p className="muted small">
              В учебном проекте письма сохраняются в <code>server/var/mail/</code>.
            </p>
          </div>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit(onSubmit)}>
          <label className="field">
            <span>E-mail</span>
            <input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && <small className="field-error">{errors.email.message}</small>}
          </label>
          {errors.root && <p className="form-error">{errors.root.message}</p>}
          <button type="submit" className="button button-primary button-block" disabled={isSubmitting}>
            {isSubmitting ? 'Отправляем…' : 'Отправить ссылку'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
