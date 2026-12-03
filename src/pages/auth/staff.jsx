import { useState } from 'react';
import { Navigate,useLocation,useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { ArrowRight,LoaderCircle,Moon,Sun } from 'lucide-react';
import { send } from '../../services/api.js';
import { Field,useTheme } from '../../components/ui/index.jsx';
import { AuthShell,PasswordField } from '../../components/common/auth-shell.jsx';

export function StaffLogin({ user,store }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const from=useLocation().state?.from;
  const target=typeof from==='string'&&from.startsWith('/admin/')&&!from.startsWith('/admin/login')?from:'/admin';
  const { register,handleSubmit,formState } = useForm();
  const [error,setError] = useState('');
  const theme=useTheme();
  if (user && user.role !== 'Customer') return <Navigate to={target} replace/>;
  return <AuthShell store={store} staff tag="Staff workspace" title="Manage your store" description="Track products, stock, checkout and daily performance in one workspace."
    tools={<button type="button" className="icon-button" aria-label="Toggle dark mode" onClick={()=>theme.set(document.documentElement.classList.contains('dark')?'light':'dark')}><Sun className="sun-icon" size={19}/><Moon className="moon-icon" size={19}/></button>}>
    <h2 className="mb-2 text-3xl font-semibold tracking-tight">Staff sign in</h2>
    <p className="mb-6 text-sm text-muted">Use the account issued for your store role.</p>
    <form className="grid gap-4" onSubmit={handleSubmit(async values => {
      setError('');
      try {
        const user = await send('/auth/login',{ ...values,portal:'staff' });
        client.setQueryData(['session','staff'],user);
        navigate(target,{replace:true});
      } catch (error) { setError(error.message); }
    })}>
      <Field label="Email" type="email" required autoComplete="username" {...register('email')}/>
      <PasswordField label="Password" required autoComplete="current-password" {...register('password')}/>
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="primary" disabled={formState.isSubmitting}>{formState.isSubmitting && <LoaderCircle size={17} className="motion-safe:animate-spin"/>}Sign in <ArrowRight size={17}/></button>
      <details className="rounded-xl border border-line bg-soft p-3 text-sm text-muted"><summary className="cursor-pointer font-semibold text-ink">Setting up the first Owner?</summary><p className="mt-2">From the project folder in PowerShell, run <code className="block my-2 text-accent">npm.cmd run setup:admin</code> Use a separate email if you already shop with your customer account.</p></details>
    </form>
  </AuthShell>;
}
