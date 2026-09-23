// Launches Electron with a clean environment. Some terminals (VS Code's
// integrated terminal among them) set ELECTRON_RUN_AS_NODE for their own
// purposes; Electron treats its mere *presence* — even set to an empty
// string — as a signal to boot as plain Node instead of the real app, so a
// value-only override isn't enough and the key has to be removed outright.
const { spawn } = require('node:child_process');
const electronPath = require('electron');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
});

child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
