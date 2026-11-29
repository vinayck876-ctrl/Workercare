import React from 'react';
import SupabaseApp from './SupabaseApp.jsx';
import { isSupabaseConfigured } from './lib/supabase';

function ConfigurationRequired() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f5f7fa', color: '#243247', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <section style={{ maxWidth: 480, padding: 32, borderRadius: 16, background: '#fff', border: '1px solid #e6ebf0', textAlign: 'center' }}>
        <h1 style={{ marginTop: 0 }}>WorkerCare</h1>
        <h2>Supabase connection required</h2>
        <p style={{ color: '#68788a', lineHeight: 1.6 }}>The demo dashboard has been disabled. Add the VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables in Vercel, then redeploy to open the live WorkerCare workspace.</p>
      </section>
    </main>
  );
}

export default function App() {
  return isSupabaseConfigured ? <SupabaseApp /> : <ConfigurationRequired />;
}
