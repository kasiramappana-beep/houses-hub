/**
 * Cross-platform script to safely free up port 9002 (or custom port)
 * Runs automatically before `npm run dev` via the `predev` lifecycle hook.
 */
const { execSync } = require('child_process');

const targetPort = process.argv[2] || '9002';

function freePort(port) {
  try {
    if (process.platform === 'win32') {
      // Find PID(s) listening on target port
      const cmd = `netstat -ano -p tcp | findstr :${port}`;
      let stdout = '';
      try {
        stdout = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
      } catch (e) {
        // findstr returns exit code 1 if no matches found -> port already free
        return;
      }

      const lines = stdout.trim().split(/\r?\n/);
      const pids = new Set();

      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        // Look for LISTENING or ESTABLISHED on :targetPort
        // Format: TCP  0.0.0.0:9002  0.0.0.0:0  LISTENING  12345
        if (parts.length >= 5) {
          const localAddress = parts[1];
          const pid = parts[parts.length - 1];
          if (localAddress.endsWith(`:${port}`) && pid && pid !== '0' && pid !== String(process.pid)) {
            pids.add(pid);
          }
        }
      }

      for (const pid of pids) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
          console.log(`\x1b[33m[predev]\x1b[0m Automatically freed port ${port} by terminating stale process (PID: ${pid}).`);
        } catch (_) {}
      }
    } else {
      // Linux / macOS
      execSync(`lsof -ti tcp:${port} | xargs kill -9 2>/dev/null || true`, { stdio: 'ignore' });
      console.log(`\x1b[33m[predev]\x1b[0m Port ${port} checked and freed.`);
    }
  } catch (err) {
    // Port check failure is non-fatal; continue to next dev
  }
}

freePort(targetPort);
