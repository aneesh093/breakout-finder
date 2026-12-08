import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/** Page with a back arrow and title, like the expense tracker's settings sub-pages */
export function SubPage({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
    const navigate = useNavigate();
    return (
        <div className="pb-12">
            <div className="flex items-center gap-2 mb-5">
                <button onClick={() => navigate(-1)} aria-label="Back" className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800"><ArrowLeft size={22} /></button>
                <div>
                    <h2 className="text-xl font-black">{title}</h2>
                    {subtitle && <p className="text-xs text-gray-400 font-medium">{subtitle}</p>}
                </div>
            </div>
            <div className="space-y-6">{children}</div>
        </div>
    );
}

export const Group = ({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) => (
    <section>
        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3 px-1">{title}</h3>
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-gray-100 dark:border-slate-800 overflow-hidden divide-y divide-gray-50 dark:divide-slate-800">{children}</div>
        {note && <p className="text-xs text-gray-500 mt-2 px-1">{note}</p>}
    </section>
);
