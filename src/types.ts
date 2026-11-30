export type PaymentMethod = 'pix' | 'cartao' | 'dinheiro';

export type OrderStatus =
  | 'pendente'
  | 'confirmado'
  | 'separacao'
  | 'entrega'
  | 'concluido'
  | 'cancelado';

export type VisualKind =
  | 'laje'
  | 'tinta'
  | 'jet'
  | 'cimento'
  | 'barril_argamassa'
  | 'saco_argamassa'
  | 'pedra'
  | 'areia'
  | 'assento'
  | 'maquita'
  | 'alicate'
  | 'chave_fenda'
  | 'ferramenta'
  | 'lixa_parede'
  | 'lixa_ferro';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  brand: string;
  price: number;
  unit: string;
  stock: number;
  description: string;
  specs: string;
  variants: string[];
  imageUrl: string;
  visualKind: VisualKind;
  featured: boolean;
  active: boolean;
}

export interface StoreSettings {
  storeName: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  whatsapp: string;
  phone: string;
  address: string;
  openingHours: string;
  deliveryFee: number;
  freeDeliveryMin: number;
  pixKey: string;
  pixHolder: string;
  pixDiscountPercent: number;
  gospelEnabled: boolean;
  gospelAutoplayOnClick: boolean;
  gospelTrackTitle: string;
  gospelTrackArtist: string;
  gospelCustomAudioUrl: string;
  ownerPin: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  brand: string;
  unit: string;
  variant: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  code: string;
  customerUid?: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  deliveryType: 'entrega' | 'retirada';
  address: string;
  neighborhood: string;
  notes: string;
  paymentMethod: PaymentMethod;
  installments?: number;
  changeFor?: number;
  pixCode?: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentStatus: 'aguardando' | 'pago';
  items: OrderItem[];
}

export interface StoreData {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
}
