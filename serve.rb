#!/usr/bin/env ruby
require 'webrick'

root = File.expand_path(__dir__)
port = (ARGV[0] || 4173).to_i

MIME_TYPES = {
  '.html' => 'text/html; charset=utf-8',
  '.js'   => 'application/javascript; charset=utf-8',
  '.jsx'  => 'application/javascript; charset=utf-8',
  '.css'  => 'text/css; charset=utf-8',
  '.json' => 'application/json; charset=utf-8',
  '.svg'  => 'image/svg+xml',
  '.png'  => 'image/png',
  '.ico'  => 'image/x-icon'
}.freeze

server = WEBrick::HTTPServer.new(Port: port, BindAddress: '127.0.0.1')

server.mount_proc('/') do |req, res|
  rel = req.path == '/' ? '/index.html' : req.path
  clean = File.expand_path(File.join(root, rel))
  unless clean.start_with?(root + '/') || clean == root
    res.status = 403
    res.body = 'Forbidden'
    next
  end
  if File.file?(clean)
    ext = File.extname(clean).downcase
    res['Content-Type'] = MIME_TYPES[ext] || 'application/octet-stream'
    res['Cache-Control'] = 'no-store'
    res.body = File.binread(clean)
  else
    res.status = 404
    res.body = 'Not Found'
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
server.start
