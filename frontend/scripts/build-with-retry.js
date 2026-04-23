const { spawnSync } = require('node:child_process');

const MAX_ATTEMPTS = 3;

function runBuild() {
  const result = spawnSync('npx', ['next', 'build'], {
    stdio: 'pipe',
    encoding: 'utf-8',
    maxBuffer: 1024 * 1024 * 20,
    shell: process.platform === 'win32',
    env: process.env,
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) process.stderr.write(`${String(result.error)}\n`);

  return result;
}

function isTransientTracingError(status) {
  if (!status || typeof status !== 'object') return false;

  const combinedOutput = `${status.stdout || ''}\n${status.stderr || ''}`;

  return (
    combinedOutput.includes('collect-build-traces') &&
    combinedOutput.includes('.nft.json') &&
    (combinedOutput.includes('ENOENT') || combinedOutput.includes('no such file or directory'))
  );
}

let attempt = 1;
while (attempt <= MAX_ATTEMPTS) {
  console.log(`\n[build-with-retry] Starting Next.js build attempt ${attempt}/${MAX_ATTEMPTS}...`);

  const result = runBuild();
  if (result.status === 0) {
    console.log(`[build-with-retry] Build succeeded on attempt ${attempt}.`);
    process.exit(0);
  }

  if (!isTransientTracingError(result) || attempt === MAX_ATTEMPTS) {
    console.error(`[build-with-retry] Build failed on attempt ${attempt}.`);
    process.exit(result.status || 1);
  }

  console.warn('[build-with-retry] Detected transient trace-file ENOENT issue. Retrying build...');
  attempt += 1;
}
