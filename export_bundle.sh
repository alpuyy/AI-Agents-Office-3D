#!/bin/bash
echo "📦 Packing 3D AI Agent Office repository into a clean tarball..."
cd /tmp
tar -czf ai-agent-office-3d.tar.gz ai-agent-office-3d-vanilla
echo "✅ Bundle created at /tmp/ai-agent-office-3d.tar.gz"
echo "You can extract this bundle on your local machine and push it directly to GitHub using:"
echo "  tar -xzf ai-agent-office-3d.tar.gz"
echo "  cd ai-agent-office-3d-vanilla"
echo "  git remote add origin https://github.com/alpuyy/ai-agent-office-3d.git"
echo "  git push -u origin master"
