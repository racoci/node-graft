import React, { useState, useEffect, useRef } from 'react';
import { 
  Brain, 
  Send, 
  Sparkles, 
  Key, 
  Eye, 
  EyeOff, 
  Wand2, 
  Code2, 
  AlertCircle, 
  CheckCircle,
  Loader2,
  Trash2,
  Cpu
} from 'lucide-react';
import { VFSNode } from '../utils/vfs';

interface AIShaderAssistantProps {
  activePath: string;
  activeCode: string;
  onUpdateCode: (newCode: string) => void;
  traits: Record<string, number>;
  composedResult: any;
  lang: 'en' | 'pt';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  isStreaming?: boolean;
}

const PROVIDERS = [
  { id: 'openai', name: 'OpenAI', defaultModel: 'gpt-4o-mini' },
  { id: 'anthropic', name: 'Anthropic Claude', defaultModel: 'claude-3-5-haiku-latest' }
];

const MODELS = {
  openai: [
    { id: 'gpt-4o-mini', name: 'gpt-4o-mini (Fast & Cheap)' },
    { id: 'gpt-4o', name: 'gpt-4o (Smart)' },
    { id: 'o1-mini', name: 'o1-mini (Reasoning)' }
  ],
  anthropic: [
    { id: 'claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku' },
    { id: 'claude-3-5-sonnet-latest', name: 'Claude 3.5 Sonnet' }
  ]
};

export default function AIShaderAssistant({
  activePath,
  activeCode,
  onUpdateCode,
  traits,
  composedResult,
  lang,
}: AIShaderAssistantProps) {
  const [provider, setProvider] = useState<'openai' | 'anthropic'>('openai');
  const [model, setModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isKeyConfigured, setIsKeyConfigured] = useState(false);
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const t = {
    panelTitle: lang === 'pt' ? 'Assistente de Shaders IA' : 'AI Shader Assistant',
    apiKeyPlaceholder: lang === 'pt' ? 'Digite a sua chave de API...' : 'Enter your API Key...',
    providerLabel: lang === 'pt' ? 'Provedor:' : 'Provider:',
    modelLabel: lang === 'pt' ? 'Modelo:' : 'Model:',
    keySaved: lang === 'pt' ? 'Chave configurada para a sessão' : 'Key configured for session',
    keyNotSaved: lang === 'pt' ? 'Chave não configurada' : 'API Key not configured',
    saveKeyBtn: lang === 'pt' ? 'Salvar Chave' : 'Apply Key',
    clearKeyBtn: lang === 'pt' ? 'Remover' : 'Clear',
    inputPlaceholder: lang === 'pt' ? 'Pergunte algo ou solicite modificações...' : 'Ask something or request modifications...',
    actionOptimize: lang === 'pt' ? 'Otimizar Código' : 'Optimize Shader',
    actionFix: lang === 'pt' ? 'Corrigir Erro Ativo' : 'Fix Active Error',
    actionNoise: lang === 'pt' ? 'Injetar Ruído' : 'Inject Noise Helper',
    applyCode: lang === 'pt' ? 'Aplicar ao Editor' : 'Apply Code to Editor',
    applySuccess: lang === 'pt' ? 'Código aplicado com sucesso!' : 'Code successfully applied to Monaco!',
    noKeyWarning: lang === 'pt' 
      ? 'Por favor, insira a sua chave de API para o provedor selecionado para iniciar o chat.' 
      : 'Please enter your API key for the selected provider to begin chatting.',
    thinking: lang === 'pt' ? 'Pensando...' : 'Thinking...',
    clearChat: lang === 'pt' ? 'Limpar Chat' : 'Clear Chat'
  };

  // Load API Keys from sessionStorage on mount
  useEffect(() => {
    const keyName = provider === 'openai' ? 'NG_OPENAI_API_KEY' : 'NG_ANTHROPIC_API_KEY';
    const savedKey = sessionStorage.getItem(keyName) || '';
    setApiKey(savedKey);
    setIsKeyConfigured(!!savedKey);
    
    // Set default model for provider
    const defaultM = provider === 'openai' ? 'gpt-4o-mini' : 'claude-3-5-haiku-latest';
    setModel(defaultM);
  }, [provider]);

  // Scroll to bottom of message list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSaveKey = () => {
    if (!apiKey.trim()) return;
    const keyName = provider === 'openai' ? 'NG_OPENAI_API_KEY' : 'NG_ANTHROPIC_API_KEY';
    sessionStorage.setItem(keyName, apiKey.trim());
    setIsKeyConfigured(true);
    setErrorMsg(null);
  };

  const handleClearKey = () => {
    const keyName = provider === 'openai' ? 'NG_OPENAI_API_KEY' : 'NG_ANTHROPIC_API_KEY';
    sessionStorage.removeItem(keyName);
    setApiKey('');
    setIsKeyConfigured(false);
  };

  // Formulate the symmetrical context prompt
  const buildSystemPrompt = (): string => {
    const traitsJson = JSON.stringify(traits, null, 2);
    const isSuccess = composedResult?.success ?? true;
    const composedWgsl = composedResult?.wgsl || '';
    const compilerError = composedResult?.error || '';

    let errorSection = '';
    if (!isSuccess && compilerError) {
      errorSection = `\nCRITICAL: The raymarching composition engine currently has a compilation/parsing error:\n"""\n${compilerError}\n"""\nPlease help the user fix this issue as your primary priority.`;
    }

    return `You are an expert, world-class WebGPU WGSL Shader Assistant helping the user design procedural SDF (Signed Distance Function) models inside the NodeGraft workspace.
The user is working on file path: "${activePath}".

Here is the current source code of this file:
\`\`\`wgsl
${activeCode}
\`\`\`

Here is the fully resolved, composed WGSL shader bundle (composed recursively from all relative import paths):
\`\`\`wgsl
${composedWgsl}
\`\`\`

The current active slider trait parameter values configured for this prop are:
${traitsJson}
${errorSection}

Your task is to help the user design, refactor, optimize, or extend their procedural shaders.
GUIDELINES:
1. Always output complete, ready-to-run WGSL code updates inside single \`\`\`wgsl ... \`\`\` code blocks.
2. Ensure you adhere to WebGPU WGSL specifications (e.g. use proper suffix bindings, strict math types like f32, etc.).
3. Avoid generic placeholder code blocks or partial updates inside the \`\`\`wgsl block so the user can overwrite their editor cleanly in one-click.`;
  };

  const handleSend = async (customPrompt?: string) => {
    const textToSend = customPrompt || input;
    if (!textToSend.trim() && !customPrompt) return;
    if (!isKeyConfigured) {
      setErrorMsg(t.noKeyWarning);
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      role: 'user',
      content: textToSend.trim()
    };

    const assistantMsg: ChatMessage = {
      id: Math.random().toString(),
      role: 'assistant',
      content: '',
      isStreaming: true
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    if (!customPrompt) setInput('');

    try {
      const systemPrompt = buildSystemPrompt();
      const apiMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: textToSend.trim() }
      ];

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s hard timeout

      if (provider === 'openai') {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: model,
            messages: [
              { role: 'system', content: systemPrompt },
              ...apiMessages
            ],
            stream: true
          })
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error?.message || `OpenAI API returned status ${response.status}`);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let fullResponse = '';

        if (!reader) throw new Error('Response body stream is not readable.');

        let loopCap = 20000;
        while (loopCap > 0) {
          loopCap--;
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const cleanLine = line.trim();
            if (!cleanLine || !cleanLine.startsWith('data: ')) continue;
            
            const dataStr = cleanLine.substring(6);
            if (dataStr === '[DONE]') break;

            try {
              const parsed = JSON.parse(dataStr);
              const chunkText = parsed.choices?.[0]?.delta?.content || '';
              if (chunkText) {
                fullResponse += chunkText;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsg.id ? { ...m, content: fullResponse } : m
                  )
                );
              }
            } catch (e) {
              // Ignore partial JSON lines
            }
          }
        }
      } else {
        // Anthropic provider
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerously-allow-browser': 'true'
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: model,
            system: systemPrompt,
            messages: apiMessages.map(m => ({ role: m.role, content: m.content })),
            max_tokens: 4000,
            stream: true
          })
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error?.message || `Anthropic API returned status ${response.status}`);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let fullResponse = '';

        if (!reader) throw new Error('Response body stream is not readable.');

        let loopCap = 20000;
        while (loopCap > 0) {
          loopCap--;
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const cleanLine = line.trim();
            if (!cleanLine) continue;

            // Anthropic stream can have events and datas
            if (cleanLine.startsWith('data: ')) {
              try {
                const parsed = JSON.parse(cleanLine.substring(6));
                
                let chunkText = '';
                if (parsed.type === 'content_block_start') {
                  chunkText = parsed.content_block?.text || '';
                } else if (parsed.type === 'content_block_delta') {
                  chunkText = parsed.delta?.text || '';
                } else if (parsed.type === 'completion') {
                  chunkText = parsed.completion || '';
                }
                
                if (chunkText) {
                  fullResponse += chunkText;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantMsg.id ? { ...m, content: fullResponse } : m
                    )
                  );
                }
              } catch (e) {
                // Ignore parsing errors for non-json lines
              }
            }
          }
        }
      }

      // Finalize streaming state
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsg.id ? { ...m, isStreaming: false } : m
        )
      );

    } catch (err: any) {
      console.error('LLM API failure', err);
      setErrorMsg(err.message || 'Error occurred while querying the AI provider.');
      
      // Clean up the empty streaming message if nothing was returned
      setMessages((prev) =>
        prev.filter((m) => m.id !== assistantMsg.id || m.content !== '')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleApplySuggestion = (content: string) => {
    // Extract first code block (wgsl or raw)
    const match = content.match(/```wgsl([\s\S]*?)```/) || content.match(/```([\s\S]*?)```/);
    if (match) {
      const codeBlock = match[1].trim();
      onUpdateCode(codeBlock);
      alert(t.applySuccess);
    } else {
      alert(lang === 'pt' ? 'Nenhum bloco de código WGSL detectado na mensagem.' : 'No WGSL code block detected in the message.');
    }
  };

  const extractCodeBlock = (content: string): string | null => {
    const match = content.match(/```wgsl([\s\S]*?)```/) || content.match(/```([\s\S]*?)```/);
    return match ? match[1].trim() : null;
  };

  const handleClearHistory = () => {
    setMessages([]);
    setErrorMsg(null);
  };

  return (
    <div className="flex-1 p-4 bg-white dark:bg-zinc-950 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2 mb-3">
        <div className="flex items-center gap-1.5">
          <Brain size={14} className="text-emerald-500 animate-pulse" />
          <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
            {t.panelTitle}
          </h4>
        </div>
        {messages.length > 0 && (
          <button
            onClick={handleClearHistory}
            className="text-[9px] font-bold text-red-500 flex items-center gap-1 hover:underline"
            title={t.clearChat}
          >
            <Trash2 size={10} />
            {t.clearChat}
          </button>
        )}
      </div>

      {/* Config Bar */}
      <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/60 rounded-lg p-2.5 space-y-2 mb-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[9px] font-bold text-zinc-400 block mb-0.5">{t.providerLabel}</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as any)}
              className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1 text-[11px] outline-none"
            >
              {PROVIDERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[9px] font-bold text-zinc-400 block mb-0.5">{t.modelLabel}</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded p-1 text-[11px] outline-none"
            >
              {MODELS[provider].map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>

        {/* API Key Form */}
        <div className="pt-1.5 border-t border-zinc-100 dark:border-zinc-800 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[9px] text-zinc-400">
            <span className="font-bold uppercase flex items-center gap-0.5">
              <Key size={8} /> API Key
            </span>
            <span className={isKeyConfigured ? 'text-emerald-500 font-bold' : 'text-amber-500'}>
              {isKeyConfigured ? `✓ ${t.keySaved}` : `✗ ${t.keyNotSaved}`}
            </span>
          </div>
          <div className="flex gap-1">
            <div className="relative flex-1">
              <input
                type={showKey ? 'text' : 'password'}
                placeholder={t.apiKeyPlaceholder}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full pl-2 pr-7 py-1 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded text-[10px] outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-1.5 top-1.5 text-zinc-500 hover:text-zinc-300"
              >
                {showKey ? <EyeOff size={10} /> : <Eye size={10} />}
              </button>
            </div>
            
            {isKeyConfigured ? (
              <button
                onClick={handleClearKey}
                className="px-2 py-1 bg-red-900/20 border border-red-500/20 hover:bg-red-900/40 text-red-400 rounded text-[10px] font-bold transition-colors"
              >
                {t.clearKeyBtn}
              </button>
            ) : (
              <button
                onClick={handleSaveKey}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold transition-colors flex-shrink-0"
              >
                {t.saveKeyBtn}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Chat Messages Log */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-3 mb-3 min-h-[100px] border-b border-zinc-100 dark:border-zinc-900 pb-2">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500/80 p-5 space-y-3">
            <Sparkles className="h-8 w-8 text-emerald-400 animate-pulse" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                {lang === 'pt' ? 'Como posso te ajudar hoje?' : 'How can I assist you with shaders today?'}
              </p>
              <p className="text-[10px] text-zinc-400 max-w-[200px] mx-auto leading-relaxed">
                {lang === 'pt' 
                  ? 'Gere formas SDF, corrija erros de compilação ou otimize seu código em segundos.' 
                  : 'Generate SDF shapes, solve compilation warnings, or refactor WebGPU WGSL in seconds.'}
              </p>
            </div>
          </div>
        ) : (
          messages.map((m) => {
            const hasCode = extractCodeBlock(m.content) !== null;
            return (
              <div
                key={m.id}
                className={`flex flex-col gap-1 max-w-[90%] ${
                  m.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                }`}
              >
                <span className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                  {m.role === 'user' ? (lang === 'pt' ? 'Você' : 'User') : 'AI Assistant'}
                </span>
                
                <div
                  className={`p-2.5 rounded-lg text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-tr-none'
                      : 'bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-tl-none font-sans'
                  }`}
                >
                  {m.content}

                  {m.role === 'assistant' && m.content === '' && (
                    <span className="italic text-zinc-500 flex items-center gap-1.5 font-mono animate-pulse">
                      <Loader2 size={10} className="animate-spin text-emerald-500" />
                      {t.thinking}
                    </span>
                  )}
                </div>

                {hasCode && m.role === 'assistant' && (
                  <button
                    onClick={() => handleApplySuggestion(m.content)}
                    className="mt-1 text-[9px] font-bold px-2 py-1 bg-emerald-900/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500 hover:text-white rounded flex items-center gap-1 transition-all"
                  >
                    <Wand2 size={10} />
                    {t.applyCode}
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Compiler Error Auto-Action Section */}
      {composedResult && !composedResult.success && (
        <div className="bg-red-950/20 border border-red-500/20 rounded-lg p-2 flex items-center justify-between gap-3 mb-2 animate-bounce">
          <div className="flex items-center gap-1.5 text-red-400 text-[10px] min-w-0">
            <AlertCircle size={12} className="flex-shrink-0" />
            <span className="truncate font-mono">Error: {composedResult.error}</span>
          </div>
          <button
            onClick={() => handleSend(lang === 'pt' ? 'Por favor, corrija o erro de compilação apresentado.' : 'Please fix the compilation error in the shader.')}
            disabled={loading || !isKeyConfigured}
            className="text-[9px] font-bold px-2 py-1 bg-red-600 hover:bg-red-500 text-white rounded flex items-center gap-1 transition-colors flex-shrink-0"
          >
            <Cpu size={10} />
            {t.actionFix}
          </button>
        </div>
      )}

      {/* Error alert */}
      {errorMsg && (
        <div className="p-2.5 bg-red-950/30 border border-red-500/20 text-[10px] text-red-400 rounded-lg flex gap-1.5 mb-2 leading-relaxed font-mono">
          <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Quick Action Suggestions */}
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        <button
          onClick={() => handleSend(lang === 'pt' ? 'Otimize o shader atual removendo condicionais e otimizando branches para a GPU.' : 'Refactor and optimize the active shader. Remove standard if/else branches and use step/mix functions instead.')}
          disabled={loading || !isKeyConfigured}
          className="text-[9px] font-bold px-2 py-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-500 dark:text-zinc-400 rounded flex items-center gap-1 transition-all cursor-pointer"
        >
          <Code2 size={10} />
          {t.actionOptimize}
        </button>
        <button
          onClick={() => handleSend(lang === 'pt' ? 'Adicione uma função auxiliar de ruído tridimensional de alta frequência (SDF noise helper).' : 'Inject a 3D high-frequency procedural noise helper function (e.g. fractional brownian noise or Simplex/Perlin helper) into the WGSL file.')}
          disabled={loading || !isKeyConfigured}
          className="text-[9px] font-bold px-2 py-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-500 dark:text-zinc-400 rounded flex items-center gap-1 transition-all cursor-pointer"
        >
          <Wand2 size={10} />
          {t.actionNoise}
        </button>
      </div>

      {/* Chat Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          placeholder={t.inputPlaceholder}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || !isKeyConfigured}
          className="flex-1 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs outline-none disabled:bg-zinc-50 dark:disabled:bg-zinc-950/20 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={loading || !isKeyConfigured || !input.trim()}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 text-white rounded-lg flex items-center justify-center transition-colors cursor-pointer"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        </button>
      </form>
    </div>
  );
}
