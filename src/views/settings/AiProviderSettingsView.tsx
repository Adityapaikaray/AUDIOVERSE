import { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { formatIndianDate } from '../../lib/i18n';

interface AiConnectionStatus {
  connectionType: 'managed' | 'google_oauth' | 'gemini_api_key';
  provider: string;
  credentialStatus: 'active' | 'invalid' | 'expired';
  googleAccountEmail: string;
  googleProjectId: string;
  maskedKey: string;
  keyFingerprint: string;
  connectedAt: string;
  lastValidatedAt: string | null;
}

export function AiProviderSettingsView({
  isAuthenticated,
  onToast,
  onSignIn,
}: {
  isAuthenticated: boolean;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onSignIn: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<AiConnectionStatus | null>(null);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    void fetchStatus();
  }, [isAuthenticated]);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/settings/ai-connection');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch AI connection status.');
      setStatus(json);
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load AI settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleUseManaged = async () => {
    setDisconnecting(true);
    try {
      const res = await authFetch('/api/settings/ai-connection', { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to switch to managed AI.');
      onToast('success', 'Switched to AUDIOVERSE Managed AI.');
      await fetchStatus();
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Switch failed.');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKeyInput.trim()) {
      onToast('error', 'Please paste a valid Gemini API key.');
      return;
    }
    setSavingKey(true);
    try {
      const res = await authFetch('/api/settings/gemini-key', {
        method: 'POST',
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save Gemini API key.');
      onToast('success', 'Gemini API key connected and verified successfully.');
      setApiKeyInput('');
      await fetchStatus();
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'API key verification failed.');
    } finally {
      setSavingKey(false);
    }
  };

  const handleTestKey = async () => {
    setTestingKey(true);
    try {
      const res = await authFetch('/api/settings/gemini-key/test', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Connection test failed.');
      onToast('success', json.message || 'Gemini connected successfully.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Test failed.');
    } finally {
      setTestingKey(false);
    }
  };

  const handleRemoveKey = async () => {
    if (!window.confirm('Are you sure you want to remove your Gemini API key? You will return to AUDIOVERSE Managed AI.')) {
      return;
    }
    await handleUseManaged();
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-10 text-center space-y-3 luxury-shadow">
        <KeyRound className="w-7 h-7 text-[#8175C9] mx-auto" strokeWidth={1.5} />
        <h2 className="text-xl font-semibold text-[#252432]">Connect Your AI Engine</h2>
        <p className="text-sm text-[#777783] max-w-md mx-auto">
          Sign in with Google to configure AUDIOVERSE Managed AI or connect your personal Gemini API key.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white transition-colors"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-12 flex items-center justify-center gap-2 text-sm text-[#777783] luxury-shadow">
        <Loader2 className="w-4 h-4 animate-spin text-[#8175C9]" />
        <span>Loading AI connection options...</span>
      </div>
    );
  }

  const isManaged = status?.connectionType === 'managed';
  const isApiKey = status?.connectionType === 'gemini_api_key';
  const isGoogleOAuth = status?.connectionType === 'google_oauth';

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          AI Provider Settings
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Connect Your AI Engine
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Choose how AUDIOVERSE AI powers your audio creations. Use our managed AI service or connect your own Google AI account.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Managed */}
        <div
          className={`rounded-2xl bg-white border p-6 flex flex-col justify-between gap-5 luxury-shadow ${
            isManaged ? 'border-[#8175C9]' : 'border-[#ECECF1]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#252432]">AUDIOVERSE Managed AI</h3>
              {isManaged && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0EDFA] text-[#8175C9] text-xs font-medium">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-[#777783] leading-relaxed">
              Start creating instantly with AUDIOVERSE AI. No API key or Google Cloud configuration required.
            </p>
            <p className="text-[11px] text-[#389B75] font-medium pt-2 border-t border-[#ECECF1]">
              Managed connection (Consumes platform credits)
            </p>
          </div>

          <button
            type="button"
            disabled={isManaged || disconnecting}
            onClick={handleUseManaged}
            className={`w-full py-2.5 rounded-xl text-xs font-medium transition-colors ${
              isManaged
                ? 'bg-[#FAFAFC] border border-[#ECECF1] text-[#777783] cursor-default'
                : 'bg-[#8175C9] hover:bg-[#6E62B6] text-white'
            }`}
          >
            {isManaged ? 'Using AUDIOVERSE AI' : 'Use AUDIOVERSE AI'}
          </button>
        </div>

        {/* Card 2: Google Cloud */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-col justify-between gap-5 luxury-shadow opacity-9opath">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#252432]">Connect Google Cloud</h3>
              <span className="text-[11px] font-medium text-[#B99A70] bg-[#FFFDF9] px-2.5 py-1 rounded-full border border-[#B99A70]/30">
                ADC / OAuth Preview
              </span>
            </div>
            <p className="text-xs text-[#777783] leading-relaxed">
              Authorize a supported Google Cloud connection to use your own project's Gemini access.
            </p>
            <p className="text-[11px] text-[#777783] pt-2 border-t border-[#ECECF1]">
              {isGoogleOAuth && status?.googleAccountEmail
                ? `Connected: ${status.googleAccountEmail}`
                : 'Recommended alternative: Use Gemini API Key below for instant setup.'}
            </p>
          </div>

          <button
            type="button"
            disabled
            className="w-full py-2.5 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#777783] cursor-not-allowed"
            title="Google Cloud OAuth delegated access requires IAM project setup"
          >
            Coming Soon (Use API Key)
          </button>
        </div>

        {/* Card 3: Gemini API Key */}
        <div
          className={`rounded-2xl bg-white border p-6 flex flex-col justify-between gap-5 luxury-shadow ${
            isApiKey ? 'border-[#8175C9]' : 'border-[#ECECF1]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#252432]">Connect Gemini API Key</h3>
              {isApiKey && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0EDFA] text-[#8175C9] text-xs font-medium">
                  <Check className="w-3.5 h-3.5" strokeWidth={2} />
                  Connected
                </span>
              )}
            </div>
            <p className="text-xs text-[#777783] leading-relaxed">
              Use your own Gemini API key and associated Google project quota.
            </p>

            {isApiKey ? (
              <div className="space-y-2 pt-2 border-t border-[#ECECF1] text-xs">
                <div className="flex items-center justify-between font-mono-tabular text-[#252432]">
                  <span>{status.maskedKey}</span>
                  <span className="text-[11px] text-[#389B75]">Verified</span>
                </div>
                {status.lastValidatedAt && (
                  <p className="text-[11px] text-[#777783]">
                    Last validated: {formatIndianDate(status.lastValidatedAt)}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2 pt-2 border-t border-[#ECECF1]">
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Paste your Gemini API key"
                    className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] pl-3.5 pr-10 py-2.5 text-xs font-mono-tabular text-[#252432] focus:outline-none focus:border-[#8175C9]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-2.5 text-[#777783] hover:text-[#252432]"
                    aria-label="Toggle visibility"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2">
            {isApiKey ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testingKey}
                  onClick={handleTestKey}
                  className="flex-1 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5"
                >
                  {testingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>Test Key</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemoveKey}
                  className="py-2 px-3 rounded-xl bg-[#FFF5F5] border border-[#FED7D7] hover:bg-[#FFE3E3] text-xs font-medium text-[#E53E3E]"
                  title="Remove API Key"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={savingKey || !apiKeyInput.trim()}
                onClick={handleSaveApiKey}
                className="w-full py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {savingKey ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Verifying & Saving...</span>
                  </>
                ) : (
                  <span>Connect API Key</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-4 luxury-shadow">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#252432]">
          <Shield className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
          <span>Security & Credential Governance</span>
        </div>
        <p className="text-xs text-[#777783] leading-relaxed">
          Your credentials are encrypted with AES-256-GCM and used only by our secure backend to process your requests. AUDIOVERSE AI never asks for your Google password and never exposes your API key to browser JavaScript.
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#ECECF1] text-xs">
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#8175C9] hover:underline flex items-center gap-1 font-medium"
          >
            <span>Get Gemini API Key</span>
            <Sparkles className="w-3 h-3" />
          </a>
          <a
            href="https://ai.google.dev/gemini-api/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#777783] hover:text-[#252432]"
          >
            Gemini API Documentation
          </a>
        </div>
      </div>
    </div>
  );
}
