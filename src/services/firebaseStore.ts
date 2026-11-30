import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { DEFAULT_STORE_DATA } from '../data/defaultStore.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase.ts';
import type {
  CartItem,
  Category,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreSettings,
  VisualKind,
} from '../types.ts';

function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function clampStr(val: unknown, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function toIsoDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

export function generatePixPayload(
  pixKey: string,
  holderName: string,
  txid: string
): string {
  const cleanKey = (pixKey || 'financeiro@lindalajes.com.br').trim();
  const cleanName = (holderName || 'LINDA LAJES').toUpperCase().slice(0, 25);
  const cleanTx = txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'LINDALAJES';
  const formatField = (id: string, val: string) =>
    `${id}${String(val.length).padStart(2, '0')}${val}`;

  const merchantAccount =
    formatField('00', 'BR.GOV.BCB.PIX') + formatField('01', cleanKey);
  const body =
    formatField('00', '01') +
    formatField('26', merchantAccount) +
    formatField('52', '0000') +
    formatField('53', '986') +
    formatField('58', 'BR') +
    formatField('59', cleanName) +
    formatField('60', 'BRASIL') +
    formatField('62', formatField('05', cleanTx)) +
    '6304';

  let crc = 0xffff;
  for (let i = 0; i < body.length; i++) {
    crc ^= body.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return `${body}${crc.toString(16).toUpperCase().padStart(4, '0')}`;
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch (error) {
    // Non-admin users reading their own /admins/{uid} doc get exists=false or permission-denied if absent
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions')) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function seedStoreIfEmpty(): Promise<void> {
  try {
    const storeSnap = await getDoc(doc(db, 'store', 'public'));
    const prodSnap = await getDocs(collection(db, 'products'));
    if (storeSnap.exists() && !prodSnap.empty) {
      return;
    }

    const batch = writeBatch(db);
    if (!storeSnap.exists()) {
      const s = DEFAULT_STORE_DATA.settings;
      batch.set(doc(db, 'store', 'public'), {
        storeName: clampStr(s.storeName, 120) || 'Loja de Material Linda Lajes',
        heroBadge: clampStr(s.heroBadge, 120),
        heroTitle: clampStr(s.heroTitle, 200) || 'Lajes Pré-Montadas',
        heroSubtitle: clampStr(s.heroSubtitle, 500),
        heroImageUrl: clampStr(s.heroImageUrl, 400000),
        whatsapp: s.whatsapp.replace(/\D/g, '').slice(0, 25),
        phone: clampStr(s.phone, 40),
        address: clampStr(s.address, 240),
        openingHours: clampStr(s.openingHours, 160),
        deliveryFee: 0,
        freeDeliveryMin: 0,
        pixKey: clampStr(s.pixKey, 160),
        pixHolder: clampStr(s.pixHolder, 120),
        pixDiscountPercent: 0,
        gospelEnabled: Boolean(s.gospelEnabled),
        gospelAutoplayOnClick: Boolean(s.gospelAutoplayOnClick),
        gospelTrackTitle: clampStr(s.gospelTrackTitle, 160),
        gospelTrackArtist: clampStr(s.gospelTrackArtist, 160),
        gospelCustomAudioUrl: clampStr(s.gospelCustomAudioUrl, 400000),
        updatedAt: serverTimestamp(),
      });
    }

    const catSnap = await getDocs(collection(db, 'categories'));
    if (catSnap.empty) {
      for (const cat of DEFAULT_STORE_DATA.categories) {
        const cid = sanitizeId(cat.id);
        batch.set(doc(db, 'categories', cid), {
          id: cid,
          name: clampStr(cat.name, 80) || cid,
          slug: sanitizeId(cat.slug || cat.name),
          description: clampStr(cat.description, 300),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (prodSnap.empty) {
      for (const prod of DEFAULT_STORE_DATA.products) {
        const pid = sanitizeId(prod.id);
        const variants = (prod.variants.length > 0 ? prod.variants : ['Padrão'])
          .slice(0, 30)
          .map((v) => clampStr(v, 100) || 'Padrão');
        batch.set(doc(db, 'products', pid), {
          id: pid,
          name: clampStr(prod.name, 120) || 'Produto',
          categoryId: sanitizeId(prod.categoryId, 'lajes'),
          brand: clampStr(prod.brand, 80),
          price: 0,
          unit: clampStr(prod.unit, 40) || 'Unidade',
          stock: Math.max(0, Math.min(1000000, Math.floor(Number(prod.stock) || 0))),
          description: clampStr(prod.description, 1000),
          specs: clampStr(prod.specs, 500),
          variants,
          imageUrl: clampStr(prod.imageUrl, 400000),
          visualKind: prod.visualKind,
          featured: Boolean(prod.featured),
          active: prod.active !== false,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'store/public');
  }
}

export function subscribeStorePublic(
  onUpdate: (settings: StoreSettings) => void
): Unsubscribe {
  const path = 'store/public';
  return onSnapshot(
    doc(db, 'store', 'public'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onUpdate({
        ...DEFAULT_STORE_DATA.settings,
        storeName: String(d.storeName || DEFAULT_STORE_DATA.settings.storeName),
        heroBadge: String(d.heroBadge ?? DEFAULT_STORE_DATA.settings.heroBadge),
        heroTitle: String(d.heroTitle || DEFAULT_STORE_DATA.settings.heroTitle),
        heroSubtitle: String(d.heroSubtitle ?? DEFAULT_STORE_DATA.settings.heroSubtitle),
        heroImageUrl: String(d.heroImageUrl ?? DEFAULT_STORE_DATA.settings.heroImageUrl),
        whatsapp: String(d.whatsapp ?? DEFAULT_STORE_DATA.settings.whatsapp),
        phone: String(d.phone ?? DEFAULT_STORE_DATA.settings.phone),
        address: String(d.address ?? DEFAULT_STORE_DATA.settings.address),
        openingHours: String(d.openingHours ?? DEFAULT_STORE_DATA.settings.openingHours),
        deliveryFee: 0,
        freeDeliveryMin: 0,
        pixKey: String(d.pixKey ?? DEFAULT_STORE_DATA.settings.pixKey),
        pixHolder: String(d.pixHolder ?? DEFAULT_STORE_DATA.settings.pixHolder),
        pixDiscountPercent: 0,
        gospelEnabled:
          typeof d.gospelEnabled === 'boolean'
            ? d.gospelEnabled
            : DEFAULT_STORE_DATA.settings.gospelEnabled,
        gospelAutoplayOnClick:
          typeof d.gospelAutoplayOnClick === 'boolean'
            ? d.gospelAutoplayOnClick
            : DEFAULT_STORE_DATA.settings.gospelAutoplayOnClick,
        gospelTrackTitle: String(
          d.gospelTrackTitle ?? DEFAULT_STORE_DATA.settings.gospelTrackTitle
        ),
        gospelTrackArtist: String(
          d.gospelTrackArtist ?? DEFAULT_STORE_DATA.settings.gospelTrackArtist
        ),
        gospelCustomAudioUrl: String(
          d.gospelCustomAudioUrl ?? DEFAULT_STORE_DATA.settings.gospelCustomAudioUrl
        ),
        ownerPin: '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCategories(
  onUpdate: (categories: Category[]) => void
): Unsubscribe {
  const path = 'categories';
  return onSnapshot(
    collection(db, 'categories'),
    (snap) => {
      if (snap.empty) return;
      const list: Category[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          name: String(data.name || ''),
          slug: String(data.slug || d.id),
          description: String(data.description || ''),
        };
      });
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeProducts(
  onUpdate: (products: Product[]) => void
): Unsubscribe {
  const path = 'products';
  return onSnapshot(
    collection(db, 'products'),
    (snap) => {
      if (snap.empty) return;
      const list: Product[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          name: String(data.name || ''),
          categoryId: String(data.categoryId || 'lajes'),
          brand: String(data.brand || ''),
          price: Number(data.price || 0),
          unit: String(data.unit || 'Unidade'),
          stock: Number(data.stock ?? 0),
          description: String(data.description || ''),
          specs: String(data.specs || ''),
          variants: Array.isArray(data.variants)
            ? data.variants.map((v) => String(v))
            : ['Padrão'],
          imageUrl: String(data.imageUrl || ''),
          visualKind: (data.visualKind || 'ferramenta') as VisualKind,
          featured: Boolean(data.featured),
          active: data.active !== false,
        };
      });
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveStoreSettingsToFirestore(
  settings: StoreSettings
): Promise<void> {
  const path = 'store/public';
  try {
    await setDoc(doc(db, 'store', 'public'), {
      storeName: clampStr(settings.storeName, 120) || 'Loja de Material Linda Lajes',
      heroBadge: clampStr(settings.heroBadge, 120),
      heroTitle: clampStr(settings.heroTitle, 200) || 'Lajes Pré-Montadas',
      heroSubtitle: clampStr(settings.heroSubtitle, 500),
      heroImageUrl: clampStr(settings.heroImageUrl, 400000),
      whatsapp: settings.whatsapp.replace(/\D/g, '').slice(0, 25),
      phone: clampStr(settings.phone, 40),
      address: clampStr(settings.address, 240) || 'Av. Abílio Augusto de Távora, nº 18.787',
      openingHours: clampStr(settings.openingHours, 160),
      deliveryFee: 0,
      freeDeliveryMin: 0,
      pixKey: clampStr(settings.pixKey, 160),
      pixHolder: clampStr(settings.pixHolder, 120),
      pixDiscountPercent: 0,
      gospelEnabled: Boolean(settings.gospelEnabled),
      gospelAutoplayOnClick: Boolean(settings.gospelAutoplayOnClick),
      gospelTrackTitle: clampStr(settings.gospelTrackTitle, 160),
      gospelTrackArtist: clampStr(settings.gospelTrackArtist, 160),
      gospelCustomAudioUrl: clampStr(settings.gospelCustomAudioUrl, 400000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCategoriesToFirestore(
  categories: Category[],
  previousIds: string[]
): Promise<void> {
  const path = 'categories';
  try {
    const batch = writeBatch(db);
    const nextIds = new Set<string>();
    for (const cat of categories) {
      const cid = sanitizeId(cat.id || cat.name, 'categoria');
      nextIds.add(cid);
      batch.set(doc(db, 'categories', cid), {
        id: cid,
        name: clampStr(cat.name, 80) || cid,
        slug: sanitizeId(cat.slug || cat.name, cid),
        description: clampStr(cat.description, 300),
        updatedAt: serverTimestamp(),
      });
    }
    for (const oldId of previousIds) {
      if (!nextIds.has(oldId)) {
        batch.delete(doc(db, 'categories', oldId));
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createProductInFirestore(
  product: Omit<Product, 'id'>
): Promise<string> {
  const id = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `products/${id}`;
  try {
    const variants = (product.variants.length > 0 ? product.variants : ['Padrão'])
      .slice(0, 30)
      .map((v) => clampStr(v, 100) || 'Padrão');
    await setDoc(doc(db, 'products', id), {
      id,
      name: clampStr(product.name, 120) || 'Produto',
      categoryId: sanitizeId(product.categoryId, 'lajes'),
      brand: clampStr(product.brand, 80),
      price: 0,
      unit: clampStr(product.unit, 40) || 'Unidade',
      stock: Math.max(0, Math.min(1000000, Math.floor(Number(product.stock) || 0))),
      description: clampStr(product.description, 1000),
      specs: clampStr(product.specs, 500),
      variants,
      imageUrl: clampStr(product.imageUrl, 400000),
      visualKind: product.visualKind || 'ferramenta',
      featured: Boolean(product.featured),
      active: product.active !== false,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductInFirestore(
  id: string,
  product: Omit<Product, 'id'>
): Promise<void> {
  const cleanId = sanitizeId(id);
  const path = `products/${cleanId}`;
  try {
    const variants = (product.variants.length > 0 ? product.variants : ['Padrão'])
      .slice(0, 30)
      .map((v) => clampStr(v, 100) || 'Padrão');
    await updateDoc(doc(db, 'products', cleanId), {
      name: clampStr(product.name, 120) || 'Produto',
      categoryId: sanitizeId(product.categoryId, 'lajes'),
      brand: clampStr(product.brand, 80),
      price: 0,
      unit: clampStr(product.unit, 40) || 'Unidade',
      stock: Math.max(0, Math.min(1000000, Math.floor(Number(product.stock) || 0))),
      description: clampStr(product.description, 1000),
      specs: clampStr(product.specs, 500),
      variants,
      imageUrl: clampStr(product.imageUrl, 400000),
      visualKind: product.visualKind || 'ferramenta',
      featured: Boolean(product.featured),
      active: product.active !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductInFirestore(id: string): Promise<void> {
  const cleanId = sanitizeId(id);
  const path = `products/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'products', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderInFirestore(input: {
  customerUid: string;
  customerName: string;
  customerPhone: string;
  deliveryType: 'entrega' | 'retirada';
  address: string;
  neighborhood: string;
  notes: string;
  paymentMethod: PaymentMethod;
  installments?: number;
  pixKey: string;
  pixHolder: string;
  items: CartItem[];
}): Promise<Order> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const codeNum = String(Math.floor(1000 + (Date.now() % 9000)));
  const code = `LL-${codeNum}`;
  const path = `orders/${orderId}`;

  const boundedItems = input.items.slice(0, 50);
  const pixCode =
    input.paymentMethod === 'pix'
      ? generatePixPayload(input.pixKey, input.pixHolder, code).slice(0, 500)
      : undefined;

  const finalAddress =
    input.deliveryType === 'retirada'
      ? 'Retirada na Loja'
      : clampStr(input.address, 300) || 'Endereço não informado';
  const finalNeighborhood =
    input.deliveryType === 'retirada' ? 'Balcão' : clampStr(input.neighborhood, 120);

  const orderDocPayload: Record<string, unknown> = {
    id: orderId,
    code,
    customerUid: input.customerUid,
    customerName: clampStr(input.customerName, 120),
    customerPhone: clampStr(input.customerPhone, 30),
    deliveryType: input.deliveryType,
    address: finalAddress,
    neighborhood: finalNeighborhood,
    notes: clampStr(input.notes, 500),
    paymentMethod: input.paymentMethod,
    subtotal: 0,
    deliveryFee: 0,
    discount: 0,
    total: 0,
    status: 'pendente',
    paymentStatus: 'aguardando',
    itemCount: boundedItems.length,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.paymentMethod === 'cartao') {
    orderDocPayload.installments = Math.max(
      1,
      Math.min(12, Math.floor(Number(input.installments) || 1))
    );
  }
  if (pixCode) {
    orderDocPayload.pixCode = pixCode;
  }

  const orderItems: OrderItem[] = [];
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDocPayload);

    boundedItems.forEach((ci, idx) => {
      const itemId = `item-${idx + 1}`;
      const productId = sanitizeId(ci.product.id, 'prod');
      const qty = Math.max(1, Math.min(9999, Math.floor(Number(ci.quantity) || 1)));
      const itemRecord: OrderItem = {
        productId,
        name: clampStr(ci.product.name, 120) || 'Produto',
        brand: clampStr(ci.product.brand, 80),
        unit: clampStr(ci.product.unit, 40) || 'Unidade',
        variant: clampStr(ci.selectedVariant || ci.product.variants[0] || 'Padrão', 100),
        unitPrice: 0,
        quantity: qty,
        subtotal: 0,
      };
      orderItems.push(itemRecord);

      batch.set(doc(db, 'orders', orderId, 'items', itemId), {
        orderId,
        customerUid: input.customerUid,
        ...itemRecord,
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: orderId,
    code,
    customerUid: input.customerUid,
    createdAt: new Date().toISOString(),
    customerName: clampStr(input.customerName, 120),
    customerPhone: clampStr(input.customerPhone, 30),
    deliveryType: input.deliveryType,
    address: finalAddress,
    neighborhood: finalNeighborhood,
    notes: clampStr(input.notes, 500),
    paymentMethod: input.paymentMethod,
    installments:
      input.paymentMethod === 'cartao'
        ? Math.max(1, Math.min(12, Math.floor(Number(input.installments) || 1)))
        : undefined,
    pixCode,
    subtotal: 0,
    deliveryFee: 0,
    discount: 0,
    total: 0,
    status: 'pendente',
    paymentStatus: 'aguardando',
    items: orderItems,
  };
}

async function hydrateOrdersWithItems(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): Promise<Order[]> {
  const results: Order[] = [];
  for (const d of docs) {
    const data = d.data();
    const orderId = String(data.id || d.id);
    let items: OrderItem[] = [];
    try {
      const itemsSnap = await getDocs(collection(db, 'orders', orderId, 'items'));
      items = itemsSnap.docs.map((itemDoc) => {
        const it = itemDoc.data();
        return {
          productId: String(it.productId || ''),
          name: String(it.name || ''),
          brand: String(it.brand || ''),
          unit: String(it.unit || 'Unidade'),
          variant: String(it.variant || 'Padrão'),
          unitPrice: Number(it.unitPrice || 0),
          quantity: Number(it.quantity || 1),
          subtotal: Number(it.subtotal || 0),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/items`);
    }

    results.push({
      id: orderId,
      code: String(data.code || ''),
      customerUid: typeof data.customerUid === 'string' ? data.customerUid : undefined,
      createdAt: toIsoDate(data.createdAt),
      customerName: String(data.customerName || ''),
      customerPhone: String(data.customerPhone || ''),
      deliveryType: data.deliveryType === 'retirada' ? 'retirada' : 'entrega',
      address: String(data.address || ''),
      neighborhood: String(data.neighborhood || ''),
      notes: String(data.notes || ''),
      paymentMethod: (data.paymentMethod || 'pix') as PaymentMethod,
      installments:
        typeof data.installments === 'number' ? data.installments : undefined,
      pixCode: typeof data.pixCode === 'string' ? data.pixCode : undefined,
      subtotal: Number(data.subtotal || 0),
      deliveryFee: Number(data.deliveryFee || 0),
      discount: Number(data.discount || 0),
      total: Number(data.total || 0),
      status: (data.status || 'pendente') as OrderStatus,
      paymentStatus: data.paymentStatus === 'pago' ? 'pago' : 'aguardando',
      items,
    });
  }
  return results;
}

export function subscribeCustomerOrders(
  customerUid: string,
  onUpdate: (orders: Order[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, 'orders'),
    where('customerUid', '==', customerUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      void hydrateOrdersWithItems(snap.docs).then((list) => {
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onUpdate(list);
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllOrdersForAdmin(
  onUpdate: (orders: Order[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      void hydrateOrdersWithItems(snap.docs).then(onUpdate);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  updates: { status?: OrderStatus; paymentStatus?: 'aguardando' | 'pago' }
): Promise<void> {
  const cleanId = sanitizeId(orderId);
  const path = `orders/${cleanId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status) payload.status = updates.status;
    if (updates.paymentStatus) payload.paymentStatus = updates.paymentStatus;
    await updateDoc(doc(db, 'orders', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const maxSide = 1024;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function upsertCustomerProfile(input: {
  uid: string;
  name: string;
  phone: string;
  email: string;
}): Promise<void> {
  const path = `users/${input.uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', input.uid));
    if (existing.exists()) {
      await updateDoc(doc(db, 'users', input.uid), {
        name: clampStr(input.name, 120) || 'Cliente',
        phone: clampStr(input.phone, 30),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', input.uid), {
        uid: input.uid,
        name: clampStr(input.name, 120) || 'Cliente',
        phone: clampStr(input.phone, 30),
        email: clampStr(input.email, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getCustomerProfile(
  uid: string
): Promise<{ name: string; phone: string; email: string } | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      name: String(d.name || ''),
      phone: String(d.phone || ''),
      email: String(d.email || ''),
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function translateFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'O login por E-mail e Senha ainda precisa ser ativado no Firebase Console (Authentication -> Sign-in method -> E-mail/senha).';
  }
  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return 'Este domínio ainda não está autorizado para Login Google no Firebase. Use E-mail e Senha ou adicione este domínio no Firebase Console (Authentication -> Settings -> Authorized domains).';
  }
  if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user') {
    return 'A janela do Google foi bloqueada ou fechada pelo navegador. Use o cadastro/login por E-mail e Senha abaixo.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Este e-mail já está cadastrado. Use a aba "Entrar" ou clique em "Esqueci / Definir Senha".';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'E-mail ou senha incorretos. Confira os dados ou crie seu cadastro.';
  }
  if (code === 'auth/weak-password') {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (code === 'auth/invalid-email') {
    return 'Informe um endereço de e-mail válido.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  return 'Não foi possível concluir a autenticação. Verifique seus dados e tente novamente.';
}

