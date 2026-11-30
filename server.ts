import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_STORE_DATA } from './src/data/defaultStore.ts';
import type {
  Category,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  StoreData,
  StoreSettings,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'store.json');

interface DatabaseSchema extends StoreData {
  orders: Order[];
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function readDb(): DatabaseSchema {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const initial: DatabaseSchema = {
      settings: { ...DEFAULT_STORE_DATA.settings },
      categories: [...DEFAULT_STORE_DATA.categories],
      products: [...DEFAULT_STORE_DATA.products],
      orders: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      settings: { ...DEFAULT_STORE_DATA.settings, ...(parsed.settings || {}) },
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : [...DEFAULT_STORE_DATA.categories],
      products: Array.isArray(parsed.products)
        ? parsed.products
        : [...DEFAULT_STORE_DATA.products],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    const fallback: DatabaseSchema = {
      settings: { ...DEFAULT_STORE_DATA.settings },
      categories: [...DEFAULT_STORE_DATA.categories],
      products: [...DEFAULT_STORE_DATA.products],
      orders: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function writeDb(data: DatabaseSchema) {
  ensureDirectories();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function sanitizePublicSettings(settings: StoreSettings) {
  const { ownerPin: _omitted, ...publicSettings } = settings;
  return publicSettings;
}

function generatePixPayload(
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

  // Simple CRC16-CCITT checksum for authentic PIX copy-paste formatting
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  ensureDirectories();
  app.use('/uploads', express.static(UPLOADS_DIR));

  const requireOwner = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const db = readDb();
    const provided = String(req.headers['x-owner-pin'] || '').trim();
    if (!provided || provided !== db.settings.ownerPin) {
      res.status(401).json({ error: 'PIN do proprietário inválido ou ausente.' });
      return;
    }
    next();
  };

  app.get('/api/store', (_req, res) => {
    const db = readDb();
    res.json({
      settings: sanitizePublicSettings(db.settings),
      categories: db.categories,
      products: db.products,
    });
  });

  app.post('/api/owner/verify', (req, res) => {
    const db = readDb();
    const pin = String(req.body?.pin || '').trim();
    if (pin && pin === db.settings.ownerPin) {
      res.json({ ok: true });
    } else {
      res.status(401).json({ ok: false, error: 'PIN incorreto.' });
    }
  });

  app.put('/api/store/settings', requireOwner, (req, res) => {
    const db = readDb();
    const incoming = req.body || {};
    const nextPin =
      typeof incoming.newOwnerPin === 'string' && incoming.newOwnerPin.trim().length >= 4
        ? incoming.newOwnerPin.trim()
        : db.settings.ownerPin;

    const updated: StoreSettings = {
      ...db.settings,
      storeName:
        typeof incoming.storeName === 'string' && incoming.storeName.trim()
          ? incoming.storeName.trim()
          : db.settings.storeName,
      heroBadge:
        typeof incoming.heroBadge === 'string'
          ? incoming.heroBadge.trim()
          : db.settings.heroBadge,
      heroTitle:
        typeof incoming.heroTitle === 'string' && incoming.heroTitle.trim()
          ? incoming.heroTitle.trim()
          : db.settings.heroTitle,
      heroSubtitle:
        typeof incoming.heroSubtitle === 'string'
          ? incoming.heroSubtitle.trim()
          : db.settings.heroSubtitle,
      heroImageUrl:
        typeof incoming.heroImageUrl === 'string'
          ? incoming.heroImageUrl.trim()
          : db.settings.heroImageUrl,
      whatsapp:
        typeof incoming.whatsapp === 'string'
          ? incoming.whatsapp.replace(/\D/g, '')
          : db.settings.whatsapp,
      phone:
        typeof incoming.phone === 'string' ? incoming.phone.trim() : db.settings.phone,
      address:
        typeof incoming.address === 'string' ? incoming.address.trim() : db.settings.address,
      openingHours:
        typeof incoming.openingHours === 'string'
          ? incoming.openingHours.trim()
          : db.settings.openingHours,
      deliveryFee:
        Number.isFinite(Number(incoming.deliveryFee)) && Number(incoming.deliveryFee) >= 0
          ? Number(incoming.deliveryFee)
          : db.settings.deliveryFee,
      freeDeliveryMin:
        Number.isFinite(Number(incoming.freeDeliveryMin)) &&
        Number(incoming.freeDeliveryMin) >= 0
          ? Number(incoming.freeDeliveryMin)
          : db.settings.freeDeliveryMin,
      pixKey:
        typeof incoming.pixKey === 'string' ? incoming.pixKey.trim() : db.settings.pixKey,
      pixHolder:
        typeof incoming.pixHolder === 'string'
          ? incoming.pixHolder.trim()
          : db.settings.pixHolder,
      pixDiscountPercent:
        Number.isFinite(Number(incoming.pixDiscountPercent)) &&
        Number(incoming.pixDiscountPercent) >= 0 &&
        Number(incoming.pixDiscountPercent) <= 50
          ? Number(incoming.pixDiscountPercent)
          : db.settings.pixDiscountPercent,
      gospelEnabled:
        typeof incoming.gospelEnabled === 'boolean'
          ? incoming.gospelEnabled
          : db.settings.gospelEnabled,
      gospelAutoplayOnClick:
        typeof incoming.gospelAutoplayOnClick === 'boolean'
          ? incoming.gospelAutoplayOnClick
          : db.settings.gospelAutoplayOnClick,
      gospelTrackTitle:
        typeof incoming.gospelTrackTitle === 'string'
          ? incoming.gospelTrackTitle.trim()
          : db.settings.gospelTrackTitle,
      gospelTrackArtist:
        typeof incoming.gospelTrackArtist === 'string'
          ? incoming.gospelTrackArtist.trim()
          : db.settings.gospelTrackArtist,
      gospelCustomAudioUrl:
        typeof incoming.gospelCustomAudioUrl === 'string'
          ? incoming.gospelCustomAudioUrl.trim()
          : db.settings.gospelCustomAudioUrl,
      ownerPin: nextPin,
    };

    db.settings = updated;
    writeDb(db);
    res.json({ settings: sanitizePublicSettings(updated) });
  });

  app.put('/api/categories', requireOwner, (req, res) => {
    const db = readDb();
    const list = req.body?.categories;
    if (!Array.isArray(list)) {
      res.status(400).json({ error: 'Lista de categorias inválida.' });
      return;
    }
    const cleaned: Category[] = list
      .filter((c) => c && typeof c.name === 'string' && c.name.trim())
      .map((c) => ({
        id: String(c.id || c.name)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        name: String(c.name).trim(),
        slug: String(c.slug || c.name)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        description: String(c.description || '').trim(),
      }));
    db.categories = cleaned;
    writeDb(db);
    res.json({ categories: cleaned });
  });

  app.post('/api/products', requireOwner, (req, res) => {
    const db = readDb();
    const body = req.body || {};
    if (!body.name || typeof body.name !== 'string') {
      res.status(400).json({ error: 'Nome do produto é obrigatório.' });
      return;
    }
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      res.status(400).json({ error: 'Preço inválido.' });
      return;
    }
    const newProduct: Product = {
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: body.name.trim(),
      categoryId: String(body.categoryId || db.categories[0]?.id || 'lajes'),
      brand: String(body.brand || 'Linda Lajes').trim(),
      price: Number(price.toFixed(2)),
      unit: String(body.unit || 'Unidade').trim(),
      stock: Math.max(0, Math.floor(Number(body.stock ?? 50))),
      description: String(body.description || '').trim(),
      specs: String(body.specs || '').trim(),
      variants: Array.isArray(body.variants)
        ? body.variants.map((v: unknown) => String(v).trim()).filter(Boolean)
        : ['Padrão'],
      imageUrl: String(body.imageUrl || '').trim(),
      visualKind: body.visualKind || 'ferramenta',
      featured: Boolean(body.featured),
      active: body.active !== false,
    };
    db.products.unshift(newProduct);
    writeDb(db);
    res.status(201).json({ product: newProduct });
  });

  app.put('/api/products/:id', requireOwner, (req, res) => {
    const db = readDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    const existing = db.products[idx];
    const body = req.body || {};
    const price = body.price !== undefined ? Number(body.price) : existing.price;
    if (!Number.isFinite(price) || price < 0) {
      res.status(400).json({ error: 'Preço inválido.' });
      return;
    }
    const updated: Product = {
      ...existing,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
      categoryId:
        typeof body.categoryId === 'string' ? body.categoryId : existing.categoryId,
      brand: typeof body.brand === 'string' ? body.brand.trim() : existing.brand,
      price: Number(price.toFixed(2)),
      unit: typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : existing.unit,
      stock:
        body.stock !== undefined
          ? Math.max(0, Math.floor(Number(body.stock)))
          : existing.stock,
      description:
        typeof body.description === 'string' ? body.description.trim() : existing.description,
      specs: typeof body.specs === 'string' ? body.specs.trim() : existing.specs,
      variants: Array.isArray(body.variants)
        ? body.variants.map((v: unknown) => String(v).trim()).filter(Boolean)
        : existing.variants,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl.trim() : existing.imageUrl,
      visualKind: body.visualKind || existing.visualKind,
      featured: typeof body.featured === 'boolean' ? body.featured : existing.featured,
      active: typeof body.active === 'boolean' ? body.active : existing.active,
    };
    db.products[idx] = updated;
    writeDb(db);
    res.json({ product: updated });
  });

  app.delete('/api/products/:id', requireOwner, (req, res) => {
    const db = readDb();
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== req.params.id);
    if (db.products.length === before) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    writeDb(db);
    res.json({ ok: true });
  });

  app.post('/api/upload', requireOwner, (req, res) => {
    try {
      const { filename, dataUrl } = req.body || {};
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
        res.status(400).json({ error: 'Arquivo inválido.' });
        return;
      }
      const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Formato base64 inválido.' });
        return;
      }
      const mime = match[1];
      const base64Data = match[2];
      const allowedExt: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'audio/mpeg': '.mp3',
        'audio/mp3': '.mp3',
        'audio/wav': '.wav',
        'audio/ogg': '.ogg',
        'audio/mp4': '.m4a',
      };
      const ext = allowedExt[mime];
      if (!ext) {
        res.status(400).json({ error: 'Tipo de arquivo não suportado.' });
        return;
      }
      const safeBase = String(filename || 'arquivo')
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      const outName = `${safeBase}_${Date.now()}${ext}`;
      const outPath = path.resolve(UPLOADS_DIR, outName);
      fs.writeFileSync(outPath, Buffer.from(base64Data, 'base64'));
      res.status(201).json({ url: `/uploads/${outName}` });
    } catch {
      res.status(500).json({ error: 'Erro ao salvar arquivo enviado.' });
    }
  });

  app.get('/api/orders', (req, res) => {
    const db = readDb();
    const ownerPin = String(req.headers['x-owner-pin'] || '').trim();
    if (ownerPin && ownerPin === db.settings.ownerPin) {
      res.json({ orders: db.orders });
      return;
    }
    const queryCode = String(req.query.code || '').trim().toUpperCase();
    const queryPhone = String(req.query.phone || '').replace(/\D/g, '');
    if (!queryCode && !queryPhone) {
      res.json({ orders: [] });
      return;
    }
    const matching = db.orders.filter((order) => {
      const codeMatch = queryCode && order.code.toUpperCase() === queryCode;
      const phoneDigits = order.customerPhone.replace(/\D/g, '');
      const phoneMatch = queryPhone && queryPhone.length >= 6 && phoneDigits.includes(queryPhone);
      return codeMatch || phoneMatch;
    });
    res.json({ orders: matching });
  });

  app.post('/api/orders', (req, res) => {
    const db = readDb();
    const body = req.body || {};
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const deliveryType = body.deliveryType === 'retirada' ? 'retirada' : 'entrega';
    const address = String(body.address || '').trim();
    const neighborhood = String(body.neighborhood || '').trim();
    const notes = String(body.notes || '').trim();
    const paymentMethod: PaymentMethod =
      body.paymentMethod === 'cartao' || body.paymentMethod === 'dinheiro'
        ? body.paymentMethod
        : 'pix';

    if (!customerName || !customerPhone) {
      res.status(400).json({ error: 'Nome e telefone/WhatsApp são obrigatórios.' });
      return;
    }
    if (deliveryType === 'entrega' && !address) {
      res.status(400).json({ error: 'Informe o endereço de entrega da obra.' });
      return;
    }

    const requestedItems = Array.isArray(body.items) ? body.items : [];
    if (requestedItems.length === 0) {
      res.status(400).json({ error: 'O carrinho está vazio.' });
      return;
    }

    const orderItems: OrderItem[] = [];
    for (const item of requestedItems) {
      const product = db.products.find((p) => p.id === item.productId && p.active);
      if (!product) {
        res.status(400).json({ error: 'Um dos produtos selecionados não está disponível.' });
        return;
      }
      const qty = Math.max(1, Math.min(9999, Number(item.quantity) || 1));
      const subtotal = Number((product.price * qty).toFixed(2));
      orderItems.push({
        productId: product.id,
        name: product.name,
        brand: product.brand,
        unit: product.unit,
        variant: String(item.variant || product.variants[0] || 'Padrão'),
        unitPrice: product.price,
        quantity: qty,
        subtotal,
      });
    }

    const subtotal = 0;
    const deliveryFee = 0;
    const discount = 0;
    const total = 0;

    const orderNum = 1040 + db.orders.length + 1;
    const code = `LL-${orderNum}`;
    const pixCode =
      paymentMethod === 'pix'
        ? generatePixPayload(db.settings.pixKey, db.settings.pixHolder, code)
        : undefined;

    const newOrder: Order = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      createdAt: new Date().toISOString(),
      customerName,
      customerPhone,
      deliveryType,
      address: deliveryType === 'retirada' ? 'Retirada na Loja' : address,
      neighborhood: deliveryType === 'retirada' ? 'Balcão' : neighborhood,
      notes,
      paymentMethod,
      installments:
        paymentMethod === 'cartao'
          ? Math.max(1, Math.min(12, Number(body.installments) || 1))
          : undefined,
      changeFor:
        paymentMethod === 'dinheiro' && Number(body.changeFor) > 0
          ? Number(body.changeFor)
          : undefined,
      pixCode,
      subtotal,
      deliveryFee,
      discount,
      total,
      status: 'pendente',
      paymentStatus: 'aguardando',
      items: orderItems,
    };

    // Deduct stock gracefully
    for (const oi of orderItems) {
      const prod = db.products.find((p) => p.id === oi.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - oi.quantity);
      }
    }

    db.orders.unshift(newOrder);
    writeDb(db);
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id/status', requireOwner, (req, res) => {
    const db = readDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    const validStatuses: OrderStatus[] = [
      'pendente',
      'confirmado',
      'separacao',
      'entrega',
      'concluido',
      'cancelado',
    ];
    if (req.body?.status && validStatuses.includes(req.body.status)) {
      order.status = req.body.status;
    }
    if (req.body?.paymentStatus === 'pago' || req.body?.paymentStatus === 'aguardando') {
      order.paymentStatus = req.body.paymentStatus;
    }
    writeDb(db);
    res.json({ order });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Servidor Loja Linda Lajes ativo na porta ${port}`);
  });
}

startServer();
