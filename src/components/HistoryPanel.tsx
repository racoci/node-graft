import React, { useEffect, useState } from 'react';
import { Octokit } from '@octokit/rest';
import { 
  GitCommit, 
  History, 
  ArrowLeft, 
  Check, 
  Loader2, 
  AlertCircle, 
  FileCode, 
  RotateCcw,
  RefreshCw
} from 'lucide-react';
import { DiffEditor } from '@monaco-editor/react';
import { VFSNode } from '../utils/vfs';

interface HistoryPanelProps {
  nodes: VFSNode[];
  onUpdateFileContent: (path: string, content: string) => void;
  activePath: string;
  lang: 'en' | 'pt';
}

interface CommitItem {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    } | null;
  };
  author?: {
    login: string;
    avatar_url: string;
  } | null;
}

interface CommitFile {
  filename: string;
  status: string;
  sha: string;
}

export default function HistoryPanel({
  nodes,
  onUpdateFileContent,
  activePath,
  lang,
}: HistoryPanelProps) {
  const [pat, setPat] = useState('');
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [branch, setBranch] = useState('main');
  
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [selectedCommit, setSelectedCommit] = useState<CommitItem | null>(null);
  const [commitFiles, setCommitFiles] = useState<CommitFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<CommitFile | null>(null);
  const [historicalContent, setHistoricalContent] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const t = {
    notAuth: lang === 'pt' ? 'GitHub não autenticado' : 'GitHub Not Authenticated',
    authInstructions: lang === 'pt' 
      ? 'Configure o seu token de acesso pessoal (PAT) e repositório no painel de Sincronização GitHub para visualizar o histórico de alterações.' 
      : 'Configure your Personal Access Token (PAT) and repository details inside the GitHub Sync panel to inspect revision history.',
    commitHistory: lang === 'pt' ? 'Histórico de Commits' : 'Commit History',
    viewingCommit: lang === 'pt' ? 'Arquivos Alterados no Commit' : 'Files Changed in Commit',
    backToCommits: lang === 'pt' ? 'Voltar aos Commits' : 'Back to Commits',
    backToFiles: lang === 'pt' ? 'Voltar aos Arquivos' : 'Back to Commit Files',
    noCommits: lang === 'pt' ? 'Nenhum commit encontrado.' : 'No commits found.',
    noFiles: lang === 'pt' ? 'Nenhum arquivo alterado encontrado neste commit.' : 'No files found modified in this commit.',
    loadingCommits: lang === 'pt' ? 'Buscando commits...' : 'Fetching commits...',
    loadingFiles: lang === 'pt' ? 'Carregando detalhes do commit...' : 'Loading commit details...',
    loadingContent: lang === 'pt' ? 'Carregando arquivo histórico...' : 'Loading historical file content...',
    diffTitle: lang === 'pt' ? 'Comparação de Arquivo' : 'File Diff Comparison',
    checkoutBtn: lang === 'pt' ? 'Checkout do Arquivo (Restaurar)' : 'Checkout File (Restore)',
    restoreSuccess: lang === 'pt' ? 'Arquivo restaurado com sucesso para o estado do commit!' : 'File successfully restored to historical commit state!',
    restoreConfirm: lang === 'pt' ? 'Tem certeza que deseja sobrescrever o arquivo local atual com esta versão histórica?' : 'Are you sure you want to overwrite your active local file with this historical version?',
    diffLegendOriginal: lang === 'pt' ? 'Original (Histórico)' : 'Original (Historical)',
    diffLegendModified: lang === 'pt' ? 'Modificado (Local)' : 'Modified (Local Active)',
    localFileNotFound: lang === 'pt' ? 'Aviso: Este arquivo não existe mais localmente. O checkout irá recriá-lo no VFS.' : 'Notice: This file does not exist locally anymore. Checking it out will recreate it in the VFS.',
  };

  // Load config on mount or whenever active session changes
  const loadCredentials = () => {
    const savedPat = sessionStorage.getItem('NG_GH_PAT') || '';
    const savedOwner = localStorage.getItem('NG_GH_OWNER') || '';
    const savedRepo = localStorage.getItem('NG_GH_REPO') || '';
    const savedBranch = localStorage.getItem('NG_GH_BRANCH') || 'main';

    setPat(savedPat);
    setOwner(savedOwner);
    setRepo(savedRepo);
    setBranch(savedBranch);

    if (savedPat && savedOwner && savedRepo) {
      setIsAuthenticated(true);
      fetchCommits(savedPat, savedOwner, savedRepo, savedBranch);
    } else {
      setIsAuthenticated(false);
      setCommits([]);
    }
  };

  useEffect(() => {
    loadCredentials();
    // Listen for updates from other tabs
    window.addEventListener('storage', loadCredentials);
    return () => {
      window.removeEventListener('storage', loadCredentials);
    };
  }, []);

  const getOctokit = (customPat?: string) => {
    const token = customPat || pat;
    if (!token) return null;
    return new Octokit({ auth: token });
  };

  const fetchCommits = async (customPat?: string, customOwner?: string, customRepo?: string, customBranch?: string) => {
    const activePat = customPat || pat;
    const activeOwner = customOwner || owner;
    const activeRepo = customRepo || repo;
    const activeBranch = customBranch || branch;

    const octo = getOctokit(activePat);
    if (!octo || !activeOwner || !activeRepo) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const { data: commitList } = await octo.rest.repos.listCommits({
        owner: activeOwner,
        repo: activeRepo,
        sha: activeBranch,
        per_page: 25,
      });
      setCommits(commitList as CommitItem[]);
    } catch (err: any) {
      console.error('Failed to load commits', err);
      setErrorMsg(err.message || 'Error fetching commits from GitHub.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCommit = async (commitItem: CommitItem) => {
    setSelectedCommit(commitItem);
    setSelectedFile(null);
    setHistoricalContent(null);
    setCommitFiles([]);
    setErrorMsg(null);
    setSuccessMsg(null);
    
    const octo = getOctokit();
    if (!octo) return;

    setLoadingFiles(true);
    try {
      const { data: fullCommit } = await octo.rest.repos.getCommit({
        owner,
        repo,
        ref: commitItem.sha,
      });
      
      const files = (fullCommit.files || []).map(f => ({
        filename: f.filename || '',
        status: f.status || 'modified',
        sha: f.sha || '',
      }));
      
      setCommitFiles(files);
    } catch (err: any) {
      console.error('Failed to get commit details', err);
      setErrorMsg(err.message || 'Error loading commit file details.');
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleSelectFile = async (file: CommitFile) => {
    setSelectedFile(file);
    setHistoricalContent(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    const octo = getOctokit();
    if (!octo) return;

    setLoadingContent(true);
    try {
      const { data: blobData } = await octo.rest.git.getBlob({
        owner,
        repo,
        file_sha: file.sha,
      });

      const rawContent = blobData.encoding === 'base64'
        ? atob(blobData.content.replace(/\s/g, ''))
        : blobData.content;
      
      setHistoricalContent(rawContent);
    } catch (err: any) {
      console.error('Failed to load blob content', err);
      setErrorMsg(err.message || 'Error downloading historical file content.');
    } finally {
      setLoadingContent(false);
    }
  };

  const handleCheckoutFile = () => {
    if (!selectedFile || historicalContent === null) return;
    
    const confirmCheckout = window.confirm(t.restoreConfirm);
    if (!confirmCheckout) return;

    try {
      onUpdateFileContent(selectedFile.filename, historicalContent);
      setSuccessMsg(t.restoreSuccess);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error('Checkout failed', err);
      setErrorMsg(err.message || 'Failed to checkout historical file.');
    }
  };

  const getLanguageFromPath = (path: string) => {
    if (path.endsWith('.json')) return 'json';
    if (path.endsWith('.wgsl')) return 'wgsl';
    return 'text';
  };

  // Find local content of the selected file for DiffEditor
  const getLocalFileContent = (): string => {
    if (!selectedFile) return '';
    const localNode = nodes.find(n => n.path === selectedFile.filename && n.type === 'file');
    return localNode ? (localNode.content || '') : '';
  };

  const doesFileExistLocally = (): boolean => {
    if (!selectedFile) return false;
    return nodes.some(n => n.path === selectedFile.filename && n.type === 'file');
  };

  if (!isAuthenticated) {
    return (
      <div className="flex-1 p-5 bg-white dark:bg-zinc-950 flex flex-col items-center justify-center text-center h-full">
        <History className="h-10 w-10 text-zinc-400 dark:text-zinc-600 mb-3 animate-pulse" />
        <h4 className="text-sm font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-2">
          {t.notAuth}
        </h4>
        <p className="text-xs text-zinc-500 max-w-sm leading-relaxed">
          {t.authInstructions}
        </p>
      </div>
    );
  }

  // SCREEN 3: SIDE-BY-SIDE DIFF VIEW
  if (selectedFile && historicalContent !== null) {
    const localContent = getLocalFileContent();
    const language = getLanguageFromPath(selectedFile.filename);
    const fileExists = doesFileExistLocally();

    return (
      <div className="flex-1 bg-zinc-950 flex flex-col h-full overflow-hidden">
        {/* Diff Top Toolbar */}
        <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
          <button
            onClick={() => setSelectedFile(null)}
            className="text-[10px] font-bold px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={12} />
            {t.backToFiles}
          </button>

          <div className="flex items-center gap-2 max-w-[50%] overflow-hidden">
            <FileCode size={14} className="text-emerald-400 flex-shrink-0" />
            <span className="text-xs font-mono font-semibold text-zinc-200 truncate" title={selectedFile.filename}>
              {selectedFile.filename}
            </span>
            <span className="text-[9px] px-1.5 py-0.5 bg-zinc-800 text-zinc-400 font-mono rounded flex-shrink-0">
              {selectedFile.status}
            </span>
          </div>

          <button
            onClick={handleCheckoutFile}
            className="text-[10px] font-bold px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={12} />
            {t.checkoutBtn}
          </button>
        </div>

        {/* Legend */}
        <div className="bg-zinc-900/40 border-b border-zinc-800 px-5 py-1.5 flex gap-6 text-[10px] font-mono text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            <span>{t.diffLegendOriginal}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>{t.diffLegendModified}</span>
          </div>
          {!fileExists && (
            <div className="text-amber-400 flex items-center gap-1">
              <AlertCircle size={10} />
              <span>{t.localFileNotFound}</span>
            </div>
          )}
        </div>

        {/* Feedback Messages */}
        {successMsg && (
          <div className="bg-emerald-950/90 border-b border-emerald-500/30 px-5 py-2 flex items-center gap-2 text-xs text-emerald-300 font-mono">
            <Check size={14} className="text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-950/90 border-b border-red-500/30 px-5 py-2 flex items-center gap-2 text-xs text-red-300 font-mono">
            <AlertCircle size={14} className="text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Diff Editor Container */}
        <div className="flex-1 min-h-0 relative">
          <DiffEditor
            height="100%"
            language={language}
            theme="vs-dark"
            original={historicalContent}
            modified={localContent}
            options={{
              readOnly: true,
              originalEditable: false,
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
              wordWrap: 'on',
              padding: { top: 8, bottom: 8 },
            }}
            loading={
              <div className="absolute inset-0 bg-zinc-950 flex items-center justify-center text-xs text-zinc-500 font-mono animate-pulse">
                <Loader2 size={16} className="animate-spin text-emerald-500 mr-2" />
                Loading Diff Comparison...
              </div>
            }
          />
        </div>
      </div>
    );
  }

  // SCREEN 2: FILES IN COMMIT VIEW
  if (selectedCommit) {
    return (
      <div className="flex-1 p-4 bg-white dark:bg-zinc-950 flex flex-col h-full overflow-hidden">
        {/* Back and Refresh Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2.5 mb-3 gap-2 flex-wrap">
          <button
            onClick={() => setSelectedCommit(null)}
            className="text-[10px] font-bold px-2.5 py-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 rounded flex items-center gap-1 transition-colors"
          >
            <ArrowLeft size={12} />
            {t.backToCommits}
          </button>
          
          <span className="text-[9px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-900 px-2 py-0.5 rounded truncate max-w-[150px]">
            commit: {selectedCommit.sha.substring(0, 7)}
          </span>
        </div>

        {/* Commit Details Card */}
        <div className="p-3 border border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/15 rounded-lg mb-3">
          <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 leading-normal line-clamp-2">
            {selectedCommit.commit.message}
          </p>
          <div className="flex items-center gap-2 mt-2 text-[10px] text-zinc-400 font-mono">
            {selectedCommit.author?.avatar_url && (
              <img
                src={selectedCommit.author.avatar_url}
                alt={selectedCommit.commit.author?.name || ''}
                className="h-3.5 w-3.5 rounded-full"
              />
            )}
            <span className="font-semibold text-zinc-500 dark:text-zinc-400">
              {selectedCommit.commit.author?.name || selectedCommit.author?.login}
            </span>
            <span>•</span>
            <span>{selectedCommit.commit.author?.date ? new Date(selectedCommit.commit.author.date).toLocaleDateString() : ''}</span>
          </div>
        </div>

        {/* Changed Files Header */}
        <h4 className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mb-2">
          {t.viewingCommit} ({commitFiles.length})
        </h4>

        {/* Files List */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-1.5">
          {loadingFiles ? (
            <div className="text-center py-10 font-mono text-[11px] text-zinc-400 flex flex-col items-center gap-2 justify-center">
              <Loader2 size={16} className="animate-spin text-emerald-500" />
              <span>{t.loadingFiles}</span>
            </div>
          ) : errorMsg ? (
            <div className="p-3 bg-red-950/20 border border-red-500/20 text-xs rounded-lg text-red-400 flex gap-2">
              <AlertCircle size={14} className="flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : commitFiles.length === 0 ? (
            <div className="text-center py-8 italic text-zinc-500 text-xs">
              {t.noFiles}
            </div>
          ) : (
            commitFiles.map((file) => (
              <div
                key={file.filename}
                onClick={() => handleSelectFile(file)}
                className="w-full text-left px-3 py-2.5 bg-zinc-50 dark:bg-zinc-900/25 border border-zinc-100 dark:border-zinc-900 hover:border-zinc-200 dark:hover:border-zinc-800 rounded-lg cursor-pointer transition-colors flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode size={14} className="text-zinc-400 flex-shrink-0" />
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate" title={file.filename}>
                    {file.filename}
                  </span>
                </div>
                
                <span className={`text-[8px] font-bold font-mono px-1.5 py-0.5 rounded capitalize ${
                  file.status === 'added' 
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                    : file.status === 'removed' 
                    ? 'bg-red-500/10 text-red-500' 
                    : 'bg-indigo-500/10 text-indigo-400'
                }`}>
                  {file.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // SCREEN 1: COMMIT HISTORY LIST
  return (
    <div className="flex-1 p-4 bg-white dark:bg-zinc-950 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2 mb-3">
        <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
          {t.commitHistory}
        </h4>
        <button
          onClick={() => fetchCommits()}
          disabled={loading}
          className="text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          title={lang === 'pt' ? 'Recarregar' : 'Refresh'}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin text-emerald-500' : ''} />
        </button>
      </div>

      {/* Commit List Container */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-2">
        {loading && commits.length === 0 ? (
          <div className="text-center py-16 font-mono text-[11px] text-zinc-400 flex flex-col items-center gap-2 justify-center h-full">
            <Loader2 size={20} className="animate-spin text-emerald-500" />
            <span>{t.loadingCommits}</span>
          </div>
        ) : errorMsg && commits.length === 0 ? (
          <div className="p-3 bg-red-950/20 border border-red-500/20 text-xs rounded-lg text-red-400 flex gap-2">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : commits.length === 0 ? (
          <div className="text-center py-12 italic text-zinc-500 text-xs h-full flex flex-col items-center justify-center">
            <GitCommit size={24} className="text-zinc-600 mb-2" />
            <span>{t.noCommits}</span>
          </div>
        ) : (
          commits.map((commitItem) => (
            <div
              key={commitItem.sha}
              onClick={() => handleSelectCommit(commitItem)}
              className="w-full text-left p-3 bg-zinc-50/50 dark:bg-zinc-900/10 border border-zinc-200 dark:border-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-800 rounded-lg cursor-pointer transition-colors flex flex-col gap-1.5"
            >
              <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 leading-normal line-clamp-2">
                {commitItem.commit.message}
              </p>
              
              <div className="flex items-center justify-between gap-2 text-[9px] text-zinc-400 font-mono">
                <div className="flex items-center gap-1 truncate max-w-[70%]">
                  {commitItem.author?.avatar_url && (
                    <img
                      src={commitItem.author.avatar_url}
                      alt={commitItem.commit.author?.name || ''}
                      className="h-3 w-3 rounded-full flex-shrink-0"
                    />
                  )}
                  <span className="truncate text-zinc-500 dark:text-zinc-400">
                    {commitItem.commit.author?.name || commitItem.author?.login}
                  </span>
                </div>
                
                <span className="bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-500 font-bold flex-shrink-0">
                  {commitItem.sha.substring(0, 7)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
