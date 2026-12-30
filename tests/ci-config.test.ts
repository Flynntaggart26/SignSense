import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe,expect,it} from 'vitest';

const workflow=readFileSync(resolve(process.cwd(),'.github/workflows/ci.yml'),'utf8');

describe('CI workflow',()=>{
  it('runs on push and pull requests on a Windows runner',()=>{
    expect(workflow).toMatch(/^on:\s*$/m);
    expect(workflow).toMatch(/^\s+push:\s*$/m);
    expect(workflow).toMatch(/^\s+pull_request:\s*$/m);
    expect(workflow).toMatch(/runs-on:\s*windows-latest/);
    expect(workflow).not.toMatch(/runs-on:\s*ubuntu/);
    expect(workflow).toMatch(/permissions:\s*\n\s+contents:\s*read/);
  });

  it('runs install, unit tests, build and Playwright',()=>{
    for(const step of ['npm ci','npm test','npm run build','npx playwright install chromium','npx playwright test --config=playwright.production.config.ts','npx playwright test']){
      expect(workflow).toContain(`- run: ${step}`);
    }
    expect(workflow).toMatch(/actions\/upload-artifact@v4/);
    expect(workflow).toMatch(/path:\s*\|\s*\n\s*playwright-report\s*\n\s*test-results/);
  });

  it('provides a one-command production smoke test config',()=>{
    const pkg=JSON.parse(readFileSync(resolve(process.cwd(),'package.json'),'utf8')) as {scripts:Record<string,string>};
    expect(pkg.scripts['test:production']).toContain('npm run build');
    expect(pkg.scripts['test:production']).toContain('playwright.production.config.ts');
    const config=readFileSync(resolve(process.cwd(),'playwright.production.config.ts'),'utf8');
    expect(config).toContain("testDir:'./tests-production'");
    expect(config).toContain('vite.js preview');
  });
});
