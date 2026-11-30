import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import type { Category, Product } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductModalProps {
  product: Product | null;
  category?: Category;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, variant: string) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  category,
  onClose,
  onAddToCart,
}) => {
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] || 'Padrão');
      setQuantity(1);
    }
  }, [product]);

  if (!product) return null;

  const outOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-zinc-50 border-b md:border-b-0 md:border-r border-zinc-200 flex items-center justify-center min-h-[260px] md:min-h-[420px]">
          <ProductVisual
            imageUrl={product.imageUrl}
            visualKind={product.visualKind}
            name={product.name}
            brand={product.brand}
            className="w-full h-full min-h-[260px]"
          />
        </div>

        <div className="p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs font-medium text-zinc-500">
                <span>{category?.name || 'Material de Construção'}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-zinc-700 font-semibold">{product.brand}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar detalhes do produto"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2
              id="product-modal-title"
              className="text-2xl font-bold text-zinc-900 mt-2 leading-snug"
            >
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-sm font-bold text-red-600">
                Unidade de venda: {product.unit}
              </span>
              <span className="text-xs text-zinc-500">· Orçamento no pedido</span>
            </div>

            <p className="mt-3 text-sm text-zinc-600 leading-relaxed">
              {product.description}
            </p>

            {product.specs && (
              <p className="mt-3 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-2">
                {product.specs}
              </p>
            )}

            {product.variants.length > 0 && (
              <div className="mt-4">
                <span className="block text-xs font-semibold text-zinc-700 mb-2">
                  Opção / Medida / Cor
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = selectedVariant === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-white text-zinc-700 border-zinc-300 hover:border-zinc-900'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        <span>{variant}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-zinc-200 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-600">
              <span>
                Disponibilidade:{' '}
                <strong className={outOfStock ? 'text-red-600' : 'text-zinc-900'}>
                  {outOfStock ? 'Esgotado no momento' : `${product.stock} em estoque`}
                </strong>
              </span>
              <span className="font-semibold text-zinc-900 tabular-nums">
                Qtd: {quantity} ({product.unit})
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-zinc-300 rounded-lg bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="p-2.5 text-zinc-700 hover:bg-zinc-100 rounded-l-lg transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, product.stock)}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-14 text-center text-sm font-semibold tabular-nums focus:outline-none"
                  aria-label="Quantidade"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Aumentar quantidade"
                  className="p-2.5 text-zinc-700 hover:bg-zinc-100 rounded-r-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(product, quantity, selectedVariant || product.variants[0] || 'Padrão');
                  onClose();
                }}
                className="flex-1 py-3 px-5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-zinc-300 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{outOfStock ? 'Indisponível' : 'Adicionar ao Carrinho'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
