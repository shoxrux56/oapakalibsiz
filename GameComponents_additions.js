// ============================================================
// APOKALIPSIS - GameComponents.js  [QO'SHIMCHALAR v2.0]
// Bu faylga MAVJUD GameComponents.js ga QO'SHING:
// 1. GameOverScreen3D (Three.js bilan)
// 2. BlackMarketModal (Olmos bilan yangilangan)
// ============================================================

// =====================================================================
// 1. GAMEOVER 3D EKRANI
// Fayl boshiga qo'shing: import { useEffect, useRef } from 'react';
// Three.js CDN orqali yuklanadi (index.html ga qo'shing):
// <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
// =====================================================================

export function GameOverScreen3D({ winner, players, localPlayer, t, onRestart }) {
  const canvasRef = useRef(null);
  const isWinner = localPlayer && (
    localPlayer.isAlive && localPlayer.team === winner
  );

  // Three.js 3D Olmos animatsiyasi
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof THREE === 'undefined') return;

    // Scene sozlash
    const scene    = new THREE.Scene();
    const camera   = new THREE.PerspectiveCamera(60, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.z = 4;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0);

    // 3D Olmos (OctahedronGeometry)
    const geo  = new THREE.OctahedronGeometry(1.2, 2);
    const mat  = new THREE.MeshPhongMaterial({
      color:     winner === 'Yaxshi' ? 0x00d4ff : 0xff2200,
      emissive:  winner === 'Yaxshi' ? 0x003344 : 0x220000,
      shininess: 150,
      wireframe: false,
      transparent: true,
      opacity:   0.9,
    });
    const diamond = new THREE.Mesh(geo, mat);
    scene.add(diamond);

    // Wireframe qatlami
    const wireMat  = new THREE.MeshBasicMaterial({
      color:     winner === 'Yaxshi' ? 0x00ffff : 0xff6600,
      wireframe: true,
      transparent: true,
      opacity:   0.25,
    });
    const wireMesh = new THREE.Mesh(geo, wireMat);
    wireMesh.scale.setScalar(1.01);
    scene.add(wireMesh);

    // Yoritish
    const ambLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambLight);
    const ptLight  = new THREE.PointLight(winner === 'Yaxshi' ? 0x00d4ff : 0xff4400, 2, 10);
    ptLight.position.set(2, 2, 2);
    scene.add(ptLight);
    const ptLight2 = new THREE.PointLight(0xffffff, 0.8, 10);
    ptLight2.position.set(-2, -1, -2);
    scene.add(ptLight2);

    // Animatsiya
    let frame;
    let t0 = performance.now();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const elapsed = (performance.now() - t0) / 1000;
      diamond.rotation.y = elapsed * 0.8;
      diamond.rotation.x = Math.sin(elapsed * 0.4) * 0.3;
      wireMesh.rotation.y = elapsed * 0.8;
      wireMesh.rotation.x = diamond.rotation.x;
      // Pulslovchi kattalashtirish
      const scale = 1 + 0.06 * Math.sin(elapsed * 2.5);
      diamond.scale.setScalar(scale);
      wireMesh.scale.setScalar(scale * 1.01);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, [winner]);

  // G'olib o'yinchilar
  const winnerPlayers = players.filter(p =>
    p.team === winner && p.isAlive
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 backdrop-blur-md">
      <div className="text-center max-w-sm w-full px-4">

        {/* 3D Canvas */}
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '180px', display: 'block', margin: '0 auto' }}
        />

        {/* G'alaba matni */}
        <div className={`text-2xl font-black tracking-widest mb-2 mt-4 ${winner === 'Yaxshi' ? 'text-cyan-400' : 'text-red-500'}`}>
          {winner === 'Yaxshi' ? (t?.goodWins || 'YAXSHI JAMOA G\'ALABA QOZONDI!') : (t?.evilWins || 'YUQORI DOIRA ZAFARLI BO\'LDI!')}
        </div>

        {/* Siz yutdingizmi? */}
        {localPlayer && (
          <div className={`text-sm mb-6 ${isWinner ? 'text-green-400' : 'text-gray-600'}`}>
            {isWinner ? '🏆 Siz yutdingiz!' : '💀 Siz yutqazdingiz'}
          </div>
        )}

        {/* G'olib o'yinchilar */}
        <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 mb-6 text-left">
          <div className="text-xs text-gray-600 uppercase tracking-widest mb-3">{t?.finalResults || 'Yakuniy natijalar'}</div>
          <div className="space-y-2 max-h-48 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
            {players.map(p => (
              <div key={p.id} className={`flex items-center gap-2 text-xs ${p.isAlive ? 'text-gray-300' : 'text-gray-700'}`}>
                <span>{p.isAlive ? '✅' : '💀'}</span>
                <span className="font-medium">{p.name}</span>
                <span className="text-gray-600 ml-auto">{p.role}</span>
                {p.rank !== 'Xalq' && (
                  <span className="text-yellow-600 text-xs">⭐ {p.rank}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={onRestart}
          className="w-full bg-red-950 border-2 border-red-600 text-white font-black uppercase tracking-widest py-4 rounded transition-all hover:bg-red-900 active:scale-95"
        >
          🔄 {t?.playAgain || 'QAYTA O\'YNASH'}
        </button>
      </div>
    </div>
  );
}

// =====================================================================
// 2. QORA BOZOR MODALI (YANGILANGAN - Olmos valyutasi)
// Mavjud BlackMarketModal ni bu bilan ALMASHTIRING
// =====================================================================

export function BlackMarketModal({ isOpen, items = [], playerDiamonds = 0, onBuy, onClose, t }) {
  if (!isOpen) return null;

  const handleBuy = (itemId) => {
    const result = onBuy(itemId);
    // Natijani UI ga ko'rsatish mumkin
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="bg-gray-950 border border-gray-800 rounded-xl p-6 max-w-xs w-full mx-4"
        style={{ boxShadow: '0 0 40px #b91c1c20' }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-black text-red-500 tracking-widest">
              {t?.blackMarket || 'QORA BOZOR'}
            </h2>
            <div className="text-xs text-gray-600">
              💎 {playerDiamonds} {t?.score || 'olmos'}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl">✕</button>
        </div>

        <div className="space-y-3 max-h-72 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
          {items.map(item => {
            const canAfford = playerDiamonds >= item.price;
            return (
              <div key={item.id}
                className={`bg-gray-900 border rounded-lg p-3 ${canAfford ? 'border-gray-700 hover:border-red-800' : 'border-gray-900 opacity-50'} transition-all`}>
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{item.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-gray-200">{item.name}</div>
                    <div className="text-xs text-gray-600 leading-relaxed mt-1">{item.description}</div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-yellow-500 font-bold text-xs">💎 {item.price}</span>
                      <button
                        onClick={() => canAfford && handleBuy(item.id)}
                        disabled={!canAfford}
                        className={`text-xs font-bold uppercase px-3 py-1 rounded transition-all ${
                          canAfford
                            ? 'bg-red-900 border border-red-600 text-white hover:bg-red-800 active:scale-95'
                            : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? (t?.buy || 'SOTIB OLISH') : '—'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

// =====================================================================
// ESLATMA:
// Bu faylning qolgan qismi (ApocButton, PlayerCard, ChatLog,
// RoleRevealCard, PhaseBanner) O'ZGARMADI.
// Faqat shu yangi export funksiyalarni mavjud GameComponents.js ga
// QO'SHING va eski BlackMarketModal ni ALMASHTIRING.
// =====================================================================
