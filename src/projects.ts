import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { findScxFiles } from './scx';

/** @brief 工程文件或纯源码目录。 */
interface project_t {
    root: string;
    file?: string;
}

/** @brief 工作区工程列表及当前选择。 */
let s_projects: project_t[] = [];
let s_active: project_t | undefined;
/** @brief 当前工程丢失后等待用户明确选择。 */
let s_needs_selection = false;
/** @brief 编译下载期间冻结工程及输出设置。 */
let s_locked_config: vscode.WorkspaceConfiguration | undefined;
let s_pending_refresh: (() => void) | undefined;

/** @brief 工作区内仅有纯源码目录时沿用无工程加载策略。 */
export function source_only(): boolean {
    return s_projects.length > 0 && !s_projects[0].file;
}

/** @brief 返回当前有效工程的根目录。 */
export function project_root(): string | undefined {
    if (s_active?.file && !fs.existsSync(s_active.file)) return undefined;
    return s_active?.root;
}

/** @brief 获取指定目录下明确选中的工程文件。 */
export function selected_file(root: string): string | null {
    return s_active?.root === root ? s_active.file ?? null : null;
}

/** @brief 判断当前目录是否有多个工程。 */
function shared_root(root: string): boolean {
    return s_projects.filter(p => p.root === root).length > 1;
}

/** @brief 同目录多工程只同步当前输出文件，避免修改其他工程的配置字。 */
export function project_scx_files(root: string, build_dir: string): string[] {
    if (!shared_root(root)) return findScxFiles(root, build_dir);
    const name = project_config().get<string>('outputName', 'SCMCU_Project');
    const target = path.join(root, build_dir, name + '.scx');
    return fs.existsSync(target) ? [target] : [];
}

/** @brief 生成工程配置路径。 */
function config_path(file: string): string {
    return path.join(path.dirname(file), '.scmcu', path.parse(file).name + '.json');
}

/** @brief 合并工程覆盖项与工作区设置，限制输出位置在工程内。 */
export function project_config(): vscode.WorkspaceConfiguration {
    if (s_locked_config) return s_locked_config;
    const cfg = vscode.workspace.getConfiguration('scmcu');
    const file = s_active?.file;
    if (!file) return cfg;
    const location = config_path(file);
    let values: Record<string, unknown> = {};
    try {
        if (fs.existsSync(location)) values = JSON.parse(fs.readFileSync(location, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
        throw new Error(vscode.l10n.t('Invalid project configuration: {0}', location));
    }
    const valid = values && typeof values === 'object' && !Array.isArray(values) && Object.entries(values).every(([key, value]) => {
        if (key === 'sourceDirs' || key === 'includeDirs') return Array.isArray(value) && value.every(v => typeof v === 'string');
        if (typeof value !== 'string' || !value.trim()) return false;
        if (key === 'outputName') return !/[\\/:]/.test(value) && !['.', '..'].includes(value);
        return key === 'buildDir' && !path.isAbsolute(value) && !value.split(/[\\/]/).includes('..') && !value.includes(':');
    });
    if (!valid) throw new Error(vscode.l10n.t('Invalid project configuration: {0}', location));
    if (!values.buildDir && shared_root(path.dirname(file))) {
        values.buildDir = path.join(cfg.get<string>('buildDir', 'build'), path.parse(file).name);
    }
    return { ...cfg, get: (key: string, fallback?: unknown) => values[key] ?? cfg.get(key, fallback) } as vscode.WorkspaceConfiguration;
}

/** @brief 串行执行编译或下载，结束后处理延迟的工程扫描。 */
export function project_operation(action: () => Promise<void>): () => Promise<void> {
    return async () => {
        if (s_locked_config) { void vscode.window.showWarningMessage(vscode.l10n.t('Project is busy.')); return; }
        try {
            s_locked_config = project_config();
            await action();
        } finally {
            s_locked_config = undefined;
            const refresh = s_pending_refresh;
            s_pending_refresh = undefined;
            refresh?.();
        }
    };
}

/** @brief 注册工程发现、切换、配置和文件监听。 */
export async function init_projects(context: vscode.ExtensionContext, changed: () => void): Promise<() => void> {
    const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 101);
    status.command = 'scmcu.selectProject';
    const pattern = '**/*.[sS][cC][wW]';
    const watcher = vscode.workspace.createFileSystemWatcher(pattern);
    let enabled = false;
    let picking = false;
    let generation = 0;
    let timer: NodeJS.Timeout | undefined;
    let previous = context.workspaceState.get<string>('scmcu.activeProject');

    /** @brief 更新选择并通知所有工程视图。 */
    function select(project?: project_t): void {
        if (s_locked_config) { void vscode.window.showWarningMessage(vscode.l10n.t('Project is busy.')); return; }
        if (project) {
            const requested = project.file ?? project.root;
            project = s_projects.find(p => (p.file ?? p.root) === requested);
            if (!project || !fs.existsSync(requested)) return;
        }
        const id = project?.file ?? project?.root;
        s_active = project;
        void vscode.commands.executeCommand('setContext', 'scmcu.hasProject', !!project?.file);
        void vscode.commands.executeCommand('setContext', 'scmcu.activeFiles', project?.file ? [project.file] : []);
        previous = id;
        if (id) s_needs_selection = false;
        void context.workspaceState.update('scmcu.activeProject', id);
        status.text = '$(folder) ' + (id ? path.basename(id) : vscode.l10n.t('Select project')) + ' $(chevron-down)';
        status.tooltip = id ?? vscode.l10n.t('Select project');
        if (s_projects.length && (!source_only() || enabled)) status.show();
        else status.hide();
        changed();
    }

    /** @brief 通过资源管理器或快速选择列表切换工程。 */
    async function choose(uri?: vscode.Uri): Promise<void> {
        if (s_locked_config) { void vscode.window.showWarningMessage(vscode.l10n.t('Project is busy.')); return; }
        if (uri) {
            const target = s_projects.find(p => p.file === uri.fsPath);
            if (target) select(target);
            else void vscode.window.showWarningMessage(vscode.l10n.t('No .scw project file was found.'));
            return;
        }
        if (picking) return;
        picking = true;
        const before = s_active?.file ?? s_active?.root;
        const pick = await vscode.window.showQuickPick(s_projects.map(project => {
            const id = project.file ?? project.root;
            return { label: (project === s_active ? '$(check) ' : '') + path.basename(id),
                description: project.file ? vscode.workspace.asRelativePath(id, true) : id, detail: id, project };
        }), { placeHolder: vscode.l10n.t('Select project'), matchOnDescription: true });
        picking = false;
        if (pick && before === (s_active?.file ?? s_active?.root)) select(pick.project);
    }

    /** @brief 异步扫描全部工作区，丢弃过期扫描结果。 */
    async function refresh(): Promise<void> {
        const revision = ++generation;
        const exclusions = vscode.workspace.getConfiguration('scmcu').get<string[]>('projectSearchExclude', []).filter(Boolean);
        const exclude = exclusions.length > 1 ? `{${exclusions.join(',')}}` : exclusions[0] ?? null;
        const files = await vscode.workspace.findFiles(pattern, exclude);
        if (revision !== generation) return;
        if (s_locked_config) { s_pending_refresh = schedule; return; }
        const paths = [...new Set(files.map(uri => uri.fsPath))].sort();
        const old = s_active;
        const was_shared = old && shared_root(old.root);
        s_projects = paths.length ? paths.map(file => ({ file, root: path.dirname(file) })) :
            (vscode.workspace.workspaceFolders ?? []).map(folder => ({ root: folder.uri.fsPath }));
        const match = s_projects.find(p => (p.file ?? p.root) === previous);
        if (match && old && was_shared === shared_root(match.root)) {
            s_active = match;
            return;
        }
        const removed = !!previous && !match;
        if (removed) s_needs_selection = true;
        select(match ?? (!s_needs_selection && s_projects.length === 1 ? s_projects[0] : undefined));
        if (removed) void vscode.window.showWarningMessage(vscode.l10n.t('Project unavailable. Select another project.'));
        if (!s_active && s_projects.length && (!source_only() || enabled)) void choose();
    }

    /** @brief 合并短时间内连续的文件事件。 */
    function schedule(): void {
        clearTimeout(timer);
        timer = setTimeout(() => void refresh(), 250);
    }

    context.subscriptions.push(status, watcher, watcher.onDidCreate(schedule), watcher.onDidDelete(schedule),
        vscode.workspace.onDidChangeWorkspaceFolders(schedule),
        vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('scmcu.projectSearchExclude')) schedule(); }),
        new vscode.Disposable(() => clearTimeout(timer)),
        vscode.commands.registerCommand('scmcu.selectProject', () => choose()),
        vscode.commands.registerCommand('scmcu.setProject', choose),
        vscode.commands.registerCommand('scmcu.refreshProjects', refresh),
        vscode.commands.registerCommand('scmcu.openProjectConfig', async () => {
            const file = s_active?.file;
            if (!file) { void vscode.window.showWarningMessage(vscode.l10n.t('No .scw project file was found.')); return; }
            const uri = vscode.Uri.file(config_path(file));
            if (!fs.existsSync(uri.fsPath)) {
                await vscode.workspace.fs.createDirectory(vscode.Uri.file(path.dirname(uri.fsPath)));
                const doc = await vscode.workspace.openTextDocument(uri.with({ scheme: 'untitled' }));
                const editor = await vscode.window.showTextDocument(doc);
                if (!doc.getText()) await editor.edit(edit => edit.insert(new vscode.Position(0, 0), '{\n    \n}\n'));
            } else await vscode.window.showTextDocument(uri);
        }));
    await refresh();
    return () => {
        enabled = true;
        if (s_projects.length) status.show();
        if (!s_active && source_only()) void choose();
    };
}
