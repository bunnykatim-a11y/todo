const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('Bundling reminderService.js...');
execSync('npx esbuild src/reminderService.js --bundle --outfile=js/reminderService.js --format=iife --global-name=ReminderServiceModule', { stdio: 'inherit' });

console.log('Preparing dist-web directory...');
const dist = path.join(__dirname, '..', 'dist-web');
if (fs.existsSync(dist)) {
  fs.rmSync(dist, { recursive: true, force: true });
}
fs.mkdirSync(dist, { recursive: true });

fs.copyFileSync('index.html', path.join(dist, 'index.html'));
if (fs.existsSync('sw.js')) {
  fs.copyFileSync('sw.js', path.join(dist, 'sw.js'));
}

['js', 'css', 'assets', 'icons'].forEach(dir => {
  if (fs.existsSync(dir)) {
    fs.cpSync(dir, path.join(dist, dir), { recursive: true });
  }
});

console.log('dist-web ready for deployment!');
