// 앱에 들어가는 제3자 구성요소의 라이선스 원문을 모아 public/THIRD_PARTY_NOTICES.txt 를 만든다.
import { readFileSync, writeFileSync } from 'node:fs';
const PACKAGES = ['react', 'react-dom', 'scheduler'];
let out = '\uFEFF다시봄에 포함된 오픈소스 소프트웨어 고지 / Third-party software notices\n';
for (const name of PACKAGES) {
  const dir = new URL(`../node_modules/${name}/`, import.meta.url);
  const pkg = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'));
  out += `\n${'='.repeat(60)}\n${name} ${pkg.version} — ${pkg.license}\n${'='.repeat(60)}\n${readFileSync(new URL('LICENSE', dir), 'utf8')}`;
}
writeFileSync(new URL('../public/THIRD_PARTY_NOTICES.txt', import.meta.url), out);
