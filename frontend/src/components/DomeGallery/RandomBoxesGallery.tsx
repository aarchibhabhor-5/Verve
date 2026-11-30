'use client';

import React, { useMemo, useState, useEffect } from 'react';
import './RandomBoxesGallery.css';

const CAMPAIGN_IMAGES = [
  { src: '/campaigns/box-1.jpg', alt: 'Chanel Cosmetics & Fragrance Campaign' },
  { src: '/campaigns/box-2.jpg', alt: 'Rose Gold Luxury Beauty Suite' },
  { src: '/campaigns/box-3.jpg', alt: 'Aurevia Velvet Hydrate Botanical Skincare' },
  { src: '/campaigns/box-4.jpg', alt: 'Erhabia Luxury Fragrance Trio' },
  { src: '/campaigns/box-5.jpg', alt: 'Moët & Chandon Champagne Celebration' },
  { src: '/campaigns/box-6.jpg', alt: 'Martell L\'Or Cognac Luxury Decanter' },
  { src: '/campaigns/box-7.jpg', alt: 'Monster Energy Creator Lifestyle' },
  { src: '/campaigns/box-8.jpg', alt: 'Kimirica The Gentleman Body Care' },
  { src: '/campaigns/box-9.jpg', alt: 'Optimum Nutrition Gold Standard Whey' },
  { src: '/campaigns/box-10.jpg', alt: 'Creator Lifestyle Cafe & Pastry' },
];

interface RandomBoxesGalleryProps {
  active: boolean;
}

interface BoxItem {
  id: number;
  imgSrc: string;
  imgAlt: string;
  appearDelay: number;
  themeColor: string;
}

export default function RandomBoxesGallery({ active }: RandomBoxesGalleryProps) {
  const [dimensions, setDimensions] = useState<{ cols: number; rows: number }>({
    cols: 10,
    rows: 6,
  });

  useEffect(() => {
    const updateSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const targetSize = w < 768 ? 90 : 120;
      const gap = w < 768 ? 10 : 12;
      const cols = Math.max(4, Math.floor(w / (targetSize + gap)));
      const rows = Math.max(3, Math.floor(h / (targetSize + gap)));
      setDimensions({ cols, rows });
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const totalBoxes = dimensions.cols * dimensions.rows;

  const boxes: BoxItem[] = useMemo(() => {
    // Generate shuffled indexes for random pop-in
    const appearOrder = Array.from({ length: totalBoxes }, (_, i) => i);
    for (let i = appearOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [appearOrder[i], appearOrder[j]] = [appearOrder[j], appearOrder[i]];
    }

    return Array.from({ length: totalBoxes }, (_, index) => {
      const img = CAMPAIGN_IMAGES[index % CAMPAIGN_IMAGES.length];
      const appearRank = appearOrder.indexOf(index);

      // Soft, smooth appear staggered over ~3.4s window
      const appearDelay = Number(((appearRank / totalBoxes) * 3.4).toFixed(3));

      // Alternate between exact website Burgundy (#5E1015) and Forest Green (#173020)
      const row = Math.floor(index / dimensions.cols);
      const col = index % dimensions.cols;
      const isBurgundy = (row + col) % 2 === 0;
      const themeColor = isBurgundy ? '#5E1015' : '#173020';

      return {
        id: index,
        imgSrc: img.src,
        imgAlt: img.alt,
        appearDelay,
        themeColor,
      };
    });
  }, [totalBoxes, dimensions.cols]);

  if (!active) {
    return null;
  }

  return (
    <div className="random-boxes-container">
      <div
        className="random-boxes-grid"
        style={{
          gridTemplateColumns: `repeat(${dimensions.cols}, 1fr)`,
          gridTemplateRows: `repeat(${dimensions.rows}, 1fr)`,
        }}
      >
        {boxes.map((box) => (
          <div
            key={box.id}
            className="random-box-item"
            style={{
              borderColor: box.themeColor,
              boxShadow: `1.8px 1.8px 0px ${box.themeColor}`,
              animation: `boxFadeInSoft 0.85s cubic-bezier(0.16, 1, 0.3, 1) ${box.appearDelay}s forwards`,
            }}
          >
            <img
              src={box.imgSrc}
              alt={box.imgAlt}
              className="random-box-img"
              loading="eager"
            />
            <div className="random-box-img-overlay" />
          </div>
        ))}
      </div>
    </div>
  );
}
