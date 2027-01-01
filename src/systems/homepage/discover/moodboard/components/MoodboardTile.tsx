import './MoodboardTile.css';
import React from 'react';
import type { CSSProperties } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import SharedImage from '../../../../../shared/components/SharedImage';

interface MoodboardTileProps {
  item: MoodboardItem;
  index: number;
  categorySlug: string;
  subcategorySlug: string;
  row: number;
  column: number;
  rowSpan: number;
  columnSpan: number;
  boardRows: number;
  boardColumns: number;
  tileWidth: number;
  tileHeight: number;
  borderRadius: number;
  showLabel: boolean;
  interactive: boolean;
  subcategoryBoard: boolean;
  onClick: () => void;
}

const MoodboardTile: React.FC<MoodboardTileProps> = ({
  item, index, categorySlug, subcategorySlug, row, column, rowSpan, columnSpan,
  boardRows, boardColumns, tileWidth, tileHeight, borderRadius, showLabel,
  interactive, subcategoryBoard, onClick,
}) => {
  const style = {
    '--discover-row': row,
    width: tileWidth,
    height: tileHeight,
    borderTopLeftRadius: row === 0 || column === 0 ? 0 : borderRadius,
    borderTopRightRadius: row === 0 || column + columnSpan >= boardColumns ? 0 : borderRadius,
    borderBottomLeftRadius: row + rowSpan >= boardRows || column === 0 ? 0 : borderRadius,
    borderBottomRightRadius: row + rowSpan >= boardRows || column + columnSpan >= boardColumns ? 0 : borderRadius,
    gridColumn: `${column + 1} / span ${columnSpan}`,
    gridRow: `${row + 1} / span ${rowSpan}`,
  } as CSSProperties;

  return (
    <button
      type="button"
      className="kinetic-moodboard__tile"
      data-discovery-category={categorySlug}
      data-discovery-subcategory={subcategorySlug}
      data-discovery-tile-key={item.id}
      onClick={onClick}
      aria-label={item.title}
      aria-disabled={subcategoryBoard || !interactive}
      tabIndex={subcategoryBoard ? -1 : undefined}
      disabled={!interactive}
      style={style}
      draggable={false}
    >
      <SharedImage
        src={item.image}
        jxlSrc={item.imageJxl}
        alt={item.alt}
        loading="eager"
        fetchPriority={index < 12 ? 'high' : 'low'}
        decoding="async"
        draggable={false}
        objectPosition={item.objectPosition || 'center'}
      />
      {showLabel && (
        <span className="kinetic-moodboard__label">
          <span className="kinetic-moodboard__category">
            {item.destination?.kind === 'subcategory' ? item.title : item.category}
          </span>
        </span>
      )}
    </button>
  );
};

export default React.memo(MoodboardTile);
