// pm2 process for the API. Started and reloaded by deploy.sh.
module.exports = {
  apps: [
    {
      name: "schoolwits-api",
      cwd: __dirname,
      script: "dist/index.js",
      // Secrets stay in api/.env on the server, never in git.
      node_args: "--env-file-if-exists=.env --enable-source-maps",
      exec_mode: "fork",
      instances: 1,
      max_memory_restart: "500M",
      kill_timeout: 10000,
      time: true,
    },
  ],
};
