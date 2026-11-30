import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import { auth } from '../firebase.ts';
import {
  translateFirebaseAuthError,
  upsertCustomerProfile,
} from '../services/firebaseStore.ts';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  initialMode?: 'login' | 'register';
  onSignInGoogle: () => Promise<{ user: User | null; error?: string }>;
  onSignOut: () => Promise<void>;
  onUserRefreshed: () => Promise<void>;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  user,
  initialMode = 'login',
  onSignInGoogle,
  onSignOut,
  onUserRefreshed,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Preencha seu e-mail e senha.');
      return;
    }
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!name.trim() || !phone.trim() || !email.trim()) {
      setErrorMsg('Preencha nome, WhatsApp e e-mail.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As senhas digitadas não coincidem.');
      return;
    }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      try {
        localStorage.setItem(
          'linda_lajes_pending_profile',
          JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
          })
        );
      } catch {
        // ignore
      }
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // ignore verification email rate limit
      }
      setSuccessMsg(
        'Cadastro criado! Enviamos um link de confirmação para o seu e-mail.'
      );
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!email.trim()) {
      setErrorMsg('Digite seu e-mail acima para receber o link de redefinição de senha.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSuccessMsg('Enviamos um link para redefinir sua senha no e-mail informado.');
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await onSignInGoogle();
      if (res.user) {
        onClose();
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await sendEmailVerification(user);
      setSuccessMsg('Novo e-mail de confirmação enviado! Confira sua caixa de entrada e spam.');
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!user) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await user.reload();
      await onUserRefreshed();
      if (auth.currentUser?.emailVerified) {
        try {
          const raw = localStorage.getItem('linda_lajes_pending_profile');
          if (raw) {
            const p = JSON.parse(raw) as { name?: string; phone?: string; email?: string };
            await upsertCustomerProfile({
              uid: auth.currentUser.uid,
              name: p.name || auth.currentUser.displayName || 'Cliente',
              phone: p.phone || '',
              email: auth.currentUser.email || p.email || '',
            });
            localStorage.removeItem('linda_lajes_pending_profile');
          }
        } catch {
          // ignore
        }
        setSuccessMsg('E-mail confirmado com sucesso!');
        setTimeout(() => onClose(), 800);
      } else {
        setErrorMsg('Seu e-mail ainda não aparece como confirmado. Clique no link enviado para sua caixa de entrada.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Conta do Cliente"
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 max-w-md w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-950 text-white">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-yellow-400" />
            <h2 className="text-base font-bold">
              {user ? 'Minha Conta' : mode === 'login' ? 'Entrar na Conta' : 'Fazer Cadastro'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de acesso"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3.5 py-2.5 rounded-xl flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {user ? (
            <div className="space-y-4">
              <div className="border border-zinc-200 rounded-xl p-4 bg-zinc-50 space-y-1">
                <div className="text-xs text-zinc-500">Conectado como</div>
                <div className="text-sm font-bold text-zinc-900">
                  {user.displayName || 'Cliente Linda Lajes'}
                </div>
                <div className="text-xs font-mono text-zinc-700">{user.email}</div>
                <div className="pt-1">
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>E-mail verificado</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>Aguardando confirmação do e-mail</span>
                    </span>
                  )}
                </div>
              </div>

              {!user.emailVerified && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3 text-xs text-amber-950">
                  <p className="leading-relaxed">
                    Para liberar o envio e acompanhamento de pedidos salvos no Firebase, abra seu e-mail (<strong>{user.email}</strong>) e clique no link de verificação enviado.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleCheckVerified()}
                      className="w-full py-2.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Já confirmei meu e-mail (Atualizar)</span>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleResendVerification()}
                      className="w-full py-2 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                    >
                      Reenviar e-mail de confirmação
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full py-2.5 px-4 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da Conta</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-red-600 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Já Tenho Cadastro
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-red-600 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  Fazer Cadastro
                </button>
              </div>

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      E-mail
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Senha
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Sua senha"
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{loading ? 'Entrando...' : 'Entrar'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Maria Souza"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(21) 99999-9999"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      E-mail *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Senha (mín. 6) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Confirmar *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{loading ? 'Criando Cadastro...' : 'Criar Cadastro'}</span>
                  </button>
                </form>
              )}

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-zinc-200" />
                <span className="px-3 text-[11px] font-semibold text-zinc-400">ou</span>
                <div className="flex-1 border-t border-zinc-200" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleClick()}
                className="w-full py-2.5 px-4 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-red-600" />
                <span>Entrar com Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
