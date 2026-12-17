import { useState } from 'react';
import { AudioLines } from 'lucide-react';

interface StudioImageProps {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  caption?: string;
}

export function StudioImage({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  imgClassName = '',
  priority = false,
  caption,
}: StudioImageProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-[#FAFAFC] ${aspectClass} ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          width={1200}
          height={900}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${imgClassName}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FAFAFC] to-[#F0EDFA] p-6 text-center">
          <AudioLines className="w-6 h-6 text-[#8175C9]" strokeWidth={1.5} />
          <span className="text-xs font-medium text-[#777783] max-w-[20ch]">{alt}</span>
        </div>
      )}

      {caption && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#252432]/70 via-[#252432]/25 to-transparent px-4 py-3">
          <p className="text-xs font-medium text-white/95 tracking-wide">{caption}</p>
        </div>
      )}
    </div>
  );
}
