type OrderDetailsFooterProps = {
  onClose: () => void;
};

export default function OrderDetailsFooter({ onClose }: OrderDetailsFooterProps) {
  return (
    <div
      className="flex"
      style={{
        padding: 'var(--admin-space-md) var(--admin-space-lg)',
        borderTop: '1px solid var(--admin-border-subtle)',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={onClose}
        style={{
          width: '100%',
          height: '44px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'var(--ds-radius-xl)',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: 'var(--admin-text-primary)',
          backgroundColor: 'var(--admin-text-primary)',
          color: 'var(--admin-bg)',
          fontSize: 'var(--admin-size-supporting)',
          fontWeight: 'var(--admin-weight-medium)',
          cursor: 'pointer',
        }}
      >
        Close
      </button>
    </div>
  );
}
