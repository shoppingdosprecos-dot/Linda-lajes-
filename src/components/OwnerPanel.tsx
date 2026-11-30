import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  Check,
  Edit3,
  FolderPlus,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  Music2,
  Package,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase.ts';
import {
  compressImageToDataUrl,
  createProductInFirestore,
  deleteProductInFirestore,
  saveCategoriesToFirestore,
  saveStoreSettingsToFirestore,
  subscribeAllOrdersForAdmin,
  translateFirebaseAuthError,
  updateOrderStatusInFirestore,
  updateProductInFirestore,
} from '../services/firebaseStore.ts';
import type {
  Category,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  VisualKind,
} from '../types.ts';
import { formatDateTime } from '../utils/format.ts';

interface OwnerPanelProps {
  open: boolean;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  user: User | null;
  isAdmin: boolean;
  onSignInGoogle: () => Promise<{ user: User | null; error?: string }>;
  onSignOut: () => Promise<void>;
  onUserRefreshed: () => Promise<void>;
  onClose: () => void;
}

const VISUAL_KINDS: { value: VisualKind; label: string }[] = [
  { value: 'laje', label: 'Laje Pré-Montada' },
  { value: 'tinta', label: 'Lata de Tinta' },
  { value: 'jet', label: 'Jet / Tinta Spray' },
  { value: 'cimento', label: 'Saco de Cimento' },
  { value: 'barril_argamassa', label: 'Barril de Argamassa' },
  { value: 'saco_argamassa', label: 'Saco de Argamassa' },
  { value: 'pedra', label: 'Metro de Pedra' },
  { value: 'areia', label: 'Metro de Areia' },
  { value: 'assento', label: 'Assento Sanitário' },
  { value: 'maquita', label: 'Maquita / Serra' },
  { value: 'alicate', label: 'Alicate' },
  { value: 'chave_fenda', label: 'Chave de Fenda' },
  { value: 'ferramenta', label: 'Outra Ferramenta' },
  { value: 'lixa_parede', label: 'Lixa de Parede' },
  { value: 'lixa_ferro', label: 'Lixa de Ferro' },
];

const GALLERY_PHOTOS = [
  { label: 'Capa Principal — Várias Lajes + LINDA LAJES', url: '/src/assets/images/capa_varias_lajes_1796053061485.jpg' },
  { label: 'Capa Fachada — Loja de Material Linda Lajes', url: '/src/assets/images/capa_linda_lajes_1796052888471.jpg' },
  { label: 'Lajes Pré-Montadas EPS (Pátio)', url: '/src/assets/images/hero_lajes_premontada_1796044393018.jpg' },
  { label: 'Laje Cerâmica H12 e Vigotas', url: '/src/assets/images/prod_laje_ceramica_h12_1796045631737.jpg' },
  { label: 'Latas de Tinta Várias Marcas', url: '/src/assets/images/prod_tintas_marcas_1796044393028.jpg' },
  { label: 'Jets de Tinta Spray', url: '/src/assets/images/prod_jet_spray_cans_1796045628979.jpg' },
  { label: 'Cimento 50kg e Barril de Argamassa', url: '/src/assets/images/prod_cimento_argamassa_1796044393152.jpg' },
  { label: 'Sacos de Argamassa AC-I e AC-III', url: '/src/assets/images/prod_saco_argamassa_trowel_1796045628022.jpg' },
  { label: 'Areia e Pedra (Agregados)', url: '/src/assets/images/prod_areia_pedra_1796044395569.jpg' },
  { label: 'Serra Mármore Maquita', url: '/src/assets/images/prod_ferramentas_maquita_1796044394898.jpg' },
  { label: 'Alicates e Chaves de Fenda', url: '/src/assets/images/prod_alicate_chaves_kit_1796045629373.jpg' },
  { label: 'Furadeira, Trena e Nível', url: '/src/assets/images/prod_furadeira_trena_nivel_1796045630350.jpg' },
  { label: 'Folhas de Lixa Parede e Ferro', url: '/src/assets/images/prod_lixas_parede_ferro_1796045630077.jpg' },
  { label: 'Assento de Vaso Sanitário', url: '/src/assets/images/prod_assento_sanitario_1796044395820.jpg' },
  { label: 'Usar Ilustração Técnica SVG', url: '' },
];

export const OwnerPanel: React.FC<OwnerPanelProps> = ({
  open,
  settings,
  categories,
  products,
  user,
  isAdmin,
  onSignInGoogle,
  onSignOut,
  onUserRefreshed,
  onClose,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'create'>('login');
  const [adminEmail, setAdminEmail] = useState(BOOTSTRAPPED_ADMIN_EMAIL);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authSuccess, setAuthSuccess] = useState('');
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<'produtos' | 'pedidos' | 'categorias' | 'loja'>(
    'produtos'
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [prodForm, setProdForm] = useState<{
    name: string;
    categoryId: string;
    brand: string;
    price: string;
    unit: string;
    stock: string;
    description: string;
    specs: string;
    variantsText: string;
    imageUrl: string;
    visualKind: VisualKind;
    featured: boolean;
    active: boolean;
  }>({
    name: '',
    categoryId: categories[0]?.id || 'lajes',
    brand: '',
    price: '',
    unit: 'Unidade',
    stock: '50',
    description: '',
    specs: '',
    variantsText: 'Padrão',
    imageUrl: '',
    visualKind: 'ferramenta',
    featured: false,
    active: true,
  });

  // Categories editor state
  const [catList, setCatList] = useState<Category[]>(categories);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Store settings editor state
  const [storeForm, setStoreForm] = useState({
    ...settings,
  });

  useEffect(() => {
    setCatList(categories);
  }, [categories]);

  useEffect(() => {
    setStoreForm({ ...settings });
  }, [settings]);

  useEffect(() => {
    if (!open || !isAdmin) {
      setOrders([]);
      return;
    }
    const unsub = subscribeAllOrdersForAdmin((list) => {
      setOrders(list);
    });
    return () => unsub();
  }, [open, isAdmin]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      const res = await onSignInGoogle();
      if (!res.user && res.error) {
        setAuthError(res.error);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (!adminEmail.trim() || !adminPassword) {
      setAuthError('Preencha o e-mail e a senha do ADM.');
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, adminEmail.trim(), adminPassword);
      setAdminPassword('');
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateAdminCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (!adminEmail.trim()) {
      setAuthError('Informe o e-mail do administrador.');
      return;
    }
    if (adminPassword.length < 6) {
      setAuthError('A senha do ADM deve ter no mínimo 6 caracteres.');
      return;
    }
    if (adminPassword !== adminConfirmPassword) {
      setAuthError('As senhas digitadas não coincidem.');
      return;
    }
    setAuthLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        adminEmail.trim(),
        adminPassword
      );
      await updateProfile(cred.user, { displayName: 'Administrador Linda Lajes' });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // ignore rate limit
      }
      setAdminPassword('');
      setAdminConfirmPassword('');
      setAuthSuccess(
        `Login e senha do ADM criados para ${adminEmail.trim()}! Enviamos um link de confirmação no seu e-mail.`
      );
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    setAuthError('');
    setAuthSuccess('');
    if (!adminEmail.trim()) {
      setAuthError('Informe o e-mail do ADM acima para receber o link de senha.');
      return;
    }
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, adminEmail.trim());
      setAuthSuccess(
        `Enviamos um link para criar ou redefinir sua senha no e-mail ${adminEmail.trim()}.`
      );
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminVerifyRefresh = async () => {
    if (!user) return;
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      await user.reload();
      await onUserRefreshed();
      if (!auth.currentUser?.emailVerified) {
        setAuthError('Confirmação ainda pendente. Clique no link enviado ao seu e-mail.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendAdminVerification = async () => {
    if (!user) return;
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      await sendEmailVerification(user);
      setAuthSuccess('Link de confirmação reenviado! Confira sua caixa de entrada e spam.');
    } catch (err) {
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleImageUpload = async (
    file: File,
    onUrl: (url: string) => void
  ) => {
    setSaving(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > 390000) {
        showToast('A imagem ficou muito grande. Tente uma foto menor.');
        return;
      }
      onUrl(compressed);
      showToast('Foto preparada! Clique em Salvar para gravar no Firebase.');
    } catch {
      showToast('Erro ao processar imagem selecionada.');
    } finally {
      setSaving(false);
    }
  };

  const handleAudioInfo = () => {
    showToast(
      'Para trocar a música no Firebase, informe um link MP3 HTTPS ou mantenha o hino oficial da loja.'
    );
  };

  const openNewProductForm = () => {
    setEditingProduct(null);
    setIsCreatingProduct(true);
    setProdForm({
      name: '',
      categoryId: categories[0]?.id || 'lajes',
      brand: 'Linda Lajes',
      price: '0',
      unit: 'Unidade',
      stock: '50',
      description: '',
      specs: '',
      variantsText: 'Padrão',
      imageUrl: '',
      visualKind: 'ferramenta',
      featured: false,
      active: true,
    });
  };

  const openEditProductForm = (p: Product) => {
    setIsCreatingProduct(false);
    setEditingProduct(p);
    setProdForm({
      name: p.name,
      categoryId: p.categoryId,
      brand: p.brand,
      price: String(p.price),
      unit: p.unit,
      stock: String(p.stock),
      description: p.description,
      specs: p.specs,
      variantsText: p.variants.join(', '),
      imageUrl: p.imageUrl,
      visualKind: p.visualKind,
      featured: p.featured,
      active: p.active,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload: Omit<Product, 'id'> = {
      name: prodForm.name,
      categoryId: prodForm.categoryId,
      brand: prodForm.brand,
      price: 0,
      unit: prodForm.unit,
      stock: Number(prodForm.stock),
      description: prodForm.description,
      specs: prodForm.specs,
      variants: prodForm.variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
      imageUrl: prodForm.imageUrl,
      visualKind: prodForm.visualKind,
      featured: prodForm.featured,
      active: prodForm.active,
    };

    try {
      if (editingProduct) {
        await updateProductInFirestore(editingProduct.id, payload);
        showToast('Produto atualizado no Firebase!');
      } else {
        await createProductInFirestore(payload);
        showToast('Novo produto cadastrado no Firebase!');
      }
      setEditingProduct(null);
      setIsCreatingProduct(false);
    } catch {
      showToast('Erro ao salvar produto no Firebase.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setSaving(true);
    try {
      await deleteProductInFirestore(id);
      showToast('Produto removido do catálogo.');
    } catch {
      showToast('Erro ao remover produto.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategories = async () => {
    setSaving(true);
    try {
      await saveCategoriesToFirestore(
        catList,
        categories.map((c) => c.id)
      );
      showToast('Categorias atualizadas no Firebase!');
    } catch {
      showToast('Erro ao salvar categorias.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    updates: { status?: OrderStatus; paymentStatus?: 'aguardando' | 'pago' }
  ) => {
    try {
      await updateOrderStatusInFirestore(orderId, updates);
      showToast('Pedido atualizado no Firebase!');
    } catch {
      showToast('Erro ao atualizar pedido.');
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettingsToFirestore(storeForm);
      showToast('Configurações da loja e música salvos no Firebase!');
    } catch {
      showToast('Erro ao salvar configurações no Firebase.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 backdrop-blur-xs p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Painel do Dono"
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-zinc-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-yellow-400 text-zinc-950 flex items-center justify-center font-bold">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">
                Painel Administrativo do Dono
              </h2>
              <p className="text-xs text-zinc-400">
                Edite produtos, fotos, categorias, pedidos, PGT e música gospel
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel do dono"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {notice && (
          <div className="bg-emerald-600 text-white text-xs font-bold px-6 py-2 flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}

        {!user || !isAdmin ? (
          <div className="p-6 sm:p-10 max-w-md mx-auto w-full my-auto space-y-4 overflow-y-auto">
            <div className="text-center space-y-1.5">
              <h3 className="text-xl font-bold text-zinc-900">
                Acesso Administrativo (ADM)
              </h3>
              <p className="text-xs text-zinc-600">
                Entre com seu login e senha do ADM ou crie suas credenciais de acesso abaixo.
              </p>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                {authSuccess}
              </div>
            )}

            {user ? (
              <div className="space-y-3">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 space-y-2">
                  <p className="font-bold">Conectado como: {user.email}</p>
                  {!user.emailVerified ? (
                    <>
                      <p>
                        Sua conta foi criada, mas falta confirmar o e-mail para liberar a edição no Firebase. Abra sua caixa de entrada e clique no link enviado.
                      </p>
                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => void handleAdminVerifyRefresh()}
                          className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Já confirmei meu e-mail (Liberar Painel)</span>
                        </button>
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => void handleResendAdminVerification()}
                          className="w-full py-2 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                        >
                          <MailCheck className="w-3.5 h-3.5 inline mr-1" />
                          Reenviar link de confirmação
                        </button>
                      </div>
                    </>
                  ) : (
                    <p>
                      Esta conta não possui permissão de ADM. Entre com o e-mail proprietário ({BOOTSTRAPPED_ADMIN_EMAIL}).
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="w-full py-2.5 rounded-xl border border-zinc-300 text-zinc-700 text-xs font-bold flex items-center justify-center gap-2 hover:bg-zinc-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair / Entrar com Outro Login</span>
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-white text-red-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Entrar como ADM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('create');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      authMode === 'create'
                        ? 'bg-white text-red-600 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Criar Login e Senha
                  </button>
                </div>

                {authMode === 'login' ? (
                  <form onSubmit={handleAdminPasswordLogin} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Login do ADM (E-mail)
                      </label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Senha do ADM
                      </label>
                      <input
                        type="password"
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Digite sua senha"
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleAdminPasswordReset()}
                        className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                      >
                        Esqueci / Definir senha por e-mail
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{authLoading ? 'Entrando...' : 'Entrar no Painel do Dono'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCreateAdminCredentials} className="space-y-3">
                    <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-[11px] text-zinc-600 leading-relaxed">
                      Crie seu login e senha do ADM. Utilize o e-mail autorizado da loja (<strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong>) para liberar todas as edições no Firebase.
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        E-mail do ADM *
                      </label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Criar Senha (mín. 6) *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Confirmar Senha *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={adminConfirmPassword}
                          onChange={(e) => setAdminConfirmPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{authLoading ? 'Criando ADM...' : 'Criar Login e Senha do ADM'}</span>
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
                  disabled={authLoading}
                  onClick={() => void handleGoogleLogin()}
                  className="w-full py-2.5 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-red-600" />
                  <span>Entrar com Google</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="px-6 py-2.5 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2 overflow-x-auto">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('produtos')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'produtos'
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  <Package className="w-4 h-4" />
                  <span>Produtos ({products.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pedidos')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'pedidos'
                      ? 'bg-red-600 text-white'
                      : 'text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Pedidos e PGT ({orders.length})</span>
                </button>
              <button
                type="button"
                onClick={() => setActiveTab('categorias')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'categorias'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                <FolderPlus className="w-4 h-4" />
                <span>Categorias ({categories.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('loja')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'loja'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Capa, PGT e Música Gospel</span>
              </button>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 hover:bg-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'produtos' && (
                <div className="space-y-5">
                  {(isCreatingProduct || editingProduct) ? (
                    <form
                      onSubmit={handleSaveProduct}
                      className="border border-zinc-200 rounded-xl p-5 bg-zinc-50 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-zinc-900">
                          {editingProduct ? `Editando: ${editingProduct.name}` : 'Cadastrar Novo Produto'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(null);
                            setIsCreatingProduct(false);
                          }}
                          className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Nome do Produto *
                          </label>
                          <input
                            type="text"
                            required
                            value={prodForm.name}
                            onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Categoria
                          </label>
                          <select
                            value={prodForm.categoryId}
                            onChange={(e) =>
                              setProdForm({ ...prodForm, categoryId: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Marca
                          </label>
                          <input
                            type="text"
                            value={prodForm.brand}
                            onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Unidade (ex: m², m³, Lata 18L, Saco 50kg)
                          </label>
                          <input
                            type="text"
                            value={prodForm.unit}
                            onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Estoque
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={prodForm.stock}
                            onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Ícone / Ilustração de Apoio
                          </label>
                          <select
                            value={prodForm.visualKind}
                            onChange={(e) =>
                              setProdForm({
                                ...prodForm,
                                visualKind: e.target.value as VisualKind,
                              })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          >
                            {VISUAL_KINDS.map((vk) => (
                              <option key={vk.value} value={vk.value}>
                                {vk.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Opções / Cores (separadas por vírgula)
                          </label>
                          <input
                            type="text"
                            value={prodForm.variantsText}
                            onChange={(e) =>
                              setProdForm({ ...prodForm, variantsText: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Foto do Produto (Escolher da Galeria ou Enviar Foto)
                          </label>
                          <div className="flex gap-2">
                            <select
                              value={prodForm.imageUrl}
                              onChange={(e) =>
                                setProdForm({ ...prodForm, imageUrl: e.target.value })
                              }
                              className="flex-1 px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                            >
                              {GALLERY_PHOTOS.map((gp) => (
                                <option key={gp.label} value={gp.url}>
                                  {gp.label}
                                </option>
                              ))}
                              {prodForm.imageUrl &&
                                !GALLERY_PHOTOS.some((g) => g.url === prodForm.imageUrl) && (
                                  <option value={prodForm.imageUrl}>
                                    Foto personalizada ({prodForm.imageUrl})
                                  </option>
                                )}
                            </select>
                            <label className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Subir Foto</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  void handleImageUpload(f, (url) =>
                                    setProdForm((prev) => ({ ...prev, imageUrl: url }))
                                  );
                                }
                              }}
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-700 mb-1">
                            Especificações Técnicas
                          </label>
                          <input
                            type="text"
                            value={prodForm.specs}
                            onChange={(e) => setProdForm({ ...prodForm, specs: e.target.value })}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Descrição
                        </label>
                        <textarea
                          rows={2}
                          value={prodForm.description}
                          onChange={(e) =>
                            setProdForm({ ...prodForm, description: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex items-center gap-5 text-xs font-semibold text-zinc-700">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={prodForm.featured}
                              onChange={(e) =>
                                setProdForm({ ...prodForm, featured: e.target.checked })
                              }
                              className="accent-red-600"
                            />
                            <span>Destacar na loja</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={prodForm.active}
                              onChange={(e) =>
                                setProdForm({ ...prodForm, active: e.target.checked })
                              }
                              className="accent-red-600"
                            />
                            <span>Produto ativo no catálogo</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={saving}
                          className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>{saving ? 'Salvando...' : 'Salvar Produto'}</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-zinc-600">
                          Clique em <strong>Editar</strong> para alterar nome, unidade, foto ou estoque rapidamente.
                        </p>
                        <button
                          type="button"
                          onClick={openNewProductForm}
                          className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Novo Produto</span>
                        </button>
                      </div>

                      <div className="border border-zinc-200 rounded-xl overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                            <tr>
                              <th className="py-3 px-4 font-semibold">Produto</th>
                              <th className="py-3 px-4 font-semibold">Categoria</th>
                              <th className="py-3 px-4 font-semibold">Unidade</th>
                              <th className="py-3 px-4 font-semibold">Estoque</th>
                              <th className="py-3 px-4 font-semibold text-right">Ações</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {products.map((p) => {
                              const cat = categories.find((c) => c.id === p.categoryId);
                              return (
                                <tr key={p.id} className="hover:bg-zinc-50">
                                  <td className="py-3 px-4">
                                    <div className="font-bold text-zinc-900">{p.name}</div>
                                    <div className="text-zinc-500">
                                      {p.brand} · {p.active ? 'Ativo' : 'Oculto'}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-zinc-600">
                                    {cat?.name || p.categoryId}
                                  </td>
                                  <td className="py-3 px-4 font-medium text-zinc-800">
                                    {p.unit}
                                  </td>
                                  <td className="py-3 px-4 font-mono tabular-nums">
                                    {p.stock}
                                  </td>
                                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => openEditProductForm(p)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-300 text-zinc-700 hover:bg-zinc-100 font-semibold cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Editar</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteProduct(p.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 text-red-600 hover:bg-red-50 font-semibold cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'pedidos' && (
                <div className="space-y-4">
                  {orders.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-zinc-200 rounded-xl bg-zinc-50">
                      <p className="text-sm font-semibold text-zinc-800">
                        Nenhum pedido registrado ainda.
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        Quando um cliente finalizar uma compra no carrinho, ela aparecerá aqui imediatamente.
                      </p>
                    </div>
                  ) : (
                    orders.map((order) => (
                      <div
                        key={order.id}
                        className="border border-zinc-200 rounded-xl p-4 bg-white space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <span className="font-mono text-sm font-bold text-zinc-900">
                              #{order.code}
                            </span>
                            <span className="text-xs text-zinc-500 ml-2">
                              {formatDateTime(order.createdAt)}
                            </span>
                            <div className="text-xs text-zinc-700 mt-0.5">
                              <strong>{order.customerName}</strong> · {order.customerPhone} ·{' '}
                              {order.deliveryType === 'retirada'
                                ? 'Retirada na Loja'
                                : `${order.address} (${order.neighborhood})`}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={order.paymentStatus}
                              onChange={(e) =>
                                void handleUpdateOrder(order.id, {
                                  paymentStatus: e.target.value as 'aguardando' | 'pago',
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold border border-zinc-300 rounded-lg bg-white"
                            >
                              <option value="aguardando">PGT: Aguardando</option>
                              <option value="pago">PGT: Pago</option>
                            </select>

                            <select
                              value={order.status}
                              onChange={(e) =>
                                void handleUpdateOrder(order.id, {
                                  status: e.target.value as OrderStatus,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold border border-zinc-300 rounded-lg bg-white"
                            >
                              <option value="pendente">Pendente</option>
                              <option value="confirmado">Confirmado</option>
                              <option value="separacao">Em Separação</option>
                              <option value="entrega">Saiu para Entrega</option>
                              <option value="concluido">Concluído</option>
                              <option value="cancelado">Cancelado</option>
                            </select>
                          </div>
                        </div>

                        <div className="bg-zinc-50 rounded-lg p-3 space-y-1 text-xs">
                          {order.items.map((it, i) => (
                            <div key={i} className="flex justify-between text-zinc-700">
                              <span>
                                {it.quantity}x {it.name} ({it.variant})
                              </span>
                              <span className="text-zinc-500">
                                {it.unit}
                              </span>
                            </div>
                          ))}
                          <div className="pt-1.5 border-t border-zinc-200 flex justify-between font-bold text-zinc-900">
                            <span>
                              Forma de PGT:{' '}
                              {order.paymentMethod === 'pix'
                                ? 'PIX'
                                : order.paymentMethod === 'cartao'
                                  ? `Cartão (${order.installments || 1}x)`
                                  : 'Dinheiro na Entrega'}
                            </span>
                            <span className="text-zinc-600">
                              {order.items.reduce((acc, it) => acc + it.quantity, 0)} unid.
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'categorias' && (
                <div className="space-y-4 max-w-2xl">
                  <div className="space-y-2">
                    {catList.map((cat, idx) => (
                      <div
                        key={cat.id}
                        className="border border-zinc-200 rounded-xl p-3 bg-white flex flex-col sm:flex-row gap-2 items-start sm:items-center"
                      >
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => {
                            const next = [...catList];
                            next[idx] = { ...cat, name: e.target.value };
                            setCatList(next);
                          }}
                          className="flex-1 px-3 py-1.5 text-sm font-semibold border border-zinc-300 rounded-lg w-full"
                        />
                        <input
                          type="text"
                          value={cat.description}
                          onChange={(e) => {
                            const next = [...catList];
                            next[idx] = { ...cat, description: e.target.value };
                            setCatList(next);
                          }}
                          placeholder="Descrição curta"
                          className="flex-1 px-3 py-1.5 text-xs border border-zinc-300 rounded-lg w-full"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCatList(catList.filter((c) => c.id !== cat.id))
                          }
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          aria-label="Remover categoria"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="border border-dashed border-zinc-300 rounded-xl p-4 bg-zinc-50 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Nome da nova categoria"
                      className="flex-1 px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Descrição"
                      className="flex-1 px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCatName.trim()) return;
                        setCatList([
                          ...catList,
                          {
                            id: `cat-${Date.now()}`,
                            name: newCatName.trim(),
                            slug: newCatName.trim().toLowerCase(),
                            description: newCatDesc.trim(),
                          },
                        ]);
                        setNewCatName('');
                        setNewCatDesc('');
                      }}
                      className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveCategories}
                    className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Salvar Todas as Categorias</span>
                  </button>
                </div>
              )}

              {activeTab === 'loja' && (
                <form onSubmit={handleSaveStoreSettings} className="space-y-6 max-w-3xl">
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-2">
                      Identidade e Capa (Lajes Pré-Montadas)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Nome da Loja
                        </label>
                        <input
                          type="text"
                          value={storeForm.storeName}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, storeName: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Texto de Destaque da Capa
                        </label>
                        <input
                          type="text"
                          value={storeForm.heroBadge}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, heroBadge: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Título Principal da Capa
                        </label>
                        <input
                          type="text"
                          value={storeForm.heroTitle}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, heroTitle: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Subtítulo da Capa
                        </label>
                        <textarea
                          rows={2}
                          value={storeForm.heroSubtitle}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, heroSubtitle: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Foto da Capa (Lajes Pré-Montadas)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={storeForm.heroImageUrl}
                            onChange={(e) =>
                              setStoreForm({ ...storeForm, heroImageUrl: e.target.value })
                            }
                            className="flex-1 px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                          />
                          <label className="px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Trocar Foto da Capa</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  void handleImageUpload(f, (url) =>
                                    setStoreForm((prev) => ({ ...prev, heroImageUrl: url }))
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-2 flex items-center gap-2">
                      <Music2 className="w-4 h-4 text-red-600" />
                      <span>Música Gospel Cantando na Loja</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Título do Louvor
                        </label>
                        <input
                          type="text"
                          value={storeForm.gospelTrackTitle}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, gospelTrackTitle: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Cantor / Coral
                        </label>
                        <input
                          type="text"
                          value={storeForm.gospelTrackArtist}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, gospelTrackArtist: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Enviar MP3 / Áudio Gospel Cantado (Opcional — vazio usa o Coral Gospel integrado)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={storeForm.gospelCustomAudioUrl}
                            onChange={(e) =>
                              setStoreForm({
                                ...storeForm,
                                gospelCustomAudioUrl: e.target.value,
                              })
                            }
                            placeholder="URL do MP3 ou clique em Subir Música Gospel"
                            className="flex-1 px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={handleAudioInfo}
                            className="px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Info MP3</span>
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-6 text-xs font-semibold text-zinc-700">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={storeForm.gospelEnabled}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, gospelEnabled: e.target.checked })
                          }
                          className="accent-red-600"
                        />
                        <span>Exibir player de música gospel no site</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={storeForm.gospelAutoplayOnClick}
                          onChange={(e) =>
                            setStoreForm({
                              ...storeForm,
                              gospelAutoplayOnClick: e.target.checked,
                            })
                          }
                          className="accent-red-600"
                        />
                        <span>Iniciar louvor automaticamente ao cliente clicar no site</span>
                      </label>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-200 pb-2">
                      Contato, Entregas, PGT (PIX) e Segurança
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          WhatsApp (somente números com DDI, ex: 5521974464606)
                        </label>
                        <input
                          type="text"
                          value={storeForm.whatsapp}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, whatsapp: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Telefone Exibido
                        </label>
                        <input
                          type="text"
                          value={storeForm.phone}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, phone: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Endereço da Loja / Depósito
                        </label>
                        <input
                          type="text"
                          value={storeForm.address}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, address: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Chave PIX para Pagamentos (PGT)
                        </label>
                        <input
                          type="text"
                          value={storeForm.pixKey}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, pixKey: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Salvando Alterações...' : 'Salvar Tudo'}</span>
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
