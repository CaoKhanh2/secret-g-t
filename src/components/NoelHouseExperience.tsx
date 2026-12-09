import React from 'react';
import { motion } from 'motion/react';
import { Gift, Move3d, Sparkles } from 'lucide-react';
import { NoelHouse3DCanvas } from './noel3d/NoelHouse3DCanvas.tsx';

interface NoelDoorOpeningOverlayProps {
  participantName?: string;
  drawnCount?: number;
}

/**
 * Full-Viewport Real 3D Three.js / React Three Fiber Double-Door Opening &
 * Camera Walk-Through Ceremony (~1.9s) into the Cozy Christmas Chalet Living Room.
 */
export const NoelDoorOpeningOverlay: React.FC<NoelDoorOpeningOverlayProps> = ({
  participantName,
  drawnCount = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32 }}
      aria-live="polite"
      aria-label="Đang mở cửa bước vào không gian 3D ngôi nhà Giáng Sinh"
      className="fixed inset-0 z-50 overflow-hidden bg-[#120806]"
    >
      {/* Fullscreen Live 3D Door Opening & Camera Glide Inside */}
      <NoelHouse3DCanvas
        drawnCount={drawnCount}
        mode="door-intro"
        className="w-full h-full"
      />

      {/* Subtle Bottom Welcome Caption (No backdrop-blur over WebGL) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.16, duration: 0.4 }}
        className="pointer-events-none absolute inset-x-4 bottom-7 z-20 flex justify-center"
      >
        <div className="inline-flex flex-col items-center text-center px-5 py-2.5 rounded-2xl border border-[#D4AF37]/50 bg-[#160A07]/90 shadow-[0_14px_34px_rgba(0,0,0,0.75)]">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FDE68A]">
            <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
            <span>
              {participantName ? `Chào mừng ${participantName}` : 'Chào mừng đến Ngôi Nhà Noel'}
            </span>
            <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
          </div>
          <p className="mt-1 font-festive-serif text-sm sm:text-base font-bold text-[#FFFBEB]">
            Đang mở cửa bước vào phòng khách Giáng Sinh...
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};

interface NoelHouseSceneProps {
  drawnCount: number;
  totalParticipants: number;
  title?: string;
  compact?: boolean;
}

/**
 * Interactive 3D Three.js / React Three Fiber Christmas Chalet Living Room
 * framed in a full panoramic overview by default.
 */
export const NoelHouseScene: React.FC<NoelHouseSceneProps> = ({
  drawnCount,
  totalParticipants,
  title,
  compact = false,
}) => {
  const safeDrawn = Math.max(0, drawnCount);

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.97, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Không gian 3D ngôi nhà Giáng Sinh với cây thông và các hộp quà đã bốc"
      className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/50 bg-[#130A08] shadow-[0_22px_55px_-14px_rgba(0,0,0,0.88)]"
    >
      {/* Interactive Full-Room Panoramic 3D Viewport */}
      <div
        className={`relative w-full ${
          compact ? 'h-[245px]' : 'h-[300px] sm:h-[370px]'
        }`}
      >
        <NoelHouse3DCanvas
          drawnCount={safeDrawn}
          mode="room"
          preset="overview"
          className="w-full h-full"
        />

        {/* Minimal Top-Left Drag Hint Badge (Solid dark surface, no backdrop-blur) */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#D4AF37]/35 bg-[#160A07]/85 text-[11px] font-medium text-[#FDE68A]/90">
          <Move3d className="w-3.5 h-3.5 text-[#FBBF24]" />
          <span>Kéo để xoay góc nhìn 3D</span>
        </div>
      </div>

      {/* Clean Bottom Scrim Bar with House Title & Live Gift Count */}
      <div className="relative z-10 px-4 py-2.5 bg-[#180C08] border-t border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#FDE68A] font-semibold min-w-0">
          <Gift className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
          <span className="truncate">
            {title ? title : 'Ngôi Nhà Giáng Sinh'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-amber-100/90 tabular-nums font-medium">
          {safeDrawn === 0 ? (
            <span>Chưa có hộp quà nào dưới cây thông · Hãy là người đầu tiên!</span>
          ) : (
            <>
              <span className="font-mono font-bold text-[#FEF08A]">
                {safeDrawn} / {totalParticipants}
              </span>
              <span className="text-amber-100/80">hộp quà dưới cây thông</span>
            </>
          )}
        </div>
      </div>
    </motion.section>
  );
};
