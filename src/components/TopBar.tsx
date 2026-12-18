import { Download } from 'lucide-react';

export type StudioTab = 'studio' | 'synth' | 'monitor' | 'library';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onExportMidi: () => void;
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'synth', label: 'Synth Rack' },
  { id: 'monitor', label: 'MIDI Monitor' },
  { id: 'library', label: 'Library' },
];

export function TopBar({ activeTab, onSelectTab, onExportMidi }: TopBarProps) {
  return (
    <header className="border-b border-[#262A33] bg-[#14161A]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-2.5 sm:px-6 md:flex-nowrap md:py-3">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('studio')}
          className="font-display text-lg font-bold tracking-tight text-[#F1F3F6] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
        >
          Sargam MIDI
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Workspace views"
          className="order-3 flex w-full items-center justify-between gap-4 border-t border-[#20242C] pt-2 md:order-2 md:w-auto md:justify-start md:gap-7 md:border-t-0 md:pt-0"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded ${
                  isActive
                    ? 'text-[#F1F3F6]'
                    : 'text-[#8E96A4] hover:text-[#D0D5DD]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[9px] md:-bottom-[13px] h-[2px] bg-amber-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="order-2 shrink-0 md:order-3">
          <button
            type="button"
            onClick={onExportMidi}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#111215] transition-colors hover:bg-amber-400 active:bg-amber-600 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14161A]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .mid</span>
          </button>
        </div>
      </div>
    </header>
  );
}
