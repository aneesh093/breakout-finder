import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './store';
import { Layout } from './components/Layout';
import { Breakouts } from './pages/Breakouts';
import { MissedList, NearList, Picks, SupportList } from './pages/Lists';
import { Settings } from './pages/Settings';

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
                        <Route path="/picks" element={<Picks />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </StoreProvider>
    );
}
