import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronRight, Monitor, Moon, ShieldAlert, Sun, Wallet, type LucideIcon } from 'lucide-react';
import { useStore } from '../store';
import { cn } from '../lib/utils';
import { priceFmt } from '../lib/market';
import { Group } from '../components/SubPage';

function Row({ icon: Icon, title, description, path, tint }: { icon: LucideIcon; title: string; description: string; path: string; tint: string }) {
    const navigate = useNavigate();
    return (
        <button onClick={() => navigate(path)} className="w-full p-4 flex items-center justify-between gap-3 hover:bg-gray-50/50 dark:hover:bg-slate-800/50 active:bg-gray-100/50 text-left">
            <div className="flex items-center gap-4 min-w-0">
                <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm', tint)}><Icon size={22} /></div>
                <div className="min-w-0">
                    <p className="font-bold text-sm">{title}</p>
                    <p className="text-xs text-gray-500 truncate">{description}</p>
                </div>
            </div>
            <ChevronRight size={18} className="text-gray-300 shrink-0" />
        </button>
    );
}

export function Settings() {
    const { sizing, theme, setTheme, market } = useStore();
    const fm = priceFmt(market);
    const sizingText = sizing.method === 'fixed' ? `${fm(sizing.fixedAmt)} per trade` : `${fm(sizing.capital)} capital · ${sizing.riskPct}% risk per trade`;
    return (
        <div className="space-y-8 pb-12">
            <div>
                <h2 className="text-2xl font-black">Settings</h2>
                <p className="text-xs text-gray-400 font-medium">Customize your experience</p>
            </div>
            <Group title="Trading">
                <Row icon={Wallet} title="Position sizing" description={sizingText} path="/settings/position-size" tint="bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300" />
            </Group>
            <Group title="Appearance">
                <div className="p-4 grid grid-cols-3 gap-2">
                    {([['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([t, label, Icon]) => (
                        <button key={t} onClick={() => setTheme(t)} aria-pressed={theme === t}
                            className={cn('h-16 rounded-2xl text-xs font-semibold border flex flex-col items-center justify-center gap-1', theme === t ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300')}>
                            <Icon size={18} />{label}
                        </button>
                    ))}
                </div>
            </Group>
            <Group title="About">
                <Row icon={BookOpen} title="Criteria" description="How each section is worked out: scan filters, levels, trades" path="/settings/how-it-works" tint="bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300" />
                <Row icon={ShieldAlert} title="Disclaimer" description="Not investment advice" path="/settings/how-it-works#disclaimer" tint="bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300" />
            </Group>
        </div>
    );
}
