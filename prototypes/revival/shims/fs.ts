// The browser has no disk: Revival's prototype gives Unilog its files through a SourceProvider instead.
const none = (): never => {
    throw new Error('No file system in the browser');
};
export default {
    existsSync: none,
    readFileSync: none,
    readdirSync: none,
    statSync: none,
    writeFileSync: none,
    mkdirSync: none,
};
