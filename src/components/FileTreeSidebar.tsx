import React, { useState } from 'react';
import { 
  Folder, 
  FolderOpen, 
  FileCode, 
  Plus, 
  Trash2, 
  Edit2, 
  ChevronDown, 
  ChevronRight, 
  FilePlus, 
  FolderPlus 
} from 'lucide-react';
import { VFSNode } from '../utils/vfs';

interface FileTreeSidebarProps {
  nodes: VFSNode[];
  activePath: string;
  onSelectFile: (path: string) => void;
  onCreateNode: (path: string, type: 'file' | 'folder') => void;
  onDeleteNode: (path: string) => void;
  onRenameNode: (oldPath: string, newName: string) => void;
  lang: 'en' | 'pt';
}

export default function FileTreeSidebar({
  nodes,
  activePath,
  onSelectFile,
  onCreateNode,
  onDeleteNode,
  onRenameNode,
  lang,
}: FileTreeSidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    'src': true,
    'src/libs': true,
  });

  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameInput, setRenamingInput] = useState('');
  const [createInputPath, setCreateInputPath] = useState<string | null>(null);
  const [createInputName, setCreateInputName] = useState('');
  const [createType, setCreateType] = useState<'file' | 'folder'>('file');

  const t = {
    newFile: lang === 'pt' ? 'Novo Arquivo' : 'New File',
    newFolder: lang === 'pt' ? 'Nova Pasta' : 'New Folder',
    rename: lang === 'pt' ? 'Renomear' : 'Rename',
    delete: lang === 'pt' ? 'Excluir' : 'Delete',
    cancel: lang === 'pt' ? 'Cancelar' : 'Cancel',
    save: lang === 'pt' ? 'Salvar' : 'Save',
    placeholder: lang === 'pt' ? 'Nome do item...' : 'Item name...',
    vfsTitle: lang === 'pt' ? 'VFS - ÁRVORE DE PROJETOS' : 'VFS - PROJECT FILE TREE',
    actions: lang === 'pt' ? 'Ações' : 'Actions',
  };

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  // Helper to build a nested tree from the flat VFSNode list
  const buildTree = () => {
    // Sort nodes to render folders first, then alphabetically
    const sorted = [...nodes].sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }
      return a.path.localeCompare(b.path);
    });

    const root: { [key: string]: any } = {};

    sorted.forEach((node) => {
      const parts = node.path.split('/');
      let current = root;
      parts.forEach((part, idx) => {
        if (!current[part]) {
          current[part] = {
            _name: part,
            _path: parts.slice(0, idx + 1).join('/'),
            _node: idx === parts.length - 1 ? node : null,
            _children: {},
          };
        }
        current = current[part]._children;
      });
    });

    return root;
  };

  const renderTreeNodes = (level: any, depth = 0) => {
    return Object.values(level).map((item: any) => {
      const isFolder = item._node ? item._node.type === 'folder' : true;
      const path = item._path;
      const isExpanded = expandedFolders[path];
      const hasChildren = Object.keys(item._children).length > 0;
      const isActive = activePath === path;

      return (
        <div key={path} className="flex flex-col select-none">
          {/* Node Row */}
          <div 
            style={{ paddingLeft: `${depth * 12 + 4}px` }}
            className={`group flex items-center justify-between py-1 px-2 rounded cursor-pointer transition-colors ${
              isActive 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold' 
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900/45'
            }`}
            onClick={() => {
              if (isFolder) {
                toggleFolder(path);
              } else {
                onSelectFile(path);
              }
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {isFolder ? (
                <>
                  <span className="text-zinc-400">
                    {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                  <span className="text-amber-500">
                    {isExpanded ? <FolderOpen size={15} /> : <Folder size={15} />}
                  </span>
                </>
              ) : (
                <>
                  <span className="w-[14px]" /> {/* spacing offset */}
                  <span className="text-emerald-500">
                    <FileCode size={15} />
                  </span>
                </>
              )}

              {renamingPath === path ? (
                <input
                  type="text"
                  value={renameInput}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setRenamingInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onRenameNode(path, renameInput);
                      setRenamingPath(null);
                    } else if (e.key === 'Escape') {
                      setRenamingPath(null);
                    }
                  }}
                  className="px-1 py-0.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded text-xs text-zinc-800 dark:text-zinc-200 font-mono outline-none"
                />
              ) : (
                <span className="truncate text-xs font-mono">{item._name}</span>
              )}

              {item._node?.isDirty && (
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full flex-shrink-0" title="Locally modified" />
              )}
            </div>

            {/* Context Actions Hover Menu */}
            <div className="hidden group-hover:flex items-center gap-1.5 ml-2">
              {isFolder && (
                <>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setCreateInputPath(path);
                      setCreateType('file');
                      setCreateInputName('');
                    }}
                    title={t.newFile}
                    className="p-0.5 text-zinc-400 hover:text-emerald-500 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <FilePlus size={12} />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setCreateInputPath(path);
                      setCreateType('folder');
                      setCreateInputName('');
                    }}
                    title={t.newFolder}
                    className="p-0.5 text-zinc-400 hover:text-amber-500 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <FolderPlus size={12} />
                  </button>
                </>
              )}
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setRenamingPath(path);
                  setRenamingInput(item._name);
                }}
                title={t.rename}
                className="p-0.5 text-zinc-400 hover:text-indigo-500 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
              >
                <Edit2 size={12} />
              </button>
              {path !== 'src' && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`${t.delete} "${path}"?`)) {
                      onDeleteNode(path);
                    }
                  }}
                  title={t.delete}
                  className="p-0.5 text-zinc-400 hover:text-red-500 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Creation input overlay row */}
          {createInputPath === path && (
            <div 
              style={{ paddingLeft: `${(depth + 1) * 12 + 16}px` }}
              className="flex items-center gap-1 py-1"
            >
              {createType === 'file' ? <FileCode size={13} className="text-emerald-500" /> : <Folder size={13} className="text-amber-500" />}
              <input
                type="text"
                placeholder={t.placeholder}
                value={createInputName}
                autoFocus
                onChange={(e) => setCreateInputName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (createInputName.trim()) {
                      onCreateNode(`${path}/${createInputName.trim()}`, createType);
                      setCreateInputPath(null);
                    }
                  } else if (e.key === 'Escape') {
                    setCreateInputPath(null);
                  }
                }}
                className="px-1 py-0.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded text-xs text-zinc-800 dark:text-zinc-200 font-mono outline-none max-w-[120px]"
              />
              <button 
                onClick={() => setCreateInputPath(null)}
                className="text-[9px] text-red-500 hover:underline px-1"
              >
                {t.cancel}
              </button>
            </div>
          )}

          {/* Folder Children */}
          {isFolder && isExpanded && (
            <div className="flex flex-col">
              {renderTreeNodes(item._children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const treeData = buildTree();

  return (
    <div className="flex-1 p-4 bg-zinc-50 dark:bg-zinc-950 flex flex-col h-full overflow-y-auto">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-zinc-200 dark:border-zinc-800/80">
        <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
          {t.vfsTitle}
        </h4>
        <div className="flex items-center gap-1">
          {/* Create at root button */}
          <button
            onClick={() => {
              setCreateInputPath('src');
              setCreateType('file');
              setCreateInputName('');
            }}
            title={lang === 'pt' ? 'Novo Arquivo em src/' : 'New File in src/'}
            className="p-1 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded flex items-center justify-center transition-colors"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-1">
        {renderTreeNodes(treeData)}
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-800/60 pt-3 mt-3 text-[10px] text-zinc-400 leading-normal font-serif">
        {lang === 'pt' ? (
          '💡 Dica: Crie subpastas e use a diretiva `@import "./libs/math.wgsl"` para compor seus shaders de forma modular.'
        ) : (
          '💡 Tip: Create subdirectories and use the `@import "./libs/math.wgsl"` directive to compose your shaders modularly.'
        )}
      </div>
    </div>
  );
}
