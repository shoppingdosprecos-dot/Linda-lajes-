import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowRight,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DEFAULT_STORE_DATA } from './data/defaultStore.ts';
import { auth, googleProvider } from './firebase.ts';
import {
  seedStoreIfEmpty,
  subscribeCategories,
  subscribeProducts,
  subscribeStorePublic,
  translateFirebaseAuthError,
} from './services/firebaseStore.ts';
import type {
  CartItem,
  Category,
  Order,
  Product,
  StoreSettings,
} from './types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { GospelPlayer } from './components/GospelPlayer.tsx';
import { ProductVisual } from './components/ProductVisual.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer.tsx';
import { OrdersModal } from './components/OrdersModal.tsx';
import { OwnerPanel } from './components/OwnerPanel.tsx';

const CATEGORY_SHOWCASE_IMAGES: Record<string, string> = {
  lajes: '/src/assets/images/hero_lajes_premontada_1796044393018.jpg',
  tintas: '/src/assets/images/prod_tintas_marcas_1796044393028.jpg',
  cimentos: '/src/assets/images/prod_cimento_argamassa_1796044393152.jpg',
  agregados: '/src/assets/images/prod_areia_pedra_1796044395569.jpg',
  ferramentas: '/src/assets/images/prod_ferramentas_maquita_1796044394898.jpg',
  banheiro: '/src/assets/images/prod_assento_sanitario_1796044395820.jpg',
};

export default function App() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_DATA.settings);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_STORE_DATA.categories);
  const [products, setProducts] = useState<Product[]>(DEFAULT_STORE_DATA.products);
  const [loadingStore, setLoadingStore] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('linda_lajes_cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [, setUserVersion] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [cartFeedback, setCartFeedback] = useState('');

  const syncUserAdminState = useCallback(async (currentUser: User | null) => {
    setUser(currentUser);
    setUserVersion((v) => v + 1);
    if (currentUser) {
      const { checkIsUserAdmin } = await import('./services/firebaseStore.ts');
      const adminStatus = await checkIsUserAdmin(currentUser);
      setIsAdmin(adminStatus);
      if (adminStatus) {
        void seedStoreIfEmpty();
      }
    } else {
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      await syncUserAdminState(currentUser);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, [syncUserAdminState]);

  useEffect(() => {
    if (!authReady) return;
    setLoadingStore(false);
    const unsubStore = subscribeStorePublic((nextSettings) => {
      setSettings(nextSettings);
    });
    const unsubCategories = subscribeCategories((nextCats) => {
      setCategories(nextCats);
    });
    const unsubProducts = subscribeProducts((nextProducts) => {
      setProducts(nextProducts);
    });
    return () => {
      unsubStore();
      unsubCategories();
      unsubProducts();
    };
  }, [authReady]);

  const handleSignInGoogle = useCallback(async (): Promise<{
    user: User | null;
    error?: string;
  }> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return { user: result.user };
    } catch (err) {
      return { user: null, error: translateFirebaseAuthError(err) };
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleUserRefreshed = useCallback(async () => {
    await syncUserAdminState(auth.currentUser);
  }, [syncUserAdminState]);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setAuthOpen(true);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('linda_lajes_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota
    }
  }, [cart]);

  useEffect(() => {
    document.title = `${settings.storeName} — Lajes Pré-Montadas e Materiais de Construção`;
  }, [settings.storeName]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.specs.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleAddToCart = (product: Product, quantity = 1, variant?: string) => {
    const chosenVariant = variant || product.variants[0] || 'Padrão';
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.product.id === product.id && i.selectedVariant === chosenVariant
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, { product, quantity, selectedVariant: chosenVariant }];
    });
    setCartFeedback(`${product.name} adicionado ao carrinho`);
    setTimeout(() => setCartFeedback(''), 2400);
  };

  const handleUpdateQty = (productId: string, variant: string, qty: number) => {
    if (qty <= 0) {
      handleRemoveItem(productId, variant);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.id === productId && i.selectedVariant === variant
          ? { ...i, quantity: qty }
          : i
      )
    );
  };

  const handleRemoveItem = (productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.product.id === productId && i.selectedVariant === variant))
    );
  };

  const handleOrderCreated = (_order: Order) => {
    setCart([]);
  };

  const jumpToCategory = (categoryId: string) => {
    setSelectedCategory(categoryId);
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const cleanWa = settings.whatsapp.replace(/\D/g, '') || '5521974464606';

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      {/* Architectural Top Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="h-1 bg-gradient-to-r from-red-600 via-yellow-400 to-red-600" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#"
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-red-600 whitespace-nowrap shrink-0"
          >
            {settings.storeName}
          </a>

          {/* Zone 2: Single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-zinc-700">
            <a
              href="#departamentos"
              className="hover:text-red-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Departamentos
            </a>
            <button
              type="button"
              onClick={() => jumpToCategory('lajes')}
              className="hover:text-red-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lajes
            </button>
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="hover:text-red-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pedidos
            </button>
            <a
              href="#contato"
              className="hover:text-red-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contato
            </a>
            <button
              type="button"
              onClick={() => setOwnerOpen(true)}
              className="hover:text-red-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Painel do Dono
            </button>
          </nav>

          {/* Zone 3: Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex px-3.5 py-2.5 rounded-xl border border-zinc-300 hover:border-zinc-900 bg-white text-zinc-800 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? (user.displayName?.split(' ')[0] || 'Minha Conta') : 'Entrar / Cadastrar'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Carrinho</span>
              <span className="px-1.5 py-0.5 rounded-md bg-yellow-400 text-zinc-950 font-mono text-xs tabular-nums leading-none">
                {totalCartItems}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-3 flex flex-wrap gap-2 text-sm font-semibold text-zinc-800">
            <a
              href="#departamentos"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-1.5 rounded-lg hover:bg-zinc-100"
            >
              Departamentos
            </a>
            <button
              type="button"
              onClick={() => {
                jumpToCategory('lajes');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg hover:bg-zinc-100"
            >
              Lajes Pré-Montadas
            </button>
            <button
              type="button"
              onClick={() => {
                setOrdersOpen(true);
                setMobileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg hover:bg-zinc-100"
            >
              Meus Pedidos
            </button>
            <a
              href="#contato"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-1.5 rounded-lg hover:bg-zinc-100"
            >
              Contato
            </a>
            <button
              type="button"
              onClick={() => {
                openAuthModal('login');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg border border-zinc-300 text-zinc-800"
            >
              {user ? 'Minha Conta' : 'Entrar / Cadastrar'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOwnerOpen(true);
                setMobileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-yellow-400 text-zinc-950"
            >
              Painel do Dono
            </button>
          </div>
        )}
      </header>

      {/* Cart Feedback Toast */}
      {cartFeedback && (
        <div className="fixed bottom-5 right-5 z-40 bg-zinc-950 text-white border border-yellow-400 px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-xs font-semibold">
          <span className="text-yellow-400">✓</span>
          <span>{cartFeedback}</span>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="text-yellow-400 underline cursor-pointer"
          >
            Ver carrinho
          </button>
        </div>
      )}

      <main className="flex-1">
        {/* Modern Architectural Hero Showcase */}
        <section className="bg-white border-b border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Editorial Panel */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-8 rounded-full bg-red-600" />
                    <span className="h-2.5 w-4 rounded-full bg-yellow-400" />
                    <span className="text-xs font-bold tracking-wide text-zinc-700">
                      {settings.heroBadge}
                    </span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-zinc-950 leading-[1.08] text-balance">
                    {settings.heroTitle}
                  </h1>

                  <p className="text-base text-zinc-600 leading-relaxed">
                    {settings.heroSubtitle}
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <a
                      href="#catalogo"
                      className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Explorar Catálogo</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => jumpToCategory('lajes')}
                      className="px-5 py-3.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Lajes Pré-Montadas</span>
                    </button>
                  </div>
                </div>

                {/* Gospel Singing Music Player */}
                <GospelPlayer settings={settings} />
              </div>

              {/* Right Modern Split Gallery: Capa Oficial + Lajes Pré-Montadas */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="relative rounded-2xl overflow-hidden border border-zinc-200 aspect-[16/9] bg-zinc-100">
                  <img
                    src={settings.heroImageUrl}
                    alt="Capa da Loja de Material Linda Lajes com lajes pré-montadas e fachada"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 text-white flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-yellow-400">
                        Fábrica Própria · Pronta Entrega
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-none mt-0.5">
                        LINDA LAJES — Lajes Pré-Montadas
                      </h2>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                  <button
                    type="button"
                    onClick={() => jumpToCategory('lajes')}
                    className="relative rounded-2xl overflow-hidden border border-zinc-200 min-h-[148px] group text-left cursor-pointer"
                  >
                    <img
                      src="/src/assets/images/prod_laje_ceramica_h12_1796045631737.jpg"
                      alt="Vigotas treliçadas e lajotas cerâmicas H12"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover absolute inset-0 transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 p-4 text-white">
                      <div className="text-[11px] font-bold text-yellow-400">
                        Lajota Cerâmica H12 &amp; EPS
                      </div>
                      <div className="text-sm font-bold leading-tight mt-0.5">
                        Ver Lajes Pré-Montadas
                      </div>
                    </div>
                  </button>

                  <div className="bg-red-600 text-white rounded-2xl p-5 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-bold text-yellow-300">
                        Atendimento Direto
                      </div>
                      <p className="text-sm font-bold mt-1 leading-snug">
                        {settings.address}
                      </p>
                    </div>
                    <a
                      href={`https://wa.me/${cleanWa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 px-3.5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp {settings.phone}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Visual Department Showcase (Fotos Ilustrativas por Categoria) */}
        <section id="departamentos" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-4">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <span className="text-xs font-bold text-red-600">
                Departamentos da Loja
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-950 mt-0.5">
                Escolha por Categoria de Material
              </h2>
            </div>
            <button
              type="button"
              onClick={() => jumpToCategory('all')}
              className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
            >
              Ver todos os {products.filter((p) => p.active).length} itens
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              const img =
                CATEGORY_SHOWCASE_IMAGES[cat.id] ||
                products.find((p) => p.categoryId === cat.id && p.imageUrl)?.imageUrl ||
                settings.heroImageUrl;
              const count = products.filter(
                (p) => p.active && p.categoryId === cat.id
              ).length;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => jumpToCategory(cat.id)}
                  className={`group rounded-2xl overflow-hidden border text-left transition-all duration-200 cursor-pointer bg-white ${
                    active
                      ? 'border-red-600 ring-2 ring-red-600/20 -translate-y-0.5'
                      : 'border-zinc-200 hover:border-zinc-400 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-zinc-100">
                    <img
                      src={img}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3">
                    <div className="text-xs font-bold text-zinc-900 group-hover:text-red-600 truncate">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {count} {count === 1 ? 'item' : 'itens'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Digital Product Catalog Section */}
        <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                Todos os Produtos
              </button>
              {categories.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar laje, tinta, maquita, lixa..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:bg-white focus:border-red-600"
              />
            </div>
          </div>

          {loadingStore ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-96 rounded-2xl border border-zinc-200 bg-white animate-pulse"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="mt-8 text-center py-16 border border-dashed border-zinc-300 rounded-2xl bg-white px-4">
              <SlidersHorizontal className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
              <p className="text-base font-bold text-zinc-900">
                Nenhum produto encontrado para "{searchQuery}"
              </p>
              <p className="text-sm text-zinc-500 mt-1">
                Tente buscar outro termo ou limpe os filtros de categoria.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Mostrar Todos os Produtos
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
                const cat = categories.find((c) => c.id === product.categoryId);
                const outOfStock = product.stock <= 0;
                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveProduct(product)}
                      className="block w-full aspect-[4/3] overflow-hidden border-b border-zinc-200 text-left cursor-pointer"
                    >
                      <ProductVisual
                        imageUrl={product.imageUrl}
                        visualKind={product.visualKind}
                        name={product.name}
                        brand={product.brand}
                        className="w-full h-full"
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-zinc-500 truncate">
                          <span>{cat?.name || 'Material'}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="text-zinc-800 font-semibold">{product.brand}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveProduct(product)}
                          className="text-left mt-1.5 block w-full cursor-pointer"
                        >
                          <h3 className="text-base font-bold text-zinc-900 group-hover:text-red-600 transition-colors leading-snug">
                            {product.name}
                          </h3>
                        </button>

                        <p className="text-xs text-zinc-600 mt-1.5 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                        {product.specs && (
                          <p className="text-[11px] font-semibold text-zinc-800 mt-2 leading-snug">
                            {product.specs}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-red-600 leading-tight">
                            {product.unit}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {outOfStock ? 'Indisponível' : 'Sob consulta'}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setActiveProduct(product)}
                            className="px-3 py-2 rounded-lg border border-zinc-300 hover:border-zinc-900 text-xs font-semibold text-zinc-700 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Opções
                          </button>
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => handleAddToCart(product, 1)}
                            className="px-3.5 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:bg-zinc-200 disabled:text-zinc-500 text-zinc-950 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{outOfStock ? 'Esgotado' : 'Adicionar'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Store Info, Contact & Owner Management Access */}
        <section id="contato" className="bg-white border-t border-zinc-200 py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-bold text-red-600">
                Atendimento e Depósito
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-950 text-balance">
                Qualidade e Fé em Cada Obra da Sua Família
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-2xl">
                Na {settings.storeName}, você encontra desde a laje pré-montada sob medida até a última folha de lixa e lata de tinta para o acabamento perfeito. Monte seu pedido pelo catálogo e escolha pagamento via PIX, cartão ou na entrega.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-zinc-900">Endereço do Depósito</div>
                    <p className="text-xs text-zinc-700 font-semibold mt-0.5">{settings.address}</p>
                    <p className="text-xs text-zinc-500 mt-1">{settings.openingHours}</p>
                  </div>
                </div>

                <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex items-start gap-3">
                  <Phone className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-zinc-900">Televendas e Orçamentos</div>
                    <p className="text-xs font-mono font-semibold text-zinc-800 mt-0.5">
                      {settings.phone}
                    </p>
                    <a
                      href={`https://wa.me/${cleanWa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline mt-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chamar no WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-zinc-50 border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-4">
              <div className="text-xs font-bold text-red-600">
                Serviços Rápidos
              </div>
              <h3 className="font-display text-xl font-bold text-zinc-900">
                Acompanhe Pedidos ou Gerencie a Loja
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Clientes podem consultar o andamento da entrega pelo código do pedido. O proprietário tem acesso completo para editar produtos, fotos, categorias, pedidos e música gospel.
              </p>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setOrdersOpen(true)}
                  className="w-full py-3 px-4 rounded-xl bg-white border border-zinc-300 hover:border-zinc-900 text-zinc-900 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4 text-red-600" />
                  <span>Acompanhar Meu Pedido</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOwnerOpen(true)}
                  className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-4 h-4 text-yellow-400" />
                  <span>Entrar no Painel do Dono (Editar Tudo)</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-zinc-950 text-zinc-300 border-t-4 border-red-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            <span className="font-display text-sm font-extrabold text-white">
              {settings.storeName}
            </span>
            <span className="text-zinc-500 ml-2">
              · {settings.address} · WhatsApp {settings.phone}
            </span>
          </div>

          <div className="flex items-center gap-5">
            <a href="#catalogo" className="hover:text-yellow-400 transition-colors">
              Catálogo
            </a>
            <button
              type="button"
              onClick={() => setOrdersOpen(true)}
              className="hover:text-yellow-400 transition-colors cursor-pointer"
            >
              Pedidos
            </button>
            <button
              type="button"
              onClick={() => setOwnerOpen(true)}
              className="text-yellow-400 hover:underline font-semibold cursor-pointer"
            >
              Área do Dono
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductModal
        product={activeProduct}
        category={categories.find((c) => c.id === activeProduct?.categoryId)}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        user={user}
        onOpenAuth={openAuthModal}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderCreated={handleOrderCreated}
      />

      <OrdersModal
        open={ordersOpen}
        user={user}
        onOpenAuth={openAuthModal}
        onClose={() => setOrdersOpen(false)}
      />

      <AuthModal
        open={authOpen}
        user={user}
        initialMode={authInitialMode}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onUserRefreshed={handleUserRefreshed}
        onClose={() => setAuthOpen(false)}
      />

      <OwnerPanel
        open={ownerOpen}
        settings={settings}
        categories={categories}
        products={products}
        user={user}
        isAdmin={isAdmin}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onUserRefreshed={handleUserRefreshed}
        onClose={() => setOwnerOpen(false)}
      />
    </div>
  );
}
