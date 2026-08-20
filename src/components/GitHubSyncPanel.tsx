import React, { useState, useEffect } from 'react';
import { Octokit } from '@octokit/rest';
import { 
  GitBranch, 
  Key, 
  RefreshCw, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  History, 
  Database,
  Globe
} from 'lucide-react';
import { VFSNode } from '../utils/vfs';

interface GitHubSyncPanelProps {
  nodes: VFSNode[];
  onSyncVFS: (newNodes: VFSNode[]) => void;
  lang: 'en' | 'pt';
  onSelectCommit: (commitSha: string, commitMsg: string) => void;
}

export default function GitHubSyncPanel({
  nodes,
  onSyncVFS,
  lang,
  onSelectCommit,
}: GitHubSyncPanelProps) {
  const [pat, setPat] = useState(() => sessionStorage.getItem('NG_GH_PAT') || '');
  const [owner, setOwner] = useState(() => localStorage.getItem('NG_GH_OWNER') || '');
  const [repo, setRepo] = useState(() => localStorage.getItem('NG_GH_REPO') || '');
  const [branch, setBranch] = useState(() => localStorage.getItem('NG_GH_BRANCH') || 'main');

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const [commitMessage, setCommitMessage] = useState('');
  const [commitsList, setCommitsList] = useState<any[]>([]);

  const t = {
    title: lang === 'pt' ? 'SINCRONIZAÇÃO GITHUB' : 'GITHUB REPOSITORY SYNC',
    patLabel: lang === 'pt' ? 'Token de Acesso Pessoal (PAT):' : 'Personal Access Token (PAT):',
    repoLabel: lang === 'pt' ? 'Repositório (dono/nome):' : 'Repository (owner/name):',
    branchLabel: lang === 'pt' ? 'Branch Alvo:' : 'Target Branch:',
    authBtn: lang === 'pt' ? 'Autenticar & Conectar' : 'Authenticate & Connect',
    disconnectBtn: lang === 'pt' ? 'Desconectar' : 'Disconnect',
    pullBtn: lang === 'pt' ? 'Baixar (Pull)' : 'Pull (Fetch & Sync)',
    pushBtn: lang === 'pt' ? 'Enviar Commits (Push Atomic)' : 'Push (Atomic Commit)',
    commitMsgPlaceholder: lang === 'pt' ? 'Mensagem de alteração...' : 'Commit message...',
    gitLogTitle: lang === 'pt' ? 'HISTÓRICO DE COMMITS (BRANCH)' : 'COMMIT LOG HISTORY',
    dirtyWarning: lang === 'pt' ? 'Arquivos modificados localmente:' : 'Locally modified files:',
    noChanges: lang === 'pt' ? 'Nenhuma alteração local pendente.' : 'No pending local modifications.',
    authSuccess: lang === 'pt' ? 'Conectado com sucesso como' : 'Successfully authenticated as',
    authError: lang === 'pt' ? 'Falha de autenticação. Verifique suas credenciais.' : 'Auth failed. Please check credentials.',
    explanations: lang === 'pt' 
      ? 'A sincronização com GitHub recria sua Árvore de Arquivos VFS com base no repositório.' 
      : 'Synchronizing with GitHub completely replaces/updates your local VFS based on the remote repo.',
  };

  const getOctokit = () => {
    if (!pat) return null;
    return new Octokit({ auth: pat });
  };

  const handleTestConnection = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pat || !owner || !repo) {
      setStatusMsg({ type: 'error', text: 'Please fill in all credential fields.' });
      return;
    }

    setLoading(true);
    setStatusMsg(null);

    try {
      const octokit = new Octokit({ auth: pat });
      const { data: user } = await octokit.rest.users.getAuthenticated();
      
      // Try to fetch branch to verify repo exists and pat has access
      await octokit.rest.repos.getBranch({ owner, repo, branch });

      setIsAuthenticated(true);
      setUsername(user.login);
      sessionStorage.setItem('NG_GH_PAT', pat);
      localStorage.setItem('NG_GH_OWNER', owner);
      localStorage.setItem('NG_GH_REPO', repo);
      localStorage.setItem('NG_GH_BRANCH', branch);

      setStatusMsg({ type: 'success', text: `${t.authSuccess} ${user.login}` });
      fetchCommitHistory(octokit);
    } catch (err: any) {
      console.error('GitHub connection failure', err);
      setIsAuthenticated(false);
      setStatusMsg({ type: 'error', text: `${t.authError} (${err.message})` });
    } finally {
      setLoading(false);
    }
  };

  const fetchCommitHistory = async (octokitInstance?: Octokit) => {
    const octo = octokitInstance || getOctokit();
    if (!octo || !owner || !repo) return;

    try {
      const { data: commits } = await octo.rest.repos.listCommits({
        owner,
        repo,
        sha: branch,
        per_page: 15,
      });
      setCommitsList(commits);
    } catch (err) {
      console.error('Failed to list commits', err);
    }
  };

  const handleDisconnect = () => {
    setIsAuthenticated(false);
    setUsername('');
    setPat('');
    sessionStorage.removeItem('NG_GH_PAT');
    setCommitsList([]);
    setStatusMsg(null);
  };

  // FETCH & PULL (RECONSTRUCT VFS)
  const handlePull = async () => {
    const octo = getOctokit();
    if (!octo) return;

    setLoading(true);
    setStatusMsg({ type: 'info', text: 'Fetching remote repository trees...' });

    try {
      // 1. Fetch latest remote tree recursively
      const { data: refData } = await octo.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
      const latestCommitSha = refData.object.sha;

      const { data: commitData } = await octo.rest.repos.getCommit({ owner, repo, ref: latestCommitSha });
      const treeSha = commitData.commit.tree.sha;

      const { data: treeData } = await octo.rest.git.getTree({
        owner,
        repo,
        tree_sha: treeSha,
        recursive: 'true'
      });

      // 2. Reconstruct nodes array
      const newNodes: VFSNode[] = [];

      // Always ensure the base "src" folder exists
      newNodes.push({ path: 'src', type: 'folder', updatedAt: Date.now() });

      // Fetch each blob that belongs to src/ directory
      for (const item of treeData.tree) {
        if (!item.path) continue;
        
        // Skip metadata or hidden dot files unless under src/ or a valid structure
        if (!item.path.startsWith('src')) continue;

        if (item.type === 'tree') {
          newNodes.push({
            path: item.path,
            type: 'folder',
            updatedAt: Date.now(),
          });
        } else if (item.type === 'blob' && item.sha) {
          // Download blob content
          const { data: blobData } = await octo.rest.git.getBlob({
            owner,
            repo,
            file_sha: item.sha,
          });

          // Content is usually base64 encoded
          const rawContent = blobData.encoding === 'base64'
            ? atob(blobData.content.replace(/\s/g, ''))
            : blobData.content;

          newNodes.push({
            path: item.path,
            type: 'file',
            content: rawContent,
            sha: item.sha,
            isDirty: false,
            updatedAt: Date.now(),
          });
        }
      }

      onSyncVFS(newNodes);
      setStatusMsg({ type: 'success', text: 'VFS successfully synchronized and reloaded with remote!' });
      fetchCommitHistory(octo);
    } catch (err: any) {
      console.error('Failed to pull repository state', err);
      setStatusMsg({ type: 'error', text: `Sync failed: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  // PUSH (ATOMIC MULTI-FILE TRANSACTION COMMIT)
  const handlePush = async () => {
    const octo = getOctokit();
    if (!octo) return;

    const dirtyNodes = nodes.filter(n => n.type === 'file' && n.isDirty);
    if (dirtyNodes.length === 0) {
      setStatusMsg({ type: 'error', text: 'No local changes found to push.' });
      return;
    }

    if (!commitMessage.trim()) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid commit message.' });
      return;
    }

    setLoading(true);
    setStatusMsg({ type: 'info', text: 'Creating Git blobs & compiling atomic transaction tree...' });

    try {
      // 1. Get current reference SHA
      const { data: refData } = await octo.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
      const latestCommitSha = refData.object.sha;

      // Get current tree SHA
      const { data: commitData } = await octo.rest.git.getCommit({ owner, repo, commit_sha: latestCommitSha });
      const baseTreeSha = commitData.tree.sha;

      // 2. Upload blobs for dirty files
      const treeChanges: any[] = [];
      for (const node of dirtyNodes) {
        if (!node.content) continue;
        const { data: blob } = await octo.rest.git.createBlob({
          owner,
          repo,
          content: node.content,
          encoding: 'utf-8',
        });

        treeChanges.push({
          path: node.path,
          mode: '100644', // normal file
          type: 'blob',
          sha: blob.sha,
        });
      }

      // 3. Create a new tree based on the previous tree
      const { data: newTree } = await octo.rest.git.createTree({
        owner,
        repo,
        tree: treeChanges,
        base_tree: baseTreeSha,
      });

      // 4. Create commit pointing to the new tree
      const { data: newCommit } = await octo.rest.git.createCommit({
        owner,
        repo,
        message: commitMessage,
        tree: newTree.sha,
        parents: [latestCommitSha],
      });

      // 5. Update Ref
      await octo.rest.git.updateRef({
        owner,
        repo,
        ref: `heads/${branch}`,
        sha: newCommit.sha,
      });

      // 6. Reset all dirty flags locally
      const updatedNodes = nodes.map(n => {
        if (n.type === 'file' && n.isDirty) {
          // Find the corresponding tree change and update SHA
          const match = treeChanges.find(tc => tc.path === n.path);
          return {
            ...n,
            isDirty: false,
            sha: match ? match.sha : n.sha,
          };
        }
        return n;
      });

      onSyncVFS(updatedNodes);
      setCommitMessage('');
      setStatusMsg({ type: 'success', text: `Atomic commit pushed successfully! SHA: ${newCommit.sha.substring(0, 7)}` });
      fetchCommitHistory(octo);
    } catch (err: any) {
      console.error('Failed to commit atomics to remote', err);
      setStatusMsg({ type: 'error', text: `Atomic Push failed: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const dirtyFiles = nodes.filter(n => n.type === 'file' && n.isDirty);

  useEffect(() => {
    if (pat && owner && repo) {
      handleTestConnection();
    }
  }, []);

  return (
    <div className="flex-1 p-4 bg-white dark:bg-zinc-950 flex flex-col h-full overflow-y-auto">
      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <GitBranch size={14} className="text-emerald-500" />
        {t.title}
      </h4>
      <p className="text-[10px] text-zinc-500 mb-4 leading-relaxed font-serif">{t.explanations}</p>

      {/* GitHub Auth Form */}
      <form onSubmit={handleTestConnection} className="space-y-3.5 mb-4 p-3 border border-zinc-200 dark:border-zinc-800 rounded-lg bg-zinc-50/50 dark:bg-zinc-900/10">
        <div>
          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase tracking-wider">{t.patLabel}</label>
          <div className="relative">
            <Key size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="password"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxx"
              className="w-full pl-8 pr-3 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded text-xs text-zinc-800 dark:text-zinc-200 font-mono outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase tracking-wider">{t.repoLabel}</label>
            <input
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="username/repository"
              className="w-full px-2.5 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded text-xs text-zinc-800 dark:text-zinc-200 font-mono outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase tracking-wider">{t.branchLabel}</label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
              className="w-full px-2.5 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded text-xs text-zinc-800 dark:text-zinc-200 font-mono outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="flex-1 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold rounded transition-colors"
            >
              {t.disconnectBtn}
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded transition-colors disabled:bg-zinc-300"
            >
              {loading ? 'Connecting...' : t.authBtn}
            </button>
          )}
        </div>
      </form>

      {/* Sync Status Banner */}
      {statusMsg && (
        <div className={`p-2.5 rounded border text-[10px] flex items-start gap-2 mb-4 leading-normal ${
          statusMsg.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            : statusMsg.type === 'error'
            ? 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
            : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={13} className="mt-0.5" /> : <AlertCircle size={13} className="mt-0.5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Synchronize actions */}
      {isAuthenticated && (
        <div className="space-y-4 mb-4">
          <div className="flex gap-2">
            <button
              onClick={handlePull}
              disabled={loading}
              className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              {t.pullBtn}
            </button>
          </div>

          {/* Local Changes Summary */}
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-lg">
            <span className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase tracking-wider">{t.dirtyWarning}</span>
            {dirtyFiles.length > 0 ? (
              <div className="space-y-1 mb-2 max-h-[70px] overflow-y-auto">
                {dirtyFiles.map(df => (
                  <div key={df.path} className="font-mono text-[9px] text-amber-500 flex items-center justify-between">
                    <span>• {df.path}</span>
                    <span>(modified)</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-zinc-500 italic mb-2 font-serif">{t.noChanges}</p>
            )}

            <div className="flex flex-col gap-1.5 pt-1.5 border-t border-zinc-100 dark:border-zinc-900">
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder={t.commitMsgPlaceholder}
                className="px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded text-[10px] font-mono outline-none"
              />
              <button
                onClick={handlePush}
                disabled={loading || dirtyFiles.length === 0}
                className="py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded flex items-center justify-center gap-1.5 transition-colors disabled:bg-zinc-300 dark:disabled:bg-zinc-900 disabled:text-zinc-500 disabled:cursor-not-allowed"
              >
                <Send size={11} />
                {t.pushBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version Logs / Commit Log Chronology */}
      {isAuthenticated && commitsList.length > 0 && (
        <div className="flex-1 flex flex-col min-h-[150px]">
          <span className="text-[10px] font-bold text-zinc-400 block mb-2 uppercase tracking-wider flex items-center gap-1.5">
            <History size={13} />
            {t.gitLogTitle}
          </span>
          <div className="flex-1 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-lg p-2.5 space-y-2 bg-zinc-50/50 dark:bg-zinc-900/10 max-h-[220px]">
            {commitsList.map((c: any) => (
              <div 
                key={c.sha} 
                onClick={() => onSelectCommit(c.sha, c.commit.message)}
                className="group border-b border-zinc-100 dark:border-zinc-900 last:border-0 pb-2 last:pb-0 text-[10px] flex flex-col gap-0.5 cursor-pointer hover:bg-zinc-200/20 dark:hover:bg-zinc-800/40 p-1.5 rounded transition-all"
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-500 font-bold">{c.sha.substring(0, 7)}</span>
                  <span className="text-zinc-400 text-[8px]">{new Date(c.commit.author.date).toLocaleDateString()}</span>
                </div>
                <span className="text-zinc-700 dark:text-zinc-200 font-semibold line-clamp-1 group-hover:text-indigo-400">{c.commit.message}</span>
                <span className="text-[9px] text-zinc-400 italic">by @{c.author?.login || c.commit.author.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
