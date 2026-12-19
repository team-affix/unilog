// The few POSIX path functions Unilog's Workspace uses, for absolute paths in an in-memory file tree.
const norm = (p: string): string => {
    const out: string[] = [];
    for (const s of p.split('/')) {
        if (s === '' || s === '.') continue;
        if (s === '..') out.pop();
        else out.push(s);
    }
    return '/' + out.join('/');
};
const join = (...parts: string[]): string => {
    const j = parts.filter((p) => p !== '').join('/');
    return j.startsWith('/') ? norm(j) : norm(j).slice(1);
};
const resolve = (...parts: string[]): string => {
    let r = '/';
    for (const p of parts) r = p.startsWith('/') ? p : r + '/' + p;
    return norm(r);
};
const relative = (from: string, to: string): string => {
    const a = resolve(from).split('/').filter(Boolean);
    const b = resolve(to).split('/').filter(Boolean);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
};
const isAbsolute = (p: string) => p.startsWith('/');
const dirname = (p: string) => norm(p).replace(/\/[^/]*$/, '') || '/';
const basename = (p: string) => norm(p).replace(/^.*\//, '');
export default { join, resolve, relative, isAbsolute, dirname, basename, sep: '/' };
