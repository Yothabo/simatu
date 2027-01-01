import './MoodboardCanvas.css';
import React from 'react';
import type { RefObject } from 'react';
import type { MoodboardItem } from '../model/moodboard.types';
import MoodboardTile from './MoodboardTile';

interface MoodboardCanvasProps {
  boardRef: RefObject<HTMLDivElement>;
  items: MoodboardItem[];
  marketItems: MoodboardItem[];
  boardRows: number;
  boardColumns: number;
  tileWidth: number;
  tileHeight: number;
  gap: number;
  borderRadius: number;
  position: { x: number; y: number };
  showLabels: boolean;
  interactive: boolean;
  subcategoryBoard: boolean;
  onTileClick: (item: MoodboardItem) => void;
}

const MoodboardCanvas: React.FC<MoodboardCanvasProps> = ({
  boardRef, items, marketItems, boardRows, boardColumns, tileWidth, tileHeight,
  gap, borderRadius, position, showLabels, interactive, subcategoryBoard, onTileClick,
}) => (
  <div
    ref={boardRef}
    className="kinetic-moodboard__board"
    style={{
      width: boardColumns * tileWidth + (boardColumns - 1) * gap,
      height: boardRows * tileHeight + (boardRows - 1) * gap,
      gridTemplateColumns: `repeat(${boardColumns}, ${tileWidth}px)`,
      gridTemplateRows: `repeat(${boardRows}, ${tileHeight}px)`,
      gap,
      transform: `translate3d(${position.x}px,${position.y}px,0)`,
    }}
  >
    {items.map((item, index) => {
      const parent = marketItems.find((market) => market.id === item.id || item.id.startsWith(market.id + '-'));
      const categorySlug = item.destination?.categorySlug || (parent ? (parent.id === 'spaces' ? 'home-living' : parent.id) : '');
      const subcategorySlug = item.destination?.subcategorySlug || (parent && item.id !== parent.id ? item.id.slice(parent.id.length + 1) : '');
      const row = item.position?.row ?? Math.floor(index / boardColumns);
      const column = item.position?.column ?? index % boardColumns;
      const rowSpan = item.shape?.rows ?? 1;
      const columnSpan = item.shape?.columns ?? 1;
      return (
        <MoodboardTile
          key={item.id + '-' + index}
          item={item}
          index={index}
          categorySlug={categorySlug}
          subcategorySlug={subcategorySlug}
          row={row}
          column={column}
          rowSpan={rowSpan}
          columnSpan={columnSpan}
          boardRows={boardRows}
          boardColumns={boardColumns}
          tileWidth={tileWidth}
          tileHeight={tileHeight}
          borderRadius={borderRadius}
          showLabel={showLabels}
          interactive={interactive}
          subcategoryBoard={subcategoryBoard}
          onClick={() => onTileClick(item)}
        />
      );
    })}
  </div>
);

export default React.memo(MoodboardCanvas);
