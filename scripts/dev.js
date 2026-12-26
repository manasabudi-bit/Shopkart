const { spawn } = require('child_process');
const path = require('path');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function startProcess(label, cwd, args) {
  const child = spawn(npmCmd, args, {
    cwd,
    stdio: 'pipe',
    shell: isWin,
  });

  child.stdout.on('data', (chunk) => {
    process.stdout.write(`[${label}] ${chunk}`);
  });
  child.stderr.on('data', (chunk) => {
    process.stderr.write(`[${label}] ${chunk}`);
  });
  child.on('exit', (code) => {
    console.log(`[${label}] exited with code ${code}`);
  });

  return child;
}

const server = startProcess('server', path.join(__dirname, '..', 'server'), ['run', 'dev']);
const client = startProcess('client', path.join(__dirname, '..', 'client'), ['run', 'dev']);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
