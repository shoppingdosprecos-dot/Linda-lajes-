import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Copy,
  CreditCard,
  LogIn,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  createOrderInFirestore,
  getCustomerProfile,
} from '../services/firebaseStore.ts';
import type { CartItem, Order, PaymentMethod, StoreSettings } from '../types.ts';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  user: User | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onClose: () => void;
  onUpdateQty: (productId: string, variant: string, qty: number) => void;
  onRemoveItem: (productId: string, variant: string) => void;
  onOrderCreated: (order: Order) => void;
}

const DeterministicQrSvg: React.FC<{ value: string }> = ({ value }) => {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false)
    );
    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const center = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[oy + y][ox + x] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inTopLeft = x < 8 && y < 8;
        const inTopRight = x >= size - 8 && y < 8;
        const inBottomLeft = x < 8 && y >= size - 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        hash ^= (x * 31 + y * 17 + 7) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[y][x] = (hash & 3) !== 0;
      }
    }
    return grid;
  }, [value]);

  return (
    <svg
      viewBox="0 0 21 21"
      className="w-40 h-40 mx-auto bg-white p-2 border border-zinc-200 rounded-xl"
      aria-label="QR Code PIX"
    >
      {cells.map((row, y) =>
        row.map((filled, x) =>
          filled ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#18181B" /> : null
        )
      )}
    </svg>
  );
};

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  items,
  settings,
  user,
  onOpenAuth,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [deliveryType, setDeliveryType] = useState<'entrega' | 'retirada'>('entrega');
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [installments, setInstallments] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  React.useEffect(() => {
    if (!user) return;
    if (user.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
    if (user.emailVerified) {
      void getCustomerProfile(user.uid).then((prof) => {
        if (prof?.name && !customerName) setCustomerName(prof.name);
        if (prof?.phone && !customerPhone) setCustomerPhone(prof.phone);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, user?.emailVerified]);

  if (!open) return null;

  const totalUnits = items.reduce((acc, i) => acc + i.quantity, 0);

  const handleClose = () => {
    if (step === 'success') {
      setStep('cart');
      setCreatedOrder(null);
    }
    setErrorMsg('');
    onClose();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!customerName.trim() || customerPhone.trim().length < 4) {
      setErrorMsg('Preencha seu nome e número de WhatsApp.');
      return;
    }
    if (deliveryType === 'entrega' && !address.trim()) {
      setErrorMsg('Informe o endereço completo para entrega.');
      return;
    }

    if (!user || !user.emailVerified) {
      onOpenAuth(user ? 'login' : 'register');
      setErrorMsg(
        user
          ? 'Confirme seu e-mail para enviar o pedido pelo aplicativo ou envie direto pelo WhatsApp.'
          : 'Faça seu cadastro ou login para registrar o pedido pelo aplicativo.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrderInFirestore({
        customerUid: user.uid,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryType,
        address: address.trim(),
        neighborhood: neighborhood.trim(),
        notes: notes.trim(),
        paymentMethod,
        installments: paymentMethod === 'cartao' ? installments : undefined,
        pixKey: settings.pixKey,
        pixHolder: settings.pixHolder,
        items,
      });

      setCreatedOrder(order);
      setStep('success');
      onOrderCreated(order);
    } catch {
      setErrorMsg('Não foi possível enviar o pedido pelo Firebase. Tente novamente ou envie pelo WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPix = async () => {
    if (!createdOrder?.pixCode) return;
    try {
      await navigator.clipboard.writeText(createdOrder.pixCode);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2500);
    } catch {
      setCopiedPix(false);
    }
  };

  const buildWhatsappUrl = (order: Order) => {
    const cleanWa = settings.whatsapp.replace(/\D/g, '') || '5521974464606';
    const itemsText = order.items
      .map((it) => `• ${it.quantity}x ${it.name} (${it.variant}) - ${it.unit}`)
      .join('\n');
    const pgtLabel =
      order.paymentMethod === 'pix'
        ? 'PIX'
        : order.paymentMethod === 'cartao'
          ? `Cartão (${order.installments || 1}x)`
          : 'Dinheiro na Entrega';
    const msg = `Olá *${settings.storeName}*! Acabei de enviar o pedido *#${order.code}*.\n\n*Cliente:* ${order.customerName}\n*Entrega:* ${order.address}\n*Pagamento (PGT):* ${pgtLabel}\n\n*Itens solicitados:*\n${itemsText}`;
    return `https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`;
  };

  const buildDirectCartWhatsappUrl = () => {
    const cleanWa = settings.whatsapp.replace(/\D/g, '') || '5521974464606';
    const itemsText = items
      .map((it) => `• ${it.quantity}x ${it.product.name} (${it.selectedVariant}) - ${it.product.unit}`)
      .join('\n');
    const pgtLabel =
      paymentMethod === 'pix'
        ? 'PIX'
        : paymentMethod === 'cartao'
          ? `Cartão (${installments}x)`
          : 'Dinheiro na Entrega';
    const msg = `Olá *${settings.storeName}*! Gostaria de fazer este pedido:\n\n*Cliente:* ${customerName || 'Não informado'}\n*WhatsApp:* ${customerPhone || 'Não informado'}\n*Recebimento:* ${deliveryType === 'retirada' ? 'Retirar na Loja' : address || 'Entrega na obra'}\n*Pagamento (PGT):* ${pgtLabel}\n\n*Itens:*\n${itemsText}`;
    return `https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/60 backdrop-blur-xs"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Carrinho e Pagamento"
    >
      <div
        className="bg-white w-full max-w-lg h-full flex flex-col border-l border-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="Voltar ao carrinho"
                className="p-1.5 rounded-lg text-zinc-600 hover:bg-zinc-100 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <ShoppingBag className="w-5 h-5 text-red-600" />
            <h2 className="text-lg font-bold text-zinc-900">
              {step === 'cart'
                ? 'Seu Carrinho'
                : step === 'checkout'
                  ? 'Finalizar Pedido e PGT'
                  : 'Pedido Confirmado'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar carrinho"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <p className="text-base font-semibold text-zinc-900">
                    Seu carrinho está vazio
                  </p>
                  <p className="text-sm text-zinc-500 max-w-xs mx-auto">
                    Adicione lajes pré-montadas, tintas, cimentos, areia, pedra ou ferramentas do catálogo.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-xs text-zinc-800 flex items-center gap-2.5">
                    <Truck className="w-4 h-4 text-red-600 shrink-0" />
                    <span>
                      Entrega rápida com frota própria no local da sua obra ou retirada no depósito.
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-200">
                    {items.map((item) => (
                      <div
                        key={`${item.product.id}-${item.selectedVariant}`}
                        className="py-4 flex gap-3.5 items-start"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-zinc-500">{item.product.brand}</p>
                          <h3 className="text-sm font-bold text-zinc-900 leading-snug">
                            {item.product.name}
                          </h3>
                          <p className="text-xs text-zinc-600 mt-0.5">
                            Opção: {item.selectedVariant} · Unidade: {item.product.unit}
                          </p>

                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="inline-flex items-center border border-zinc-300 rounded-lg">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQty(
                                    item.product.id,
                                    item.selectedVariant,
                                    item.quantity - 1
                                  )
                                }
                                aria-label="Diminuir"
                                className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-l-lg cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQty(
                                    item.product.id,
                                    item.selectedVariant,
                                    item.quantity + 1
                                  )
                                }
                                aria-label="Aumentar"
                                className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-r-lg cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onRemoveItem(item.product.id, item.selectedVariant)
                              }
                              className="text-xs text-zinc-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums text-xs font-bold text-zinc-700 shrink-0">
                          {item.quantity}x
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-5">
              {errorMsg && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3.5 py-2.5 rounded-lg">
                  {errorMsg}
                </div>
              )}

              <div>
                <span className="block text-xs font-bold text-zinc-700 mb-2">
                  Tipo de Recebimento
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('entrega')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      deliveryType === 'entrega'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-zinc-700 border-zinc-300'
                    }`}
                  >
                    Entrega na Obra
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('retirada')}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      deliveryType === 'retirada'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-zinc-700 border-zinc-300'
                    }`}
                  >
                    Retirar na Loja
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: João da Silva"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    WhatsApp / Telefone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>

              {deliveryType === 'entrega' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Endereço Completo da Obra / Casa *
                    </label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Rua, número e ponto de referência"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Bairro / Cidade
                    </label>
                    <input
                      type="text"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Ex: Centro"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Observações (medidas da laje, horário de entrega)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Laje para vão de 3,80m · Entregar na parte da manhã"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="pt-2 border-t border-zinc-200">
                <span className="block text-xs font-bold text-zinc-700 mb-2">
                  Sistema de Pagamento (PGT)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pix')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'pix'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    <QrCode className="w-4 h-4 mb-1.5" />
                    <div className="text-xs font-bold">PIX</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Instantâneo</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cartao')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'cartao'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 mb-1.5" />
                    <div className="text-xs font-bold">Cartão</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Crédito / Débito</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('dinheiro')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'dinheiro'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    <Banknote className="w-4 h-4 mb-1.5" />
                    <div className="text-xs font-bold">Dinheiro</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Na entrega</div>
                  </button>
                </div>

                {paymentMethod === 'pix' && (
                  <div className="mt-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-700">
                    Ao confirmar o pedido, exibiremos a chave PIX e o QR Code da loja para você efetuar o pagamento.
                  </div>
                )}

                {paymentMethod === 'cartao' && (
                  <div className="mt-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200 space-y-2">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Parcelas (Maquininha na Entrega ou Balcão)
                    </label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                    >
                      {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
                        <option key={n} value={n}>
                          {n === 1 ? 'À vista (Débito ou 1x Crédito)' : `Parcelado em ${n}x`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {paymentMethod === 'dinheiro' && (
                  <div className="mt-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-700">
                    Pagamento direto em espécie no recebimento dos materiais ou na loja.
                  </div>
                )}
              </div>
            </form>
          )}

          {step === 'success' && createdOrder && (
            <div className="space-y-5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">
                    Pedido #{createdOrder.code} Confirmado!
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Recebemos seu pedido e nossa equipe já está separando os materiais. Guarde o código{' '}
                    <strong className="font-mono">{createdOrder.code}</strong> para acompanhar.
                  </p>
                </div>
              </div>

              {createdOrder.paymentMethod === 'pix' && createdOrder.pixCode && (
                <div className="border border-zinc-200 rounded-xl p-4 bg-zinc-50 space-y-3 text-center">
                  <p className="text-xs font-bold text-zinc-900">
                    Pague via PIX — Chave: {settings.pixKey}
                  </p>
                  <DeterministicQrSvg value={createdOrder.pixCode} />
                  <div className="bg-white border border-zinc-200 rounded-lg p-2 text-[11px] font-mono text-zinc-600 break-all max-h-20 overflow-y-auto">
                    {createdOrder.pixCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    className="w-full py-2.5 px-4 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>{copiedPix ? 'Código PIX Copiado!' : 'Copiar Código PIX (Copia e Cola)'}</span>
                  </button>
                </div>
              )}

              <div className="border border-zinc-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="font-bold text-zinc-900 text-sm mb-2">Resumo do Pedido</div>
                {createdOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-zinc-700">
                    <span>
                      {item.quantity}x {item.name} ({item.variant})
                    </span>
                    <span className="text-zinc-500">{item.unit}</span>
                  </div>
                ))}
              </div>

              <a
                href={buildWhatsappUrl(createdOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Enviar Pedido no WhatsApp</span>
              </a>
            </div>
          )}
        </div>

        {step !== 'success' && items.length > 0 && (
          <div className="p-6 border-t border-zinc-200 bg-zinc-50 space-y-3">
            <div className="space-y-1 text-xs text-zinc-600">
              <div className="flex justify-between">
                <span>Itens no pedido</span>
                <span className="font-mono tabular-nums font-semibold text-zinc-900">
                  {totalUnits} unidade(s)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Modalidade</span>
                <span className="font-semibold text-zinc-900">
                  {deliveryType === 'retirada' ? 'Retirar na Loja' : 'Entrega na Obra'}
                </span>
              </div>
            </div>

              {(!user || !user.emailVerified) && step === 'checkout' && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-amber-950">
                  <span>
                    {!user
                      ? 'Faça cadastro ou login para salvar o pedido na sua conta.'
                      : 'Confirme seu e-mail para liberar o envio pelo Firebase.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth(user ? 'login' : 'register')}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{user ? 'Verificar' : 'Cadastrar / Entrar'}</span>
                  </button>
                </div>
              )}

              {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3.5 px-5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Ir para Pagamento (PGT) e Entrega
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-zinc-400 text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Enviando Pedido...'
                    : user && user.emailVerified
                      ? 'Confirmar Pedido'
                      : 'Cadastrar / Entrar e Confirmar Pedido'}
                </button>
                <a
                  href={buildDirectCartWhatsappUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Ou Enviar Lista Direto no WhatsApp</span>
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
