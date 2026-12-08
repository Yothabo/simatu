import Modal from '../../../shared/components/Modal';
import { formatPrice } from '../../../shared/utilities/formatPrice';
import type { AdminRow } from '../types/admin.types';

type Props = { product: AdminRow | null; onClose: () => void; onEdit: (product: AdminRow) => void; onHide: (product: AdminRow) => void; onShow: (product: AdminRow) => void; onDelete: (product: AdminRow) => void };

export default function AdminProductDetailsModal({ product, onClose, onEdit, onHide, onShow, onDelete }: Props) {
  if (!product) return null;
  return (
    <Modal isOpen={!!product} onClose={onClose} maxWidth="max-w-xl">
      <div className="max-h-[85vh] overflow-y-auto p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-wider text-[#4d4d4d]/50">Product details</p><h2 className="mt-1 text-xl font-semibold text-[#4d4d4d]">{product.name}</h2></div><button type="button" onClick={onClose} aria-label="Close product details" className="h-10 w-10 shrink-0 text-xl text-[#4d4d4d]">×</button></div>
        <div className="mt-6 flex h-52 items-center justify-center overflow-hidden bg-[#f5f5f5]">{product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-contain p-4" /> : <span className="text-sm text-[#4d4d4d]/40">No product image</span>}</div>
        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Price</dt><dd className="mt-1 text-[#4d4d4d]">{formatPrice(product.price)}</dd></div>
          <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Status</dt><dd className="mt-1 text-[#4d4d4d]">{product.is_active ? 'Active' : 'Inactive'}</dd></div>
          <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Category</dt><dd className="mt-1 text-[#4d4d4d]">{product.category}</dd></div>
          <div><dt className="text-xs uppercase text-[#4d4d4d]/50">Subcategory</dt><dd className="mt-1 text-[#4d4d4d]">{product.subcategory || '—'}</dd></div>
        </dl>
        <div className="mt-5"><h3 className="text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Description</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#4d4d4d]">{product.description || 'No description provided.'}</p></div>
        <div className="mt-7 flex flex-wrap gap-2">
          <button type="button" onClick={() => { onClose(); onEdit(product); }} className="h-11 flex-1 bg-[#4d4d4d] px-4 text-sm font-semibold text-white">Edit product</button>
          <button type="button" onClick={() => { onClose(); product.is_active ? onHide(product) : onShow(product); }} className="h-11 flex-1 border border-[#4d4d4d]/20 px-4 text-sm text-[#4d4d4d]">{product.is_active ? 'Hide product' : 'Reactivate product'}</button>
          <button type="button" onClick={() => { onClose(); onDelete(product); }} className="h-11 border border-red-200 px-4 text-sm text-red-600">Delete</button>
        </div>
      </div>
    </Modal>
  );
}
