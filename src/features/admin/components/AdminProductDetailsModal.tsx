import Modal from '../../../shared/components/Modal';
import { formatPrice } from '../../../shared/utilities/formatPrice';
import type { AdminRow } from '../types/admin.types';
import type { AdminProductAttribute } from './product-form/types';

type Props = { product: AdminRow | null; onClose: () => void; onEdit: (product: AdminRow) => void; onHide: (product: AdminRow) => void; onShow: (product: AdminRow) => void; onDelete: (product: AdminRow) => void };

function formatAttributeValue(value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function AttributeList({ attributes, title }: { attributes: AdminProductAttribute[]; title: string }) {
  if (!attributes.length) return null;
  return (
    <section className="mt-6">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/55">{title}</h3>
      <dl className="mt-3 divide-y divide-[#4d4d4d]/10 border-y border-[#4d4d4d]/10">
        {attributes.map((attribute) => {
          const verificationRequired = attribute.validation?.verifiedOnly === true;
          const verificationLabel = attribute.verification_decision === 'verified'
            ? 'Verified'
            : attribute.verification_decision === 'rejected'
              ? 'Rejected'
              : verificationRequired ? 'Awaiting verification' : 'Recorded';
          return (
            <div key={attribute.attribute_key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 py-3 text-sm">
              <dt className="text-[#4d4d4d]/65">{attribute.label || attribute.attribute_key}</dt>
              <dd className="m-0 break-words text-right text-[#4d4d4d]">
                <span>{formatAttributeValue(attribute.value)}{attribute.unit ? ' ' + attribute.unit : ''}</span>
                <span className="mt-1 block text-[10px] uppercase tracking-wide text-[#4d4d4d]/45">{verificationLabel}</span>
                {attribute.evidence_reference && <a className="mt-1 inline-block text-xs underline" href={attribute.evidence_reference} target="_blank" rel="noreferrer">Review evidence</a>}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export default function AdminProductDetailsModal({ product, onClose, onEdit, onHide, onShow, onDelete }: Props) {
  if (!product) return null;
  const attributes = product.attributes || [];
  const variants = product.variants || [];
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
        <div className="mt-5"><h3 className="text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Public description</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#4d4d4d]">{product.public_description || 'No customer description provided.'}</p></div>
        {product.description && <div className="mt-5"><h3 className="text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/50">Internal notes · Admin only</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#4d4d4d]">{product.description}</p></div>}
        <AttributeList attributes={attributes} title="Product attributes · Admin view" />
        {variants.map((variant) => (
          <div key={variant.id || variant.sku} className="mt-6 rounded border border-[#4d4d4d]/10 p-3">
            <div className="flex flex-wrap justify-between gap-2 text-sm font-medium text-[#4d4d4d]"><span>{variant.name || variant.sku}</span><span>{formatPrice(variant.price)}</span></div>
            <AttributeList attributes={variant.attributes || []} title="Variant specifications" />
          </div>
        ))}
        <div className="mt-7 flex flex-wrap gap-2">
          <button type="button" onClick={() => { onClose(); onEdit(product); }} className="h-11 flex-1 bg-[#4d4d4d] px-4 text-sm font-semibold text-white">Edit product</button>
          <button type="button" onClick={() => { onClose(); product.is_active ? onHide(product) : onShow(product); }} className="h-11 flex-1 border border-[#4d4d4d]/20 px-4 text-sm text-[#4d4d4d]">{product.is_active ? 'Hide product' : 'Reactivate product'}</button>
          <button type="button" onClick={() => { onClose(); onDelete(product); }} className="h-11 border border-red-200 px-4 text-sm text-red-600">Delete</button>
        </div>
      </div>
    </Modal>
  );
}
