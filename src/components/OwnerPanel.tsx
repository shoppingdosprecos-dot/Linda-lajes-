import React, { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  FolderPlus,
  Lock,
  Music2,
  Package,
  Plus,
  Save,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
  onClose: () => void;
  onRefreshStore: () => Promise<void>;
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
  onClose,
  onRefreshStore,
}) => {
  const [pin, setPin] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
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
    newOwnerPin: '',
  });

  useEffect(() => {
    setCatList(categories);
  }, [categories]);

  useEffect(() => {
    setStoreForm({ ...settings, newOwnerPin: '' });
  }, [settings]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  };

  const loadOrders = async (ownerPin: string) => {
    try {
      const res = await fetch('/api/orders', {
        headers: { 'x-owner-pin': ownerPin },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } catch {
      // ignore
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/owner/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) {
        setAuthError('PIN incorreto. Tente novamente.');
        return;
      }
      setAuthenticated(true);
      await loadOrders(pin);
    } catch {
      setAuthError('Erro ao verificar PIN.');
    }
  };

  const handleFileUpload = async (
    file: File,
    onUrl: (url: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setSaving(true);
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-owner-pin': pin,
          },
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        const data = await res.json();
        if (res.ok && data.url) {
          onUrl(data.url);
          showToast('Arquivo enviado e salvo com sucesso!');
        } else {
          showToast(data.error || 'Erro ao enviar arquivo.');
        }
      } catch {
        showToast('Erro de conexão ao enviar arquivo.');
      } finally {
        setSaving(false);
      }
    };
    reader.readAsDataURL(file);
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
    const payload = {
      name: prodForm.name,
      categoryId: prodForm.categoryId,
      brand: prodForm.brand,
      price: Number(prodForm.price),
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
      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': pin,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await onRefreshStore();
        setEditingProduct(null);
        setIsCreatingProduct(false);
        showToast(editingProduct ? 'Produto atualizado!' : 'Novo produto cadastrado!');
      } else {
        const d = await res.json();
        showToast(d.error || 'Erro ao salvar produto.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { 'x-owner-pin': pin },
      });
      if (res.ok) {
        await onRefreshStore();
        showToast('Produto removido do catálogo.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategories = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': pin,
        },
        body: JSON.stringify({ categories: catList }),
      });
      if (res.ok) {
        await onRefreshStore();
        showToast('Categorias atualizadas!');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    updates: { status?: OrderStatus; paymentStatus?: 'aguardando' | 'pago' }
  ) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': pin,
        },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        await loadOrders(pin);
        showToast('Pedido atualizado!');
      }
    } catch {
      showToast('Erro ao atualizar pedido.');
    }
  };

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/store/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': pin,
        },
        body: JSON.stringify(storeForm),
      });
      if (res.ok) {
        if (storeForm.newOwnerPin.trim().length >= 4) {
          setPin(storeForm.newOwnerPin.trim());
        }
        await onRefreshStore();
        showToast('Configurações da loja e música salvos!');
      } else {
        const d = await res.json();
        showToast(d.error || 'Erro ao salvar configurações.');
      }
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

        {!authenticated ? (
          <div className="p-8 sm:p-12 max-w-md mx-auto w-full my-auto">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="text-center space-y-1.5">
                <h3 className="text-xl font-bold text-zinc-900">
                  Acesso do Proprietário
                </h3>
                <p className="text-sm text-zinc-600">
                  Digite o PIN da loja para gerenciar todo o catálogo e pedidos.
                </p>
                <p className="text-xs text-zinc-500">
                  PIN padrão inicial: <strong className="font-mono text-zinc-900">1234</strong>
                </p>
              </div>

              {authError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3 py-2 rounded-lg text-center">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  PIN de Acesso
                </label>
                <input
                  type="password"
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Digite o PIN (ex: 1234)"
                  className="w-full px-4 py-3 text-center text-lg font-mono tracking-widest border border-zinc-300 rounded-xl focus:outline-none focus:border-red-600"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Entrar no Painel do Dono
              </button>
            </form>
          </div>
        ) : (
          <>
            <div className="px-6 py-2.5 border-b border-zinc-200 bg-zinc-50 flex items-center gap-2 overflow-x-auto">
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
                onClick={() => {
                  setActiveTab('pedidos');
                  void loadOrders(pin);
                }}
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
                                    void handleFileUpload(f, (url) =>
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
                                  void handleFileUpload(f, (url) =>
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
                          <label className="px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Subir Música MP3</span>
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  void handleFileUpload(f, (url) =>
                                    setStoreForm((prev) => ({
                                      ...prev,
                                      gospelCustomAudioUrl: url,
                                    }))
                                  );
                                }
                              }}
                            />
                          </label>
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
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                          Alterar PIN do Dono (deixe vazio para manter o atual)
                        </label>
                        <input
                          type="password"
                          value={storeForm.newOwnerPin}
                          onChange={(e) =>
                            setStoreForm({ ...storeForm, newOwnerPin: e.target.value })
                          }
                          placeholder="Mínimo 4 dígitos"
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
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
