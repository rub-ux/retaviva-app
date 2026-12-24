// Componente reutilizable: no guarda estado propio, solo recibe props desde App.jsx.
export default function BottomNav({ activeTab, onChange }) {
  const tabs = [
    { id: 'mapa', label: 'Mapa', icon: 'map' },
    { id: 'retas', label: 'Mis Retas', icon: 'sports_soccer' },
    { id: 'pasaporte', label: 'Pasaporte', icon: 'military_tech' },
  ];

  return (
    <nav className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-outline-soft bg-surface/95 px-2 py-2 backdrop-blur">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-full py-1 transition ${
              isActive ? 'text-emerald-soccer' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span className={`material-symbols-outlined text-[24px] ${isActive ? 'filled' : ''}`}>
              {tab.icon}
            </span>
            <span className="text-[11px] font-bold">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}