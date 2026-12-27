import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Lock,
  Unlock,
  Megaphone,
  Layers,
  Calendar,
  Settings,
  Check,
  AlertCircle,
  LogOut,
  ExternalLink,
  KeyRound,
  Copy,
  Radio,
  CloudUpload,
  Plus,
  Trash2,
  Pencil,
  Pin,
  RefreshCw,
  Save,
  Download,
  Upload,
  Users,
  Info,
  Search,
  X,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Announcement, AppDataState, Greeting } from '../types';
import { ANNOUNCEMENT_PORTAL_URL } from '../data/defaultData';
import { useI18n } from '../utils/i18n';
import { resolveFestivalYear } from '../utils/festivalYear';
import {
  fetchCloudContent,
  getAdminToken,
  getCloudUpdatedAt,
  loginAdmin,
  saveCloudContent,
  setAdminToken,
} from '../utils/contentClient';

interface AdminViewProps {
  appData: AppDataState;
  onUpdateAppData: (newData: AppDataState) => void;
  onResetData: () => void;
  isAdminLoggedIn: boolean;
  setIsAdminLoggedIn: (status: boolean) => void;
}

type AdminTab = 'announcements' | 'greetings' | 'info' | 'projects' | 'schedules' | 'cloud' | 'settings';

const CATEGORIES: Announcement['category'][] = ['重要', '混雑情報', 'プログラム変更', '一般案内'];

function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function formatIso(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export const AdminView: React.FC<AdminViewProps> = ({
  appData,
  onUpdateAppData,
  onResetData,
  isAdminLoggedIn,
  setIsAdminLoggedIn,
}) => {
  const { language } = useI18n();
  const en = language === 'en';

  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('announcements');
  const [formData, setFormData] = useState<AppDataState>(appData);
  const [toast, setToast] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [copiedPortalUrl, setCopiedPortalUrl] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [editingGreetingId, setEditingGreetingId] = useState<string | null>(null);
  const [projectQuery, setProjectQuery] = useState('');
  const [scheduleDay, setScheduleDay] = useState<'all' | 'Day1' | 'Day2' | '両日'>('all');
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => getCloudUpdatedAt());

  const dirtyRef = useRef(false);
  const dirty = useMemo(() => JSON.stringify(formData) !== JSON.stringify(appData), [formData, appData]);

  useEffect(() => {
    if (!dirtyRef.current) {
      setFormData(appData);
    }
  }, [appData]);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (type: 'ok' | 'error', text: string) => setToast({ type, text });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    const result = await loginAdmin(password);
    setLoginBusy(false);
    if (result.success) {
      setIsAdminLoggedIn(true);
      setPassword('');
      setLoginError(null);
      setFormData(appData);
      setLastUpdated(getCloudUpdatedAt());
    } else {
      setLoginError(result.error || (en ? 'Incorrect password.' : 'パスワードが正しくありません。'));
    }
  };

  const savePartial = async (partial: Partial<AppDataState>, okText: string) => {
    const token = getAdminToken();
    if (!token) {
      showToast('error', en ? 'Session expired. Please sign in again.' : 'セッションの有効期限が切れました。再ログインしてください。');
      return false;
    }
    setBusy(true);
    const result = await saveCloudContent(partial, token);
    setBusy(false);
    if (result.success) {
      const merged = { ...appData, ...formData, ...partial };
      dirtyRef.current = false;
      setFormData(merged);
      onUpdateAppData(merged);
      setLastUpdated(result.updatedAt || new Date().toISOString());
      showToast('ok', okText);
      return true;
    }
    showToast(
      'error',
      en
        ? `Save failed: ${result.error || 'unknown error'}`
        : `保存に失敗しました: ${result.error || '不明なエラー'}`
    );
    return false;
  };

  const handleSaveAnnouncements = async () => {
    if (formData.announcements.some((a) => !a.title.trim() || !a.content.trim())) {
      showToast('error', en ? 'Title and content are required for every announcement.' : 'すべてのお知らせにタイトルと内容を入力してください。');
      return;
    }
    await savePartial(
      { announcements: formData.announcements },
      en ? 'Announcements saved to Cloudflare D1.' : 'お知らせを Cloudflare D1 に保存しました。'
    );
  };

  const handleSaveGreetings = async () => {
    if (formData.greetings.some((g) => !g.name.trim() || !g.message.trim())) {
      showToast('error', en ? 'Name and message are required for every greeting.' : 'すべての挨拶に氏名と本文を入力してください。');
      return;
    }
    await savePartial(
      { greetings: formData.greetings },
      en ? 'Greetings saved to Cloudflare D1.' : '挨拶を Cloudflare D1 に保存しました。'
    );
  };

  const handleSaveInfo = async () => {
    if (!formData.festivalTitle.trim() || !formData.festivalTheme.trim() || !formData.dates.trim()) {
      showToast('error', en ? 'Title, theme and dates are required.' : '文化祭名・テーマ・会期を入力してください。');
      return;
    }
    const yearValue = Number(String(formData.festivalYear || '').match(/(20\d{2})/)?.[1] || 0);
    await savePartial(
      {
        ...(yearValue ? { festivalYear: yearValue } : {}),
        festivalTitle: formData.festivalTitle,
        festivalTheme: formData.festivalTheme,
        dates: formData.dates,
      },
      en ? 'Festival info saved to Cloudflare D1.' : '開催情報を Cloudflare D1 に保存しました。'
    );
  };

  const handleSaveAll = async () => {
    const ok = await savePartial(formData, en ? 'Saved to Cloudflare D1.' : 'Cloudflare D1 に保存しました。');
    if (ok) {
      setCloudStatus(en ? 'Saved to Cloudflare D1.' : 'Cloudflare D1 に保存しました。');
    }
  };

  const handlePullCloud = async () => {
    setBusy(true);
    setCloudStatus(en ? 'Loading latest data from Cloudflare...' : 'Cloudflare から最新データを読み込み中...');
    const cloud = await fetchCloudContent();
    setBusy(false);
    if (cloud) {
      dirtyRef.current = false;
      setFormData(cloud);
      onUpdateAppData(cloud);
      setLastUpdated(getCloudUpdatedAt());
      setCloudStatus(en ? 'Loaded the latest data from Cloudflare D1.' : 'Cloudflare D1 の最新データを読み込みました。');
      showToast('ok', en ? 'Loaded the latest data.' : '最新データを読み込みました。');
    } else {
      setCloudStatus(en ? 'Could not load data from Cloudflare.' : 'Cloudflare からデータを読み込めませんでした。');
      showToast('error', en ? 'Could not load data from Cloudflare.' : 'Cloudflare からデータを読み込めませんでした。');
    }
  };

  const handleJsonUpload = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDataState;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('invalid');
      }
      const next: AppDataState = {
        ...formData,
        ...parsed,
      };
      setFormData(next);
      dirtyRef.current = true;
      showToast('ok', en ? 'JSON loaded. Press Save to publish it.' : 'JSON を読み込みました。「保存」を押すと公開されます。');
    } catch {
      showToast('error', en ? 'Could not read the JSON file.' : 'JSONファイルの読み込みに失敗しました。');
    }
  };

  const handleJsonExport = () => {
    const blob = new Blob([JSON.stringify(formData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sgfes-content-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('ok', en ? 'Exported the current data as JSON.' : '現在のデータを JSON で書き出しました。');
  };

  const addAnnouncement = () => {
    const id = `ann-${Date.now()}`;
    const next: Announcement = {
      id,
      timestamp: nowStamp(),
      category: '一般案内',
      title: '',
      content: '',
      isPinned: false,
    };
    setFormData((prev) => ({ ...prev, announcements: [next, ...prev.announcements] }));
    setEditingAnnId(id);
  };

  const updateAnnouncement = (id: string, patch: Partial<Announcement>) => {
    setFormData((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const removeAnnouncement = (id: string) => {
    const target = formData.announcements.find((a) => a.id === id);
    const label = target?.title || (en ? 'this announcement' : 'このお知らせ');
    if (!confirm(en ? `Delete "${label}"? Press Save to apply it to the site.` : `「${label}」を削除しますか？「保存」を押すとサイトに反映されます。`)) {
      return;
    }
    setFormData((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
    if (editingAnnId === id) setEditingAnnId(null);
  };

  const updateGreeting = (id: string, patch: Partial<Greeting>) => {
    setFormData((prev) => ({
      ...prev,
      greetings: prev.greetings.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    const list = formData.projects || [];
    if (!q) return list;
    return list.filter((p) =>
      [p.classNumber, p.title, p.catchphrase, p.category, p.location, p.building, p.grade]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [formData.projects, projectQuery]);

  const filteredSchedules = useMemo(() => {
    const list = formData.schedules || [];
    if (scheduleDay === 'all') return list;
    return list.filter((s) => s.day === scheduleDay);
  }, [formData.schedules, scheduleDay]);

  if (!isAdminLoggedIn) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-emerald-900 text-white rounded-xl flex items-center justify-center mx-auto shadow-md">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            {en ? 'Festival Admin Login' : '文化祭 管理者ログイン'}
          </h1>
          <p className="text-xs text-slate-500">
            {en
              ? 'Control panel for committee members and faculty staff'
              : '実行委員会および教職員用の情報更新管理パネルです'}
          </p>
        </div>

        <form onSubmit={handleLogin} className="p-6 bg-white rounded-xl border border-slate-200 shadow-md space-y-4">
          <div>
            <label htmlFor="admin-password-input" className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
              <span>{en ? 'Admin Password' : '管理者パスワード'}</span>
            </label>
            <input
              id="admin-password-input"
              type="password"
              autoComplete="current-password"
              placeholder={en ? 'Enter password...' : 'パスワードを入力...'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
              autoFocus
            />
          </div>

          {loginError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <div className="pt-1">
            <button
              id="admin-login-submit-btn"
              type="submit"
              disabled={loginBusy}
              className="w-full py-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-950 disabled:opacity-60 text-white font-bold text-sm transition-colors shadow-xs cursor-pointer"
            >
              {loginBusy ? (en ? 'Signing in...' : 'ログイン中...') : en ? 'Login' : 'ログイン'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 text-center leading-relaxed">
            {en
              ? 'After 5 wrong attempts, login is locked for 5 minutes.'
              : 'パスワードを5回間違えると、5分間ログインできなくなります。'}
          </p>
        </form>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'announcements', label: en ? 'Announcements' : 'お知らせ', icon: Megaphone },
    { id: 'greetings', label: en ? 'Greetings' : '挨拶', icon: Users },
    { id: 'info', label: en ? 'Festival Info' : '開催情報', icon: Info },
    { id: 'projects', label: en ? 'Class Projects' : 'クラス企画', icon: Layers },
    { id: 'schedules', label: en ? 'Timetable' : 'タイムテーブル', icon: Calendar },
    { id: 'cloud', label: en ? 'Cloudflare' : 'Cloudflare 保存', icon: CloudUpload },
    { id: 'settings', label: en ? 'Settings' : '設定', icon: Settings },
  ];

  const labelCls = 'block text-[11px] font-bold text-slate-600 mb-1';
  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600';

  return (
    <div className="space-y-5 pb-20">
      <div className="p-5 sm:p-6 rounded-2xl bg-emerald-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Unlock className="w-3 h-3" />
              {en ? 'Admin Mode Active' : '管理者モード有効'}
            </span>
            <span className="text-xs text-emerald-100/80 font-medium">
              {en ? `${resolveFestivalYear(formData)} Seikyo High School Festival` : `${resolveFestivalYear(formData)} 清教学園高校文化祭`}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">
            {en ? 'Event Information Management Panel' : 'イベント情報 総合更新パネル'}
          </h1>
          <p className="text-[11px] text-emerald-100/70 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {en ? 'Last cloud update: ' : 'クラウド最終更新: '}
            {formatIso(lastUpdated)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {dirty && (
            <span className="text-[11px] font-bold bg-amber-400 text-amber-950 px-2.5 py-1 rounded-full">
              {en ? 'Unsaved changes' : '未保存の変更あり'}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              setIsAdminLoggedIn(false);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors border border-white/20 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{en ? 'Logout' : 'ログアウト'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-lg border font-bold text-sm flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {toast.type === 'ok' ? <Check className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex p-1.5 bg-slate-100 rounded-xl space-x-1 overflow-x-auto text-xs font-bold">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                isActive ? 'bg-white text-emerald-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'announcements' && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500 text-white rounded-lg">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {en ? `Announcements (${formData.announcements.length})` : `お知らせ (${formData.announcements.length}件)`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {en
                      ? 'Add, edit, pin or delete announcements, then press Save.'
                      : 'お知らせの追加・編集・固定・削除ができます。編集後は「保存」を押してください。'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={addAnnouncement}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{en ? 'New Announcement' : 'お知らせを追加'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAnnouncements}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 disabled:opacity-60 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{busy ? (en ? 'Saving...' : '保存中...') : en ? 'Save' : '保存'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs">
              <span className="font-bold text-amber-900">{en ? 'Bulk broadcast portal:' : '一括配信ポータル:'}</span>
              <a
                href={ANNOUNCEMENT_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 underline font-bold"
              >
                <span>{en ? 'Open Portal' : '配信サイトを開く'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(ANNOUNCEMENT_PORTAL_URL);
                  setCopiedPortalUrl(true);
                  setTimeout(() => setCopiedPortalUrl(false), 2500);
                }}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
              >
                {copiedPortalUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPortalUrl ? (en ? 'Copied' : 'コピー完了') : en ? 'Copy URL' : 'URLコピー'}</span>
              </button>
            </div>

            {formData.announcements.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <Radio className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500">
                  {en ? 'No announcements. Press New Announcement to add one.' : 'お知らせはありません。「お知らせを追加」から作成できます。'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {formData.announcements.map((ann) => {
                  const isEditing = editingAnnId === ann.id;
                  return (
                    <div
                      key={ann.id}
                      className={`rounded-xl border ${
                        ann.isPinned ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      {isEditing ? (
                        <div className="p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className={labelCls}>{en ? 'Category' : '分類'}</label>
                              <select
                                value={ann.category}
                                onChange={(e) => updateAnnouncement(ann.id, { category: e.target.value as Announcement['category'] })}
                                className={inputCls}
                              >
                                {CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className={labelCls}>{en ? 'Date and time' : '日時'}</label>
                              <input
                                value={ann.timestamp}
                                onChange={(e) => updateAnnouncement(ann.id, { timestamp: e.target.value })}
                                className={inputCls}
                              />
                            </div>
                          </div>
                          <div>
                            <label className={labelCls}>{en ? 'Title' : 'タイトル'}</label>
                            <input
                              value={ann.title}
                              onChange={(e) => updateAnnouncement(ann.id, { title: e.target.value })}
                              placeholder={en ? 'Enter a short title...' : '短いタイトルを入力...'}
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>{en ? 'Message' : '内容'}</label>
                            <textarea
                              value={ann.content}
                              onChange={(e) => updateAnnouncement(ann.id, { content: e.target.value })}
                              rows={3}
                              placeholder={en ? 'Enter the message...' : 'お知らせの本文を入力...'}
                              className={inputCls}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!!ann.isPinned}
                                onChange={(e) => updateAnnouncement(ann.id, { isPinned: e.target.checked })}
                                className="w-4 h-4 accent-emerald-700"
                              />
                              <span>{en ? 'Pin to top' : '最上部に固定する'}</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => removeAnnouncement(ann.id)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{en ? 'Delete' : '削除'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAnnId(null)}
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 text-white text-xs font-bold cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{en ? 'Done' : '編集を完了'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                  ann.category === '重要'
                                    ? 'bg-rose-500 text-white'
                                    : ann.category === '混雑情報'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {ann.category}
                              </span>
                              <span className="text-xs text-slate-500">{ann.timestamp}</span>
                              {ann.isPinned && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                                  <Pin className="w-3 h-3" />
                                  {en ? 'Pinned' : '最上部固定中'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateAnnouncement(ann.id, { isPinned: !ann.isPinned })}
                                title={en ? 'Pin or unpin' : '固定を切り替え'}
                                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAnnId(ann.id)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>{en ? 'Edit' : '編集'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeAnnouncement(ann.id)}
                                className="p-2 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 mt-2">
                            {ann.title || (en ? '(No title)' : '（タイトルなし）')}
                          </h4>
                          <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap leading-relaxed">
                            {ann.content || (en ? '(No message)' : '（内容なし）')}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'greetings' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-800 text-white rounded-lg">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {en ? `Greetings (${formData.greetings.length})` : `挨拶 (${formData.greetings.length}件)`}
                </h2>
                <p className="text-xs text-slate-500">
                  {en ? 'Edit the greetings shown on the site.' : 'サイトに表示される挨拶を編集できます。'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSaveGreetings}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-950 disabled:opacity-60 text-white font-bold text-xs shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{busy ? (en ? 'Saving...' : '保存中...') : en ? 'Save Greetings' : '挨拶を保存'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {formData.greetings.map((g) => {
              const isEditing = editingGreetingId === g.id;
              return (
                <div key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-emerald-800">{g.role}</div>
                      <div className="text-sm font-bold text-slate-900 truncate">{g.name || (en ? '(No name)' : '（氏名なし）')}</div>
                      <div className="text-xs text-slate-500 truncate">{g.themeTitle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingGreetingId(isEditing ? null : g.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                      <span>{isEditing ? (en ? 'Close' : '閉じる') : en ? 'Edit' : '編集'}</span>
                    </button>
                  </div>
                  {isEditing && (
                    <div className="p-4 pt-0 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{en ? 'Role' : '役職'}</label>
                          <input value={g.role} onChange={(e) => updateGreeting(g.id, { role: e.target.value })} className={inputCls} />
                        </div>
                        <div>
                          <label className={labelCls}>{en ? 'Name' : '氏名'}</label>
                          <input value={g.name} onChange={(e) => updateGreeting(g.id, { name: e.target.value })} className={inputCls} />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>{en ? 'Heading' : 'タイトル'}</label>
                        <input value={g.themeTitle} onChange={(e) => updateGreeting(g.id, { themeTitle: e.target.value })} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>{en ? 'Message' : '本文'}</label>
                        <textarea value={g.message} onChange={(e) => updateGreeting(g.id, { message: e.target.value })} rows={5} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>{en ? 'Note' : '補足'}</label>
                        <input value={g.profileNote || ''} onChange={(e) => updateGreeting(g.id, { profileNote: e.target.value })} className={inputCls} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'info' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-slate-800 text-white rounded-lg">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{en ? 'Festival Info' : '開催情報'}</h2>
              <p className="text-xs text-slate-500">
                {en ? 'Title, theme and dates shown on the home page.' : 'ホーム画面に表示される文化祭名・テーマ・会期です。'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className={labelCls}>{en ? 'Year (4 digits)' : '年度（西暦4桁）'}</label>
              <input
                value={String(formData.festivalYear || '')}
                onChange={(e) => setFormData((prev) => ({ ...prev, festivalYear: e.target.value }))}
                placeholder="2027"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{en ? 'Festival name' : '文化祭名'}</label>
              <input
                value={formData.festivalTitle}
                onChange={(e) => setFormData((prev) => ({ ...prev, festivalTitle: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{en ? 'Theme' : 'テーマ'}</label>
              <input
                value={formData.festivalTheme}
                onChange={(e) => setFormData((prev) => ({ ...prev, festivalTheme: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{en ? 'Dates' : '会期'}</label>
              <input
                value={formData.dates}
                onChange={(e) => setFormData((prev) => ({ ...prev, dates: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveInfo}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-950 disabled:opacity-60 text-white font-bold text-xs shadow-xs cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? (en ? 'Saving...' : '保存中...') : en ? 'Save Festival Info' : '開催情報を保存'}</span>
          </button>
        </div>
      )}

      {activeTab === 'projects' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-800 text-white rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {en ? `Class Projects (${formData.projects.length})` : `クラス企画 (${formData.projects.length}件)`}
              </h2>
              <p className="text-xs text-slate-500">
                {en
                  ? 'Read-only list. Edit projects in the spreadsheet or GAS portal.'
                  : '一覧の確認用です。企画の編集はスプレッドシートまたは配信ポータルから行います。'}
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={projectQuery}
              onChange={(e) => setProjectQuery(e.target.value)}
              placeholder={en ? 'Search by class, title, category, location...' : 'クラス・企画名・カテゴリ・会場で検索...'}
              className={`${inputCls} pl-9`}
            />
          </div>

          <p className="text-[11px] text-slate-500">
            {en ? `${filteredProjects.length} results` : `${filteredProjects.length}件が一致`}
          </p>

          {filteredProjects.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
              {en ? 'No projects match your search.' : '条件に一致する企画がありません。'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredProjects.map((proj) => (
                <div key={proj.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="bg-emerald-900 text-white text-xs font-bold px-2.5 py-1 rounded-lg">{proj.classNumber}</span>
                    <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-600">{proj.category}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{proj.title}</h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{proj.catchphrase}</p>
                  <p className="text-[11px] text-slate-600">
                    {proj.building} {proj.floor} {proj.location}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'schedules' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-sky-700 text-white rounded-lg">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {en ? `Timetable (${formData.schedules.length})` : `タイムテーブル (${formData.schedules.length}件)`}
                </h2>
                <p className="text-xs text-slate-500">
                  {en ? 'Read-only list of stage programs.' : 'ステージ企画の一覧確認用です。'}
                </p>
              </div>
            </div>
            <div className="flex p-1 bg-slate-100 rounded-lg gap-1 text-xs font-bold">
              {(['all', 'Day1', 'Day2', '両日'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setScheduleDay(d)}
                  className={`px-3 py-1.5 rounded-md cursor-pointer ${
                    scheduleDay === d ? 'bg-white text-emerald-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d === 'all' ? (en ? 'All' : 'すべて') : d}
                </button>
              ))}
            </div>
          </div>

          {filteredSchedules.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
              {en ? 'No programs for this filter.' : 'この条件の演目はありません。'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredSchedules.map((sch) => (
                <div key={sch.id} className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded">
                        {sch.day} {sch.startTime}〜{sch.endTime}
                      </span>
                      <span className="font-bold text-slate-800">{sch.title}</span>
                      {sch.isImportant && (
                        <span className="text-[10px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">
                          {en ? 'Important' : '重要'}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-500 mt-1 truncate">
                      {en ? `Performer: ${sch.performer}` : `出演: ${sch.performer}`} | 会場: {sch.venue}
                    </p>
                  </div>
                  <span className="bg-white border border-slate-200 px-2 py-1 rounded text-slate-600 font-medium shrink-0">{sch.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'cloud' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-800 text-white rounded-lg">
                <CloudUpload className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{en ? 'Cloudflare Content Storage' : 'Cloudflare データ保存'}</h2>
                <p className="text-xs text-slate-600">
                  {en
                    ? 'Publish content from Cloudflare D1 instead of Google Sheets.'
                    : 'お知らせ・挨拶・開催情報・企画を Cloudflare D1 から配信します。'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 bg-white border border-emerald-200 rounded-xl">
                <div className="text-[10px] font-bold text-slate-500">{en ? 'Announcements' : 'お知らせ'}</div>
                <div className="text-xl font-bold text-emerald-900">{formData.announcements.length}</div>
              </div>
              <div className="p-3 bg-white border border-emerald-200 rounded-xl">
                <div className="text-[10px] font-bold text-slate-500">{en ? 'Greetings' : '挨拶'}</div>
                <div className="text-xl font-bold text-emerald-900">{formData.greetings.length}</div>
              </div>
              <div className="p-3 bg-white border border-emerald-200 rounded-xl">
                <div className="text-[10px] font-bold text-slate-500">{en ? 'Projects' : 'クラス企画'}</div>
                <div className="text-xl font-bold text-emerald-900">{formData.projects.length}</div>
              </div>
              <div className="p-3 bg-white border border-emerald-200 rounded-xl">
                <div className="text-[10px] font-bold text-slate-500">{en ? 'Timetable' : 'タイムテーブル'}</div>
                <div className="text-xl font-bold text-emerald-900">{formData.schedules.length}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-900 hover:bg-emerald-950 disabled:opacity-60 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{busy ? (en ? 'Saving...' : '保存中...') : en ? 'Save All Changes' : '変更をすべて保存'}</span>
              </button>
              <button
                type="button"
                onClick={handlePullCloud}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 font-bold text-xs border border-slate-300 shadow-xs transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                <span>{en ? 'Reload from Cloudflare' : 'クラウドから最新を読み込む'}</span>
              </button>
              <button
                type="button"
                onClick={handleJsonExport}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-300 shadow-xs transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{en ? 'Export JSON' : 'JSONを書き出す'}</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-300 shadow-xs transition-all cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{en ? 'Import JSON' : 'JSONを読み込む'}</span>
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleJsonUpload(file);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {cloudStatus && (
              <p className="text-xs font-bold text-emerald-900 bg-white border border-emerald-200 rounded-lg px-3 py-2">{cloudStatus}</p>
            )}

            <p className="text-[11px] text-slate-600 leading-relaxed">
              {en
                ? 'Saving only sends the section you edited. Other sections in D1 stay unchanged. Import JSON loads the file into the form first; press Save to publish it.'
                : '保存は編集した項目だけを送ります。D1 のほかの項目はそのまま残ります。JSON の読み込みはフォームに入るだけです。「保存」を押すと公開されます。'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">{en ? 'Reset Local Cache' : 'この端末のキャッシュを初期化'}</h3>
            <p className="text-xs text-slate-500">
              {en
                ? 'Restore the browser cache to the default festival preset. Cloudflare D1 data is not changed.'
                : 'このブラウザ内のキャッシュを初期データに戻します。Cloudflare D1 のデータは変わりません。'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (confirm(en ? 'Reset local cache back to initial data?' : 'この端末のキャッシュを初期データに戻しますか？')) {
                  onResetData();
                  showToast('ok', en ? 'Reset to initial data' : '初期データにリセットしました');
                }
              }}
              className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 text-xs font-bold transition-colors cursor-pointer"
            >
              {en ? 'Restore Initial Preset' : '初期データに復元'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
