"use client";

type Props = {
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  disabled?: boolean;
};

export default function QuantitySelector({ quantity, onAdd, onRemove, disabled = false }: Props) {
  if (quantity === 0) {
    return (
      <button
        onClick={onAdd}
        disabled={disabled}
        aria-label="Add item"
        className="w-8 h-8 bg-gold text-midnight font-bold text-lg flex items-center justify-center hover:bg-[#b8943c] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        +
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onRemove}
        aria-label="Remove one"
        className="w-8 h-8 border border-gold text-gold font-bold text-lg flex items-center justify-center hover:bg-gold/10 transition-colors"
      >
        −
      </button>
      <span className="w-5 text-center font-semibold text-midnight text-sm">{quantity}</span>
      <button
        onClick={onAdd}
        aria-label="Add one more"
        className="w-8 h-8 bg-gold text-midnight font-bold text-lg flex items-center justify-center hover:bg-[#b8943c] transition-colors"
      >
        +
      </button>
    </div>
  );
}
