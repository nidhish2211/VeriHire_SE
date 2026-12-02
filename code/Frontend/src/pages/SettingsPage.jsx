import { useState } from 'react';
import { api, currentUser } from '@/services/api';
import Sidebar from '@/components/dashboard/Sidebar';
import Header from '@/components/dashboard/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SettingsPage() {
  const [user, setUser] = useState(currentUser);
  const [name, setName] = useState(user.name || '');
  const [sensitivity, setSensitivity] = useState(user.sensitivity || 'medium');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const { user: updated } = await api('/profile', {
        method: 'PATCH', body: JSON.stringify({ name, sensitivity }),
      });
      sessionStorage.setItem('authUser', JSON.stringify(updated));
      setUser(updated);
      setName(updated.name);
      setMessage('Settings saved.');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-[#050505] text-[#F5F5F5] font-sans">
      <Sidebar className="hidden lg:flex" />
      <div className="flex-1 flex flex-col min-w-0">
        <Header pageTitle="SETTINGS" breadcrumb="SYSTEM PREFERENCES" />
        <main className="flex-1 p-6 md:p-10 space-y-6 overflow-y-auto">
          <div className="pb-4 border-b border-[#242424]">
            <h1 className="text-2xl font-mono font-bold uppercase text-[#F5F5F5]">
              Account & Engine Settings
            </h1>
            <p className="text-xs font-mono text-[#8A8A8A] mt-1">
              Manage your profile and which checks appear in Dashboard’s action list.
            </p>
          </div>

          <form onSubmit={save} className="p-6 bg-[#0F0F0F] border border-[#242424] rounded-lg max-w-2xl space-y-5">
            <div className="space-y-1.5 font-mono text-xs">
              <Label className="text-xs font-mono text-[#8A8A8A] uppercase" htmlFor="profile-name">Full Name</Label>
              <Input id="profile-name" value={name} onChange={event => setName(event.target.value)} required maxLength={120} className="bg-[#050505] border-[#242424] text-[#F5F5F5]" />
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              <Label className="text-xs font-mono text-[#8A8A8A] uppercase" htmlFor="profile-role">Account Type</Label>
              <Input value={user.role || ''} disabled className="bg-[#050505] border-[#242424] text-[#555555]" />
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              <Label className="text-xs font-mono text-[#8A8A8A] uppercase" htmlFor="profile-sensitivity">Risk Alert Sensitivity</Label>
              <select id="profile-sensitivity" value={sensitivity} onChange={event => setSensitivity(event.target.value)} className="w-full h-10 rounded-md bg-[#050505] border border-[#242424] px-3 text-xs text-[#F5F5F5] font-mono focus:outline-none">
                <option value="high">High — include all suspicious results</option>
                <option value="medium">Medium — include suspicious results with detected signals</option>
                <option value="low">Low — show only likely fake results</option>
              </select>
            </div>

            <Button type="submit" disabled={saving} className="bg-[#06C167] hover:bg-[#05a858] text-[#050505] font-mono font-bold uppercase tracking-wider text-xs px-5">
              {saving ? 'Saving…' : 'Save Settings'}
            </Button>
            {error && <p role="alert" className="text-red-400">{error}</p>}
            {message && <p role="status">{message}</p>}
          </form>
        </main>
      </div>
    </div>
  );
}
