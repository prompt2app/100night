// 从 darkreader.js 抽出 injectProxy，生成在页面主环境（MAIN world）运行的脚本
import fs from 'node:fs';
const [src, out] = process.argv.slice(2);
const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/);
const start = lines.findIndex((l) => l === '    function injectProxy(');
let end = start + 1;
while (end < lines.length && lines[end] !== '    }') end++;
if (start < 0 || end >= lines.length) throw new Error('injectProxy not found');
const fn = lines.slice(start, end + 1).join('\n');
fs.writeFileSync(out, `// 由 scripts/build-proxy.mjs 从 Dark Reader (MIT) 生成，勿手改
(function () {
${fn}
    const run = () => injectProxy(true, true);
    run();
    // Dark Reader 每次启用前会发 cleanUp 卸掉旧代理，这里随后重新装上
    document.addEventListener('__darkreader__cleanUp', () => setTimeout(run, 0));
})();
`);
console.log('lines', start + 1, '-', end + 1);
