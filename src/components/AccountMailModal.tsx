import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { formatShort } from '../game/format';
import { EggDashEngine } from '../game/engine';
import { GameSnapshot } from '../game/types';
import {
  CloudLeaderboardRow,
  fetchCloudLeaderboard,
  getAccessToken,
  googleSignIn,
  initAuth,
  loadCloudSave,
  logout,
  syncCloudProfileAndSave,
} from '../lib/firebase';
import {
  GmailMessageDetail,
  GmailMessageSummary,
  getGmailMessage,
  listGmailMessages,
  sendGmailMessage,
  trashGmailMessage,
} from '../lib/gmail';

interface AccountMailModalProps {
  initialTab: 'cloud' | 'gmail';
  snap: GameSnapshot;
  engine: EggDashEngine;
  onClose: () => void;
}

export function GoogleSignInButton({
  onClick,
  loading,
}: {
  onClick: () => void;
  loading: boolean;
}) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="mx-auto flex items-center gap-3 rounded-xl border-2 border-[#747775] bg-white px-4 py-2.5 text-sm font-semibold text-[#1f1f1f] shadow-[0_3px_0_rgba(30,27,75,0.2)] transition active:translate-y-0.5 disabled:opacity-60"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="h-5 w-5 shrink-0"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
      <span>{loading ? 'Signing in...' : 'Sign in with Google'}</span>
    </button>
  );
}

export function AccountMailModal({
  initialTab,
  snap,
  engine,
  onClose,
}: AccountMailModalProps) {
  const [tab, setTab] = useState<'cloud' | 'gmail'>(initialTab);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Cloud state
  const [cloudBusy, setCloudBusy] = useState(false);
  const [leaderboard, setLeaderboard] = useState<CloudLeaderboardRow[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  // Gmail state (never mocked — live API only)
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [mailLoading, setMailLoading] = useState(false);
  const [selectedMail, setSelectedMail] = useState<GmailMessageDetail | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);

  // Explicit confirmation dialogs before mutating Gmail data
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmTrashId, setConfirmTrashId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const unsub = initAuth((u, tok) => {
      setUser(u);
      setToken(tok);
      setIsCheckingAuth(false);
    });
    return unsub;
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    if (!user) return;
    setLbLoading(true);
    try {
      const rows = await fetchCloudLeaderboard();
      setLeaderboard(rows);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load leaderboard');
    } finally {
      setLbLoading(false);
    }
  }, [user]);

  const refreshInbox = useCallback(async (activeToken: string | null) => {
    if (!activeToken) {
      setNeedsReauth(true);
      return;
    }
    setMailLoading(true);
    setErrorMsg('');
    setNeedsReauth(false);
    try {
      const list = await listGmailMessages(activeToken, 12);
      setMessages(list);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setToken(null);
        setNeedsReauth(true);
        setErrorMsg('Gmail session expired. Please sign in with Google again.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not fetch Gmail messages.');
      }
    } finally {
      setMailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'cloud' && user) void refreshLeaderboard();
  }, [tab, user, refreshLeaderboard]);

  useEffect(() => {
    if (tab === 'gmail' && user && token) void refreshInbox(token);
  }, [tab, user, token, refreshInbox]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg('');
    setStatus('');
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsReauth(false);
      setStatus(`Signed in as ${res.user.email ?? res.user.displayName ?? 'Player'}`);
    } catch {
      setErrorMsg('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setMessages([]);
    setSelectedMail(null);
    setLeaderboard([]);
    setStatus('Signed out.');
  };

  const handleSaveCloud = async () => {
    setCloudBusy(true);
    setErrorMsg('');
    setStatus('');
    try {
      await syncCloudProfileAndSave(snap.saveData);
      setStatus('Progress & leaderboard score saved to cloud!');
      await refreshLeaderboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cloud save failed.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleLoadCloud = async () => {
    setCloudBusy(true);
    setErrorMsg('');
    setStatus('');
    try {
      const cloudSave = await loadCloudSave();
      if (!cloudSave) {
        setStatus('No cloud save found yet for this account.');
      } else {
        engine.applyCloudSave(cloudSave);
        setStatus('Loaded your latest cloud save!');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load cloud save.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleOpenMessage = async (id: string) => {
    if (!token) {
      setNeedsReauth(true);
      return;
    }
    setMailLoading(true);
    setErrorMsg('');
    try {
      const detail = await getGmailMessage(token, id);
      setSelectedMail(detail);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setToken(null);
        setNeedsReauth(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load email.');
      }
    } finally {
      setMailLoading(false);
    }
  };

  const executeSendEmail = async () => {
    setConfirmSend(false);
    if (!token) {
      setNeedsReauth(true);
      return;
    }
    setMailLoading(true);
    setErrorMsg('');
    try {
      await sendGmailMessage(token, composeTo, composeSubject, composeBody);
      setStatus('Email sent successfully!');
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      await refreshInbox(token);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setToken(null);
        setNeedsReauth(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to send email.');
      }
    } finally {
      setMailLoading(false);
    }
  };

  const executeTrashEmail = async () => {
    const id = confirmTrashId;
    setConfirmTrashId(null);
    if (!id || !token) return;
    setMailLoading(true);
    setErrorMsg('');
    try {
      await trashGmailMessage(token, id);
      setStatus('Moved email to Trash.');
      if (selectedMail?.id === id) setSelectedMail(null);
      await refreshInbox(token);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setToken(null);
        setNeedsReauth(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to move email to Trash.');
      }
    } finally {
      setMailLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[28px] border-[4px] border-[#1e1b4b] bg-[#fffaf0] p-4 shadow-[0_10px_0_#1e1b4b]">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('cloud')}
              className={`egg-btn flex items-center gap-1.5 rounded-2xl border-[3px] border-[#1e1b4b] px-4 py-1.5 font-display text-sm font-bold ${
                tab === 'cloud'
                  ? 'bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-[0_3px_0_#1e1b4b]'
                  : 'bg-white text-slate-700'
              }`}
            >
              <Cloud className="h-4 w-4" />
              Cloud Save
            </button>
            <button
              onClick={() => setTab('gmail')}
              className={`egg-btn flex items-center gap-1.5 rounded-2xl border-[3px] border-[#1e1b4b] px-4 py-1.5 font-display text-sm font-bold ${
                tab === 'gmail'
                  ? 'bg-gradient-to-b from-rose-400 to-red-600 text-white shadow-[0_3px_0_#1e1b4b]'
                  : 'bg-white text-slate-700'
              }`}
            >
              <Mail className="h-4 w-4" />
              Gmail
            </button>
          </div>
          <button
            onClick={onClose}
            className="egg-btn flex h-9 w-9 items-center justify-center rounded-xl border-[3px] border-[#1e1b4b] bg-rose-500 text-white shadow-[0_3px_0_#1e1b4b]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status / Error banners */}
        {status && (
          <div className="mb-2 rounded-xl border-2 border-emerald-500 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
            {status}
          </div>
        )}
        {errorMsg && (
          <div className="mb-2 rounded-xl border-2 border-rose-500 bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-900">
            {errorMsg}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto pr-1">
          {isCheckingAuth ? (
            <div className="py-10 text-center text-sm font-bold text-slate-500">
              Checking Google account...
            </div>
          ) : !user ? (
            <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-6 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-[#1e1b4b] bg-sky-100">
                {tab === 'gmail' ? (
                  <Mail className="h-7 w-7 text-rose-600" />
                ) : (
                  <Cloud className="h-7 w-7 text-sky-600" />
                )}
              </div>
              <h3 className="font-display text-xl font-bold text-[#1e1b4b]">
                {tab === 'gmail' ? 'Connect Gmail' : 'Connect Google Account'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-sm text-xs font-semibold text-slate-600">
                {tab === 'gmail'
                  ? 'Sign in with Google to read, send, and manage your Gmail messages directly inside Egg Dash. Access is strictly permission-based and stays in memory.'
                  : 'Sign in with Google to back up your Egg Dash progress to Cloud Firestore (asia-south1) and appear on the live leaderboard.'}
              </p>
              <div className="mt-5">
                <GoogleSignInButton onClick={handleLogin} loading={isLoggingIn} />
              </div>
            </div>
          ) : tab === 'cloud' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                <div>
                  <div className="font-display text-sm font-bold text-[#1e1b4b]">
                    {user.displayName || 'Player'}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">{user.email}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="egg-btn flex items-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={cloudBusy}
                  onClick={handleSaveCloud}
                  className="egg-btn flex items-center justify-center gap-2 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-emerald-400 to-green-600 px-4 py-3 font-display text-sm font-bold text-white shadow-[0_3px_0_#1e1b4b] disabled:opacity-50"
                >
                  <CloudUpload className="h-4 w-4" />
                  {cloudBusy ? 'Syncing...' : 'Save to Cloud'}
                </button>
                <button
                  disabled={cloudBusy}
                  onClick={handleLoadCloud}
                  className="egg-btn flex items-center justify-center gap-2 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-sky-400 to-blue-600 px-4 py-3 font-display text-sm font-bold text-white shadow-[0_3px_0_#1e1b4b] disabled:opacity-50"
                >
                  <CloudDownload className="h-4 w-4" />
                  Load Cloud Save
                </button>
              </div>

              <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1e1b4b]">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    Cloud Leaderboard
                  </div>
                  <button
                    onClick={() => void refreshLeaderboard()}
                    className="rounded-lg border-2 border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700"
                  >
                    Refresh
                  </button>
                </div>
                {lbLoading ? (
                  <div className="py-4 text-center text-xs font-bold text-slate-400">Loading rankings...</div>
                ) : leaderboard.length === 0 ? (
                  <div className="py-4 text-center text-xs font-semibold text-slate-500">
                    No cloud scores yet. Save to Cloud to post the first score!
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {leaderboard.map((row, idx) => (
                      <div
                        key={row.uid}
                        className="flex items-center justify-between rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 text-slate-500">#{idx + 1}</span>
                          <span className="text-[#1e1b4b]">{row.displayName}</span>
                        </div>
                        <div className="font-mono text-amber-700">
                          ${formatShort(row.coins)} · R{row.rebirths}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : needsReauth || !token ? (
            <div className="rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-6 text-center">
              <p className="text-xs font-bold text-slate-700">
                Reconnect your Google session to load live Gmail messages (tokens stay in memory only).
              </p>
              <div className="mt-4">
                <GoogleSignInButton onClick={handleLogin} loading={isLoggingIn} />
              </div>
            </div>
          ) : composeOpen ? (
            <div className="space-y-2.5 rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#1e1b4b]">Compose Email</span>
                <button
                  onClick={() => setComposeOpen(false)}
                  className="text-xs font-bold text-slate-500 underline"
                >
                  Back to Inbox
                </button>
              </div>
              <input
                type="email"
                placeholder="To (e.g. player@example.com)"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                className="w-full rounded-xl border-2 border-[#1e1b4b] px-3 py-2 text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="Subject"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                className="w-full rounded-xl border-2 border-[#1e1b4b] px-3 py-2 text-xs font-semibold"
              />
              <textarea
                rows={4}
                placeholder="Write your message..."
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                className="w-full rounded-xl border-2 border-[#1e1b4b] px-3 py-2 text-xs font-semibold"
              />
              <button
                disabled={!composeTo.trim() || !composeSubject.trim() || mailLoading}
                onClick={() => setConfirmSend(true)}
                className="egg-btn flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-rose-400 to-red-600 py-2 font-display text-sm font-bold text-white shadow-[0_3px_0_#1e1b4b] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                Send Email
              </button>
            </div>
          ) : selectedMail ? (
            <div className="space-y-2.5 rounded-2xl border-[3px] border-[#1e1b4b] bg-white p-3">
              <div className="flex items-center justify-between gap-2 border-b-2 border-slate-100 pb-2">
                <button
                  onClick={() => setSelectedMail(null)}
                  className="rounded-lg border-2 border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700"
                >
                  Back
                </button>
                <button
                  onClick={() => setConfirmTrashId(selectedMail.id)}
                  className="flex items-center gap-1 rounded-lg border-2 border-rose-400 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Move to Trash
                </button>
              </div>
              <div className="font-display text-base font-bold text-[#1e1b4b]">
                {selectedMail.subject}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                From: {selectedMail.from} · {selectedMail.date}
              </div>
              <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-sans text-xs text-slate-800">
                {selectedMail.body}
              </pre>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-600">{user.email}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void refreshInbox(token)}
                    disabled={mailLoading}
                    className="egg-btn flex items-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-white px-2.5 py-1 text-xs font-bold text-[#1e1b4b]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${mailLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    onClick={() => setComposeOpen(true)}
                    className="egg-btn flex items-center gap-1 rounded-xl border-2 border-[#1e1b4b] bg-gradient-to-b from-rose-400 to-red-600 px-3 py-1 text-xs font-bold text-white"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Compose
                  </button>
                </div>
              </div>

              {mailLoading ? (
                <div className="py-8 text-center text-xs font-bold text-slate-400">
                  Loading live Gmail messages...
                </div>
              ) : messages.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white py-8 text-center text-xs font-semibold text-slate-500">
                  No messages found in your Gmail inbox.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {messages.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => void handleOpenMessage(m.id)}
                      className={`w-full rounded-2xl border-[2px] border-[#1e1b4b] p-2.5 text-left transition hover:bg-amber-50 ${
                        m.unread ? 'bg-sky-50' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-extrabold text-[#1e1b4b]">
                          {m.subject}
                        </span>
                        {m.unread && (
                          <span className="shrink-0 rounded-full bg-sky-500 px-2 py-0.5 text-[9px] font-bold text-white">
                            NEW
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] font-semibold text-slate-500">
                        {m.from}
                      </div>
                      <div className="mt-1 truncate text-[11px] text-slate-600">{m.snippet}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Explicit Send Confirmation Dialog */}
        {confirmSend && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[24px] bg-slate-950/55 p-4">
            <div className="w-full max-w-sm rounded-2xl border-[3px] border-[#1e1b4b] bg-[#fffaf0] p-4 shadow-[0_6px_0_#1e1b4b]">
              <h4 className="font-display text-base font-bold text-[#1e1b4b]">Send this email?</h4>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                To: <span className="text-[#1e1b4b]">{composeTo}</span>
                <br />
                Subject: <span className="text-[#1e1b4b]">{composeSubject}</span>
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  onClick={() => setConfirmSend(false)}
                  className="rounded-xl border-2 border-[#1e1b4b] bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void executeSendEmail()}
                  className="rounded-xl border-2 border-[#1e1b4b] bg-rose-500 px-4 py-1.5 text-xs font-bold text-white"
                >
                  Confirm Send
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Explicit Trash Confirmation Dialog */}
        {confirmTrashId && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[24px] bg-slate-950/55 p-4">
            <div className="w-full max-w-sm rounded-2xl border-[3px] border-[#1e1b4b] bg-[#fffaf0] p-4 shadow-[0_6px_0_#1e1b4b]">
              <h4 className="font-display text-base font-bold text-[#1e1b4b]">Move email to Trash?</h4>
              <p className="mt-1 text-xs font-semibold text-slate-600">
                This will move the selected message to your Gmail Trash folder.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  onClick={() => setConfirmTrashId(null)}
                  className="rounded-xl border-2 border-[#1e1b4b] bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void executeTrashEmail()}
                  className="rounded-xl border-2 border-[#1e1b4b] bg-rose-600 px-4 py-1.5 text-xs font-bold text-white"
                >
                  Confirm Trash
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
