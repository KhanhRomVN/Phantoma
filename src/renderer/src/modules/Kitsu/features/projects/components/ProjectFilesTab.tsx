import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronsDownUp, Search } from "lucide-react";
import TreeBlock, { type FileNode } from "@renderer/components/ui/Explore";
import { CodeBlock } from "@renderer/components/block/CodeBlock";
import { STAGES, defaultCfg } from "../../workspace";

function buildEntries(proj: any): [string, unknown][] {
  const root: [string, unknown][] = [
    ["project.json", { id: proj.id, name: proj.name, authors: proj.authors, links: proj.links, description: proj.desc, tags: proj.tags, language: proj.lang, targetLanguage: proj.target, readingDirection: proj.dir, status: proj.status, primaryCover: proj.covers.find((c: any) => c.primary)?.file || null }],
    ["volumes.json", proj.volumes],
    ["glossary.json", proj.glossary],
    ["characters.json", proj.characters || []],
    ["sources.json", { sources: proj.sources || [], inbox: proj.inbox || [], policy: proj.rawPolicy }],
    ["prompts.json", proj.prompts || {}],
    ["covers/index.json", proj.covers.map((c: any) => ({ file: c.file, volume: c.vol, primary: c.primary }))],
  ];
  const chapters = proj.chapters.flatMap((ch: any): [string, unknown][] => {
    const cfg = ch.cfg || defaultCfg(proj);
    const base = `chapters/${ch.folder}`;
    return [
      [`${base}/chapter.json`, { id: ch.id, number: ch.no, title: ch.title, volume: ch.vol, pages: ch.pages, stages: ch.stages }],
      ...STAGES.map((s): [string, unknown] => [`${base}/${s.dir}/${s.cfg}`, { stage: s.k, status: ch.stages[s.k], settings: cfg[s.k] || {} }]),
    ];
  });
  return [...root, ...chapters];
}

function buildTree(paths: string[]): FileNode[] {
  const tree: FileNode[] = [];
  for (const path of paths) {
    const parts = path.split("/");
    let level = tree;
    parts.forEach((name, i) => {
      const isFile = i === parts.length - 1;
      let node = level.find((n) => n.name === name);
      if (!node) {
        node = { name, type: isFile ? "file" : "folder", path: parts.slice(0, i + 1).join("/"), children: isFile ? undefined : [] };
        level.push(node);
      }
      level = node.children || [];
    });
  }
  return tree;
}

export function FilesTab({ proj }: { app?: any; proj: any }) {
  const [selPath, setSelPath] = useState("project.json");
  const [query, setQuery] = useState("");
  const [collapseKey, setCollapseKey] = useState(0);
  const entries = useMemo(() => buildEntries(proj), [proj]);
  const q = query.trim().toLowerCase();
  const matches = entries.filter(([path]) => path.toLowerCase().includes(q));
  const [path, data] = entries.find(([p]) => p === selPath) || entries[0];
  const code = JSON.stringify(data, null, 2) ?? "null";
  const boxRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(640);

  useLayoutEffect(() => {
    const fit = () => {
      if (!boxRef.current) return;
      // ASSUMED: khoảng hở dưới 24px, bằng py-6 của ProjectView
      setHeight(Math.max(360, window.innerHeight - boxRef.current.getBoundingClientRect().top - 24));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <div ref={boxRef} style={{ height }} className="grid grid-cols-[300px_minmax(0,1fr)] overflow-hidden rounded-2xl outline-dashed outline-1 outline-border">
      <aside className="flex min-h-0 flex-col border-r border-dashed border-border">
        <div className="flex items-center justify-between border-b border-dashed border-border px-3 py-2">
          <h3 className="text-[13px] font-semibold text-text-primary">Explorer</h3>
          <button type="button" title="Collapse all" aria-label="Collapse all" className="cursor-pointer rounded border-0 bg-transparent p-1 text-text-secondary hover:text-text-primary" onClick={() => setCollapseKey((k) => k + 1)}>
            <ChevronsDownUp className="h-3.5 w-3.5" />
          </button>
        </div>
        <label className="m-2.5 flex items-center gap-2 rounded-lg bg-input-background px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-text-secondary" />
          <input className="min-w-0 flex-1 border-0 bg-transparent text-[13px] !shadow-none !outline-none !ring-0" placeholder="Search files…" value={query} onChange={(e) => { setQuery(e.target.value); setCollapseKey(0); }} />
          <span className="text-[11px] text-text-secondary">{matches.length}</span>
        </label>
        <div className="min-h-0 flex-1 overflow-auto px-2.5 pb-2.5">
          <TreeBlock key={`${q ? "search" : "all"}-${collapseKey}`} files={buildTree(matches.map(([p]) => p))} onFileClick={setSelPath} defaultExpanded={!!q && collapseKey === 0} bare />
        </div>
      </aside>
      <section className="flex min-h-0 min-w-0 flex-col">
        <header className="flex items-center gap-1.5 border-b border-border px-4 py-2.5 font-mono text-[12.5px] text-text-secondary">
          {[proj.folder, ...path.split("/")].map((part, i, all) => (
            <span key={i} className={i === all.length - 1 ? "font-semibold text-primary" : ""}>
              {part}
              {i < all.length - 1 && <span className="ml-1.5">/</span>}
            </span>
          ))}

        </header>
        <div className="min-h-0 flex-1 overflow-auto">
          <CodeBlock key={`${path}:${code}`} code={code} language="json" filePath={path} readOnly />
        </div>
      </section>
    </div>
  );
}