
module.exports = {
  apps: [{
    name: 'koreamall24',
    script: '/var/www/koreamall24/app/server.js',
    instances: 1,
    exec_mode: 'fork',
    env: { NODE_ENV: 'production', PORT: 3002 },
    error_file: '/var/www/koreamall24/logs/error.log',
    out_file: '/var/www/koreamall24/logs/out.log'
  }]
};

