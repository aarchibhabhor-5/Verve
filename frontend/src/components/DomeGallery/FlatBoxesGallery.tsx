'use client';

import React, { useMemo } from 'react';
import './FlatBoxesGallery.css';

const BOX_PALETTES = [
  { bg: '#FFFDF9', accent: '#5E1015', tag: 'D2C CAMPAIGN' },
  { bg: '#FAF6EE', accent: '#173020', tag: 'CREATOR VAULT' },
  { bg: '#FFF4DD', accent: '#B8780E', tag: 'ESCROW ACTIVE' },
  { bg: '#F8ECEE', accent: '#881A20', tag: 'VIDEO REVIEW' },
  { bg: '#E8F1EC', accent: '#173020', tag: 'COMPLIANCE' },
  { bg: '#F0EBE1', accent: '#453E3B', tag: 'SPONSORSHIP' },
  { bg: '#FFF8F0', accent: '#D48F19', tag: 'VERIFIED' },
  { bg: '#F2EFEB', accent: '#1C1715', tag: 'RESERVE LEDGER' },
];

interface BoxData {
  id: string;
  num: string;
  tag: string;
  bg: string;
  accent: string;
}

export default function FlatBoxesGallery() {
  // Generate 7-8 dense rows of smaller boxes for a rich, expansive mosaic
  const rows = useMemo(() => {
    let counter = 1;
    return [0, 1, 2, 3, 4, 5, 6, 7].map(() => {
      const items: BoxData[] = [];
      for (let i = 0; i < 18; i++) {
        const pal = BOX_PALETTES[(counter - 1) % BOX_PALETTES.length];
        items.push({
          id: `box-${counter}`,
          num: String(counter).padStart(2, '0'),
          tag: pal.tag,
          bg: pal.bg,
          accent: pal.accent,
        });
        counter++;
      }
      return items;
    });
  }, []);

  return (
    <div className="flat-boxes-container">
      {/* Dense Flat Mosaic with Alternating Conveyor Drift */}
      <div className="flat-boxes-track-wrapper">
        {rows.map((rowBoxes, rIdx) => {
          const isReverse = rIdx % 2 === 1;
          // Staggered speed per row for natural organic parallax movement
          const speeds = ['36s', '44s', '32s', '48s', '38s', '42s', '34s', '46s'];
          const duration = speeds[rIdx % speeds.length];

          return (
            <div
              key={rIdx}
              className={`flat-boxes-row ${isReverse ? 'row-reverse' : 'row-forward'}`}
              style={{ animationDuration: duration }}
            >
              {/* Duplicate set for seamless infinite loop */}
              {[...rowBoxes, ...rowBoxes].map((box, bIdx) => (
                <div
                  key={`${box.id}-${bIdx}`}
                  className="flat-box-item"
                  style={{ backgroundColor: box.bg }}
                >
                  <div className="flat-box-inner">
                    <div
                      className="flat-box-circle"
                      style={{ backgroundColor: `${box.accent}18`, color: box.accent }}
                    >
                      #{box.num}
                    </div>
                    <div className="flat-box-tag">[{box.tag}]</div>
                    <div className="flat-box-footer">Slot Locked · Ready</div>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
