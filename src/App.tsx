import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './store';
import { Layout } from './components/Layout';
import { Breakouts } from './pages/Breakouts';
import { MissedList, NearList, SupportList } from './pages/Lists';
import { Watchlist } from './pages/Watchlist';
import { StockPage } from './pages/Stock';
import { TradeForm, Trades } from './pages/Trades';
import { Settings } from './pages/Settings';
import { PositionSize } from './pages/PositionSize';
import { HowItWorks } from './pages/HowItWorks';

export default function App() {
    return (
        <StoreProvider>
            <BrowserRouter>
                <Routes>
                    <Route element={<Layout />}>
                        <Route path="/" element={<Breakouts />} />
                        <Route path="/support" element={<SupportList />} />
                        <Route path="/near" element={<NearList />} />
                        <Route path="/missed" element={<MissedList />} />
                        <Route path="/watchlist" element={<Watchlist />} />
                        <Route path="/picks" element={<Navigate to="/watchlist" replace />} />
                        <Route path="/stock/:sym" element={<StockPage />} />
                        <Route path="/trades" element={<Trades />} />
                        <Route path="/trades/new" element={<TradeForm />} />
                        <Route path="/trades/:id/edit" element={<TradeForm />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/settings/position-size" element={<PositionSize />} />
                        <Route path="/settings/how-it-works" element={<HowItWorks />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </StoreProvider>
    );
}
