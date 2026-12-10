import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppSettings, DEFAULT_APP_SETTINGS } from './types/loyalty';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { CustomerPortal } from './pages/CustomerPortal';
import { AdminDashboard } from './pages/AdminDashboard';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('app_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSettings(data as AppSettings);
      });
  }, []);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<CustomerPortal settings={settings} />} />
        <Route
          path="/admin"
          element={<AdminDashboard settings={settings} onSettingsUpdated={setSettings} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
