/**
 * Unilog for the browser, for the Revival prototype: the real checker, given files from memory.
 * Everything a card shows (its kind, what it proves, what it rests on) comes from here.
 */
import { keyOf, propositionTerm, type Declaration, type Derivation } from '../../src/check';
import { UnilogError } from '../../src/errors';
import { parseProposition } from '../../src/parser';
import type { PropExpr } from '../../src/syntax';
import { app, imp, Printer, proves, whnf, type Term } from '../../src/term';
import { showProp, Workspace } from '../../src/workspace';

export interface Decl {
    key: string;
    module: string;
    name: string;
    kind: 'axiom' | 'inference';
    prop: string;
    /** The proposition for showing: as `prop`, but a gap stays a gap (`exists \Y. loves X Y`, not `exists (loves X)`). */
    view: string;
    uses: string[];
    restsOn: string[];
    file: string;
    line: number;
    endLine: number;
    /** For inferences: the proof, with each name resolved to the declaration it means. */
    proof?: ProofTree;
}

/**
 * A proof, resolved: a use of a declaration (by key), of an assumption (by name), an application, or an assumption.
 * Each step has what it proves at that point (`prop`), as Unilog worked it out.
 */
export type ProofTree = { prop: string } & (
    | { k: 'use'; key: string }
    | { k: 'var'; name: string }
    | { k: 'app'; fn: ProofTree; arg: ProofTree }
    | { k: 'lam'; param: string; body: ProofTree }
);

function tree(p: Derivation, printer: Printer): ProofTree {
    const prop = display(p.term, printer);
    if (p.k === 'use') return p.decl ? { prop, k: 'use', key: keyOf(p.decl) } : { prop, k: 'var', name: p.text };
    if (p.k === 'apply') return { prop, k: 'app', fn: tree(p.fn, printer), arg: tree(p.arg, printer) };
    return { prop, k: 'lam', param: p.param, body: tree(p.body, printer) };
}

export interface Problem {
    file?: string;
    line?: number;
    message: string;
}

export interface Loaded {
    decls: Decl[];
    problems: Problem[];
    /** Declarations that prove the query (the same or more general): Unilog's `find`. */
    provesQuery(query: string): string[];
    /** Declarations that are special cases of the query: `find` the other way round. */
    matchQuery(query: string): string[];
    /** Rules whose conclusion is a special case of the query, whatever their premises. */
    concludesQuery(query: string): string[];
}

/** Variables used in a proposition but bound by no "for every", in order of first use. */
function freeVars(e: PropExpr, bound: string[] = [], out: string[] = []): string[] {
    if (e.k === 'var' && !bound.includes(e.name) && !out.includes(e.name)) out.push(e.name);
    if (e.k === 'app') freeVars(e.fn, bound, freeVars(e.arg, bound, out));
    if (e.k === 'imp') freeVars(e.from, bound, freeVars(e.to, bound, out));
    if (e.k === 'lam') freeVars(e.body, [...bound, e.param], out);
    return out;
}

/** A proposition as a term. A query may leave variables unbound (`wrong X`): they mean "anything". */
function term(src: string): Term {
    const e = parseProposition(src);
    const free = freeVars(e);
    return propositionTerm(free.length === 0 ? e : parseProposition(`\\${free.join(' ')}. ${showProp(e)}`));
}

/** The conclusion of a proposition: what is left after its "for every"s and premises. */
function conclusion(e: PropExpr): PropExpr {
    while (e.k === 'lam' || e.k === 'imp') e = e.k === 'lam' ? e.body : e.to;
    return e;
}

/**
 * Checks every module in `files` (absolute path → text) that is under `roots`, as Revival treats a package:
 * everything in it is believed, not only what is imported.
 */
export function load(files: Record<string, string>, roots: string[]): Loaded {
    const ws = new Workspace(roots, {
        exists: (f) => Object.prototype.hasOwnProperty.call(files, f),
        read: (f) => files[f] as string,
    });
    const problems: Problem[] = [];
    for (const file of Object.keys(files).sort()) {
        if (!file.endsWith('.ul')) continue;
        try {
            ws.loadFile(file);
        } catch (e) {
            if (!(e instanceof UnilogError)) throw e;
            if (!problems.some((p) => p.message === e.message))
                problems.push({ file: e.loc?.file, line: e.loc?.line, message: e.message });
        }
    }
    const all: Declaration[] = ws.loaded().flatMap((m) => [...m.decls.values()]);
    const decls: Decl[] = all.map((d) => ({
        key: keyOf(d),
        module: d.module,
        name: d.name,
        kind: d.kind,
        prop: new Printer().print(d.prop),
        view: display(d.prop),
        uses: [...d.uses],
        restsOn: ws.axiomsOf(keyOf(d)).map(keyOf),
        file: d.loc.file,
        line: d.loc.line,
        endLine: d.loc.end?.line ?? d.loc.line,
        proof: d.proof && tree(d.proof, new Printer()),
    }));
    const search = (query: string, test: (d: Declaration, q: Term) => boolean): string[] => {
        let q: Term;
        try {
            q = term(query);
        } catch {
            return [];
        }
        return all.filter((d) => test(d, q)).map(keyOf);
    };
    return {
        decls,
        problems,
        provesQuery: (query) => search(query, (d, q) => proves(d.prop, q)),
        matchQuery: (query) => search(query, (d, q) => proves(q, d.prop)),
        concludesQuery: (query) =>
            search(query, (d, q) => {
                try {
                    const c = conclusion(parseProposition(new Printer().print(d.prop)));
                    return proves(q, term(showProp(c)));
                } catch {
                    return false;
                }
            }),
    };
}

/** Whether a query parses as a proposition (so search can try formal matches). */
export function isProposition(src: string): boolean {
    try {
        term(src);
        return true;
    } catch {
        return false;
    }
}

/**
 * Unilog's printer writes `\X. f X` as just `f`, the same proposition. That loses the gap a quantifier is handed
 * (`none \X. perfect X` prints as `none perfect`), so for showing a proposition the gaps are kept as written:
 * the same normal form, without that one step.
 */
function keepGaps(t: Term): Term {
    t = whnf(t);
    switch (t.k) {
        case 'app':
            return app(keepGaps(t.fn), keepGaps(t.arg));
        case 'imp':
            return imp(keepGaps(t.from), keepGaps(t.to));
        case 'all':
        case 'lam':
            return { ...t, body: keepGaps(t.body) };
        default:
            return t;
    }
}
export function display(t: Term, printer = new Printer()): string {
    // The printer's own walk, on a term already in normal form: print() would normalize it again, gaps and all.
    return (printer as unknown as { show(t: Term, scope: string[], tail: boolean): string }).show(keepGaps(t), [], true);
}

/** A proposition as syntax, for rendering it in words. Throws a UnilogError with a message if it doesn't parse. */
export function syntax(src: string): PropExpr {
    return parseProposition(src);
}

/** Checks a proposition fully (well formed, and no self-application). Returns the error message, if any. */
export function propositionError(src: string): string | undefined {
    try {
        term(src);
        return undefined;
    } catch (e) {
        return e instanceof Error ? e.message : String(e);
    }
}
