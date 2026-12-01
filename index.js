import { spawn } from 'child_process';
const child = spawn('node', ['node_modules/.bin/tsx', 'src/index.ts'], {
  stdio: 'inherit',
  env: process.env,
});
child.on('exit', (code) => process.exit(code ?? 0));
