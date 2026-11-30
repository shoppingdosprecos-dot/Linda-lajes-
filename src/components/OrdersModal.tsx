import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, PackageCheck, Search, X } from 'lucide-react';
import {
  subscribeCustomerOrders,
  updateOrderStatusInFirestore,
} from '../services/firebaseStore.ts';
import type { Order, OrderStatus } from '../types.ts';
import { formatDateTime } from '../utils/format.ts';

interface OrdersModalProps {
  open: boolean;
  user: User | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onClose: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendente: 'Aguardando Confirmação',
  confirmado: 'Pedido Confirmado',
  separacao: 'Em Separação no Depósito',
  entrega: 'Saiu para Entrega',
  concluido: 'Entregue / Concluído',
  cancelado: 'Cancelado',
};

const STATUS_STYLES: Record<OrderStatus, string> = {
  pendente: 'bg-yellow-100 text-zinc-900 border-yellow-300',
  confirmado: 'bg-zinc-100 text-zinc-900 border-zinc-300',
  separacao: 'bg-yellow-300 text-zinc-950 border-yellow-400',
  entrega: 'bg-red-50 text-red-700 border-red-200',
  concluido: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelado: 'bg-zinc-200 text-zinc-600 border-zinc-300',
};

export const OrdersModal: React.FC<OrdersModalProps> = ({
  open,
  user,
  onOpenAuth,
  onClose,
}) => {
  const [queryText, setQueryText] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !user || !user.emailVerified) {
      setOrders([]);
      return;
    }
    setLoading(true);
    const unsub = subscribeCustomerOrders(user.uid, (list) => {
      setOrders(list);
      setLoading(false);
    });
    return () => unsub();
  }, [open, user]);

  const filteredOrders = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  }, [orders, queryText]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-modal-title"
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-5 h-5 text-red-600" />
            <h2 id="orders-modal-title" className="text-lg font-bold text-zinc-900">
              Acompanhar Meus Pedidos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de pedidos"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {!user || !user.emailVerified ? (
            <div className="text-center py-10 border border-dashed border-zinc-300 rounded-xl bg-zinc-50 px-6 space-y-4">
              <p className="text-sm font-bold text-zinc-900">
                {!user
                  ? 'Faça seu cadastro ou entre com e-mail e senha para acompanhar seus pedidos'
                  : 'Confirme seu e-mail para liberar o histórico de pedidos'}
              </p>
              <p className="text-xs text-zinc-600 max-w-md mx-auto">
                Por segurança e privacidade dos seus dados de entrega, apenas você e a equipe da loja podem visualizar seus pedidos.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth(user ? 'login' : 'login');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{user ? 'Confirmar E-mail / Conta' : 'Entrar / Fazer Cadastro'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Filtrar por código (ex: LL-1041) ou telefone..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-red-600"
                />
              </div>

              {loading ? (
                <p className="text-sm text-zinc-500 py-8 text-center">Consultando pedidos...</p>
              ) : filteredOrders.length === 0 ? (
                <div className="text-center py-10 border border-dashed border-zinc-200 rounded-xl bg-zinc-50 px-4">
                  <p className="text-sm font-semibold text-zinc-800">
                    Nenhum pedido encontrado na sua conta.
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Seus novos pedidos enviados pelo carrinho aparecerão aqui automaticamente em tempo real.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.id}
                      className="border border-zinc-200 rounded-xl p-4 bg-white space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold text-zinc-900">
                            Pedido #{order.code}
                          </span>
                          <span className="text-xs text-zinc-500 ml-2">
                            {formatDateTime(order.createdAt)}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${
                            STATUS_STYLES[order.status]
                          }`}
                        >
                          {STATUS_LABELS[order.status]}
                        </span>
                      </div>

                      <div className="text-xs text-zinc-600 space-y-1">
                        <p>
                          <strong className="text-zinc-800">Cliente:</strong> {order.customerName} ·{' '}
                          {order.customerPhone}
                        </p>
                        <p>
                          <strong className="text-zinc-800">Entrega:</strong>{' '}
                          {order.deliveryType === 'retirada'
                            ? 'Retirada na Loja'
                            : `${order.address}${order.neighborhood ? ` — ${order.neighborhood}` : ''}`}
                        </p>
                        <p>
                          <strong className="text-zinc-800">Pagamento (PGT):</strong>{' '}
                          {order.paymentMethod === 'pix'
                            ? 'PIX'
                            : order.paymentMethod === 'cartao'
                              ? `Cartão (${order.installments || 1}x)`
                              : 'Dinheiro na Entrega'}{' '}
                          ·{' '}
                          <span
                            className={
                              order.paymentStatus === 'pago'
                                ? 'text-emerald-700 font-semibold'
                                : 'text-amber-700 font-semibold'
                            }
                          >
                            {order.paymentStatus === 'pago' ? 'Pago' : 'Aguardando Pagamento'}
                          </span>
                        </p>
                      </div>

                      <div className="border-t border-zinc-100 pt-2.5 space-y-1">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-xs text-zinc-700">
                            <span>
                              {item.quantity}x {item.name} ({item.variant})
                            </span>
                            <span className="text-zinc-500">{item.unit}</span>
                          </div>
                        ))}
                      </div>

                      {order.status === 'pendente' && (
                        <div className="pt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              void updateOrderStatusInFirestore(order.id, {
                                status: 'cancelado',
                              })
                            }
                            className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                          >
                            Cancelar pedido
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
