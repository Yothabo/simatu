import { useState } from 'react';
import { AdminSectionHeader } from '../../../../design-system/components';
import { SECTIONS } from './constants';
import { useInventoryData, useStockAction } from './hooks';
import {
  InventoryOverviewSection,
  InventoryStockSection,
} from './sections';
import InventoryPageHeader from './InventoryPageHeader';
import InventorySectionNavigation from './InventorySectionNavigation';
import StockActionModal from './shared/StockActionModal';
import type { InventoryProps, InventorySection } from './types';

export default function AdminInventory({
  storefrontFilter,
  accessToken,
  userId,
}: InventoryProps) {
  const [section, setSection] = useState<InventorySection>('overview');

  const {
    inventory,
    movements,
    isLoading,
    loadError,
    stockSummary,
    refreshInventory,
    applyInventoryResponse,
    setLoadError,
  } = useInventoryData({ storefrontFilter, accessToken, userId });

  const stock = useStockAction({
    inventory,
    storefrontFilter,
    accessToken,
    applyInventoryResponse,
    setLoadError,
  });
  const activeSection = SECTIONS.find((item) => item.id === section)!;

  return (
    <section className="flex w-full flex-col" style={{ gap: 'var(--admin-space-xl)' }}>
      <InventoryPageHeader
        inventory={inventory}
        isLoading={isLoading}
        loadError={loadError}
        onRefresh={refreshInventory}
      />

      <InventorySectionNavigation section={section} onSectionChange={setSection} />

      <AdminSectionHeader
        title={activeSection.label}
        description={activeSection.description}
      />

      {loadError && (
        <p
          role="alert"
          className="rounded-lg border p-3 text-sm"
          style={{
            background: 'var(--admin-page)',
            borderColor: 'var(--admin-border-subtle)',
            color: 'var(--admin-text-primary)',
          }}
        >
          {loadError}
        </p>
      )}

      {section === 'overview' && (
        <InventoryOverviewSection
          inventory={inventory}
          movements={movements}
          stockSummary={stockSummary}
          isLoading={isLoading}
          loadError={loadError}
        />
      )}
      {section === 'stock' && (
        <InventoryStockSection
          inventory={inventory}
          stockSummary={stockSummary}
          isLoading={isLoading}
          loadError={loadError}
          onReceive={stock.openReceive}
          onAdjust={stock.openAdjust}
        />
      )}

      <StockActionModal
        stockAction={stock.stockAction}
        inventory={inventory}
        selectedProductId={stock.selectedProductId}
        setSelectedProductId={stock.setSelectedProductId}
        quantity={stock.quantity}
        setQuantity={stock.setQuantity}
        reason={stock.reason}
        setReason={stock.setReason}
        adjustmentDirection={stock.adjustmentDirection}
        setAdjustmentDirection={stock.setAdjustmentDirection}
        isSubmitting={stock.isSubmitting}
        submitError={stock.submitError}
        selectedProduct={stock.selectedProduct}
        onClose={stock.close}
        onSubmit={stock.handleSubmit}
      />
    </section>
  );
}
