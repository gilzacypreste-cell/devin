import React from 'react';

/** Skeleton da Home — exibido enquanto o catálogo carrega (percepção de velocidade) */
const HomeSkeleton: React.FC = () => {
  const SkeletonCard = () => (
    <div className="flex-shrink-0 w-[220px] h-[330px] rounded-2xl bg-white/[0.04] animate-pulse overflow-hidden">
      <div className="w-full h-[75%] bg-gradient-to-b from-white/[0.06] to-white/[0.02]" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-white/[0.06] rounded-full w-3/4" />
        <div className="h-2 bg-white/[0.04] rounded-full w-1/2" />
      </div>
    </div>
  );

  return (
    <div className="w-full space-y-4 pb-20 animate-fade-in">
      {/* Hero placeholder */}
      <div className="mt-0 w-full flex flex-col" style={{ height: '100vh', minHeight: '100vh' }}>
        <div className="flex-1 min-h-0 bg-gradient-to-b from-white/[0.03] to-transparent" />
        <div className="w-full flex-shrink-0 flex items-center justify-center py-4 gap-4" style={{ background: 'linear-gradient(180deg, rgba(13,11,26,0) 0%, rgba(13,11,26,0.95) 50%, #090912 100%)' }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="w-16 h-16 rounded-xl bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      </div>

      {/* Skeleton rows */}
      <div className="px-12 space-y-10">
        {[1, 2, 3, 4, 5].map((row) => (
          <section key={row} className="mt-8">
            <div className="h-8 w-48 bg-white/[0.06] rounded-lg animate-pulse mb-6" />
            <div className="flex gap-5 overflow-hidden">
              {Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default React.memo(HomeSkeleton);
